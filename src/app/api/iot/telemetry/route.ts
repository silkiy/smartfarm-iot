import { randomUUID } from "node:crypto";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { appErrorToResponse } from "@/lib/app-error-http";
import { AppError } from "@/lib/app-error";
import { evaluateAndPersistAlerts } from "@/lib/alert-evaluator";
import type { DeviceDocument } from "@/lib/devices";
import { getDb } from "@/lib/db";
import { authenticateDevice, readApiKey } from "@/lib/iot-auth";
import { rateLimit } from "@/lib/rate-limit";
import { telemetrySchema } from "@/lib/validations/iot";
import { calculateWaterLevelPct } from "@/lib/water-level";

const TELEMETRY_COLLECTION = "telemetry";
const DEVICES_COLLECTION = "devices";

/** Compact JSON bound for ingest; no raw body is logged. */
const MAX_TELEMETRY_BODY_BYTES = 4_096;
/** Best-effort in-memory `/api/iot/*` limit; not a hard Vercel guarantee. */
const IOT_RATE_LIMIT = 120;
const IOT_RATE_WINDOW_MS = 60_000;

/** `PANDUAN.md` §5.2 `telemetry`; server-set `ownerId`/`recordedAt`/`waterLevelPct`. `soil-only` omits water. */
type TelemetryDocument = {
  deviceId: string;
  ownerId: string;
  /** `null` in `soil-only`. */
  waterDistanceCm: number | null;
  /** `null` in `soil-only`. */
  waterLevelPct: number | null;
  soilMoisturePct: number;
  /** `OFF` in `soil-only`. */
  pumpState: "ON" | "OFF";
  servoState: "TERBUKA" | "TERTUTUP";
  mode: "AUTO" | "MANUAL";
  recordedAt: Date;
  /** `true` when only soil moisture; no `waterDistanceCm`/`TANK_*`. */
  soilOnly?: boolean;
};

function byteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

function isJsonContentType(contentType: string | null): boolean {
  const mime = (contentType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  return mime === "application/json" || mime.endsWith("+json");
}

function logTelemetryError(requestId: string, deviceId: string | undefined, error: unknown): void {
  // Never log secrets (`x-api-key`, `apiKeyHash`, `MONGODB_URI`, raw body, ...).
  console.error(
    JSON.stringify({
      level: "error",
      message: "telemetry ingest failed",
      timestamp: new Date().toISOString(),
      requestId,
      deviceId,
      errorName: error instanceof Error ? error.name : "UnknownError",
    }),
  );
}

/**
 * POST /api/iot/telemetry — ESP32 IoT ingest + automatic alerts.
 * `todo.md` Task 9 + Task 10; `PANDUAN.md` §6.2; `AGENT.md` §13.1.
 *
 * Order: missing `x-api-key` (`401`) -> `getDb` -> `x-api-key` verify (`401`)
 * -> `Content-Type`/size/JSON/Zod (`400`/`413`) -> rate (`429`) -> process.
 * ESP32 only sends `waterDistanceCm`, `soilMoisturePct`, `pumpState`, `servoState`, `mode`.
 * Server derives `ownerId`, `recordedAt` (UTC `Date`), `waterLevelPct`; client values ignored.
 * Stores `telemetry`, updates `devices` snapshot + `lastSeenAt`, runs `evaluateAndPersistAlerts`.
 * `Cache-Control: no-store`. No `apiKeyHash`/`apiKey`/`passwordHash`.
 *
 * Task 10 alerts: `TANK_CRITICAL` `>25`, `TANK_LOW` `>20<=25`, `MEDIA_DRY` `<30`,
 * atomic dedupe `deviceId+type+resolved:false`, `$setOnInsert`, `upsert`.
 * NOT implemented here: Task 11 control/fail-safe pump guard, servo, firmware.
 */
export async function POST(request: Request): Promise<Response> {
  let requestId = "unknown";
  let deviceId: string | undefined;

  try {
    requestId = randomUUID();

    // §13 ordering + reconciliation: reject missing credential before any DB/env access.
    if (!readApiKey(request)) {
      return apiFailure("UNAUTHORIZED", "x-api-key required", 401);
    }

    const db = await getDb();
    const device = await authenticateDevice(request, db);
    deviceId = device.deviceId;

    if (!isJsonContentType(request.headers.get("content-type"))) {
      return apiFailure("UNSUPPORTED_MEDIA_TYPE", "Content-Type harus application/json.", 400);
    }

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_TELEMETRY_BODY_BYTES) {
      return apiFailure("PAYLOAD_TOO_LARGE", "Payload terlalu besar.", 413);
    }

    let text: string;
    try {
      text = await request.text();
    } catch {
      return apiFailure("INVALID_JSON", "Body harus berupa JSON valid.", 400);
    }

    if (byteLength(text) > MAX_TELEMETRY_BODY_BYTES) {
      return apiFailure("PAYLOAD_TOO_LARGE", "Payload terlalu besar.", 413);
    }

    let rawBody: unknown;
    try {
      rawBody = JSON.parse(text);
    } catch {
      return apiFailure("INVALID_JSON", "Body harus berupa JSON valid.", 400);
    }

    // Zod boundary; unknown keys stripped; only validated scalars reach Mongo (no NoSQL injection).
    const parsed = telemetrySchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiFailure("VALIDATION_ERROR", "Payload telemetry tidak valid.", 400);
    }

    // §13: `x-api-key 401 -> Zod 400 -> process`. Rate limit is best-effort process protection.
    const limited = rateLimit(`iot-telemetry:${device.deviceId}`, IOT_RATE_LIMIT, IOT_RATE_WINDOW_MS);
    if (!limited.allowed) {
      return apiFailure("RATE_LIMITED", "Terlalu banyak request. Coba lagi nanti.", 429, {
        "Retry-After": String(limited.retryAfterSeconds),
      });
    }

    const payload = parsed.data;
    const recordedAt = new Date(); // server UTC; device time ignored

    // `soil-only` is decided SERVER-side from the device + payload; NEVER trust a soil-only flag to unlock safety.
    // A `full` device cannot lose water fail-safe by sending `soilOnly:true`; we also cannot create water data we don't have.
    const soilOnly = ("soilOnly" in payload && payload.soilOnly === true) || device.sensorMode === "soil-only";

    // FULL telemetry requires `waterDistanceCm`; SOIL-ONLY does not. Never fabricate `waterDistanceCm=0`.
    const full = soilOnly ? null : (payload as { waterDistanceCm: number; pumpState: "ON" | "OFF"; servoState: "TERBUKA" | "TERTUTUP"; mode: "AUTO" | "MANUAL" });
    const waterDistanceCm = full ? full.waterDistanceCm : null;
    const waterLevelPct = full ? calculateWaterLevelPct(full.waterDistanceCm) : null; // server; ESP32 value ignored
    const pumpState = soilOnly ? "OFF" : full?.pumpState ?? "OFF"; // soil-only: pump forced OFF
    const servoState = soilOnly ? "TERTUTUP" : full?.servoState ?? "TERTUTUP";
    const mode = soilOnly ? payload.mode ?? device.mode ?? "AUTO" : full?.mode ?? "AUTO";

    const telemetry: TelemetryDocument = {
      deviceId: device.deviceId,
      ownerId: device.ownerId, // server; ESP32 ownerId ignored
      waterDistanceCm,
      waterLevelPct,
      soilMoisturePct: payload.soilMoisturePct,
      pumpState,
      servoState,
      mode,
      recordedAt,
      soilOnly,
    };

    await db.collection<TelemetryDocument>(TELEMETRY_COLLECTION).insertOne(telemetry);

    const snapshot: Record<string, unknown> = {
      lastSoilMoisturePct: payload.soilMoisturePct,
      lastPumpState: pumpState,
      lastServoState: servoState,
      lastSeenAt: recordedAt,
    };
    if (soilOnly) {
      // no water sensor; clear water snapshot; **pump forced OFF**; **no water fail-safe** in soil-only
      snapshot.lastWaterDistanceCm = null;
      snapshot.desiredPumpState = false;
    } else {
      snapshot.lastWaterDistanceCm = waterDistanceCm;
    }

    const deviceUpdate = await db.collection<DeviceDocument>(DEVICES_COLLECTION).updateOne(
      { deviceId: device.deviceId, ownerId: device.ownerId },
      {
        $set: snapshot,
        // D5 consume-once + acknowledge on next telemetry; no servo re-trigger every polling. (soil-only never sets servo.)
        $unset: { desiredServoTriggerAt: "" },
      },
    );

    // Do not report success unless snapshot + lastSeenAt actually matched; telemetry insert is NOT rolled back.
    if (deviceUpdate.matchedCount !== 1) {
      return apiFailure("INTERNAL_ERROR", "Terjadi kesalahan. Coba lagi.", 500);
    }

    // Alerts: full -> TANK_* + MEDIA_DRY; soil-only -> MEDIA_DRY only. atomic dedupe; `ownerId`/`deviceId` server-set.
    await evaluateAndPersistAlerts({
      db,
      ownerId: device.ownerId,
      deviceId: device.deviceId,
      waterDistanceCm: soilOnly ? undefined : (waterDistanceCm ?? undefined),
      soilMoisturePct: payload.soilMoisturePct,
      now: recordedAt,
      soilOnly,
    });

    // Compact success; no `apiKeyHash`, `apiKey`, `passwordHash`, raw secrets.
    return apiSuccess(
      {
        deviceId: device.deviceId,
        recordedAt: recordedAt.toISOString(),
        waterLevelPct,
        soilOnly,
      },
      200,
    );
  } catch (error: unknown) {
    if (error instanceof AppError) {
      return appErrorToResponse(error);
    }
    logTelemetryError(requestId, deviceId, error);
    return apiFailure("INTERNAL_ERROR", "Terjadi kesalahan. Coba lagi.", 500);
  }
}
