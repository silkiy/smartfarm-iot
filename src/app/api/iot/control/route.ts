import { apiFailure, apiSuccess } from "@/lib/api-response";
import { appErrorToResponse } from "@/lib/app-error-http";
import { AppError } from "@/lib/app-error";
import { notFound } from "@/lib/app-error";
import type { DeviceDocument } from "@/lib/devices";
import { getDb } from "@/lib/db";
import { authenticateDevice, readApiKey } from "@/lib/iot-auth";
import { rateLimit } from "@/lib/rate-limit";
import { TANK_CRITICAL_CM } from "@/lib/water-level";

const DEVICES_COLLECTION = "devices";
const IOT_RATE_LIMIT = 120;
const IOT_RATE_WINDOW_MS = 60_000;

function millis(value: Date | string | number | null | undefined): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(time) ? time : undefined;
}

/** One-shot servo trigger pending? trigger timestamp after previous `lastSeenAt`. */
function isServoTriggerPending(device: DeviceDocument, lastSeenAtMs: number | undefined): boolean {
  const triggerAtMs = millis(device.desiredServoTriggerAt);
  if (triggerAtMs === undefined) return false;
  return triggerAtMs > (lastSeenAtMs ?? 0);
}

/**
 * GET /api/iot/control — ESP32 control polling (`todo.md` Task 11; `PANDUAN.md` §6.2; `AGENT.md` §13.1).
 *
 * `x-api-key` (`401`); no `GET /api/devices/[deviceId]/control` confusion (Task 16 separate).
 * `Cache-Control: no-store`; update `lastSeenAt`.
 * Returns `mode`, `desiredPumpState`, `triggerServoDose`.
 * **Fail-safe:** `lastWaterDistanceCm > TANK_CRITICAL_CM` -> `desiredPumpState=false`, even `MANUAL`.
 *
 * **D5 user-approved consume-once + ack-on-next-telemetry:** no servo re-trigger every polling.
 * `triggerServoDose=true` once per `desiredServoTriggerAt`; atomic `updateOne` claim prevents
 * concurrent duplicate delivery; `POST /api/iot/telemetry` acknowledges + clears `desiredServoTriggerAt`.
 * No schema change; no `triggerServoDose` DB field; no `desiredServoTriggerAt` change on GET claim.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    // §13 ordering + no DB before missing credential.
    if (!readApiKey(request)) return apiFailure("UNAUTHORIZED", "x-api-key required", 401);

    const db = await getDb();
    const device = await authenticateDevice(request, db);

    const limited = rateLimit(`iot-control:${device.deviceId}`, IOT_RATE_LIMIT, IOT_RATE_WINDOW_MS);
    if (!limited.allowed) {
      return apiFailure("RATE_LIMITED", "Terlalu banyak request. Coba lagi nanti.", 429, {
        "Retry-After": String(limited.retryAfterSeconds),
      });
    }

    const now = new Date();
    const previousLastSeenAt = device.lastSeenAt ?? null;
    const previousLastSeenAtMs = millis(previousLastSeenAt);

    // Fail-safe pump: critical tank forces OFF in all modes; unknown snapshot isn't proof ON.
    const lastWaterDistanceCm = device.lastWaterDistanceCm;
    const tankCritical = typeof lastWaterDistanceCm === "number" && lastWaterDistanceCm > TANK_CRITICAL_CM;
    // `soil-only`: NO water sensor -> NO water fail-safe -> **pump always OFF**; servo IoT ignored.
    const soilOnly = device.sensorMode === "soil-only";
    const desiredPumpState = !soilOnly && !tankCritical && device.desiredPumpState === true;

    const servoCandidate = !soilOnly && isServoTriggerPending(device, previousLastSeenAtMs);

    // Atomic claim: only one concurrent poll can flip `lastSeenAt` for this `desiredServoTriggerAt`.
    const filter: Record<string, unknown> = {
      deviceId: device.deviceId,
      ownerId: device.ownerId,
      lastSeenAt: previousLastSeenAt,
    };
    if (servoCandidate) filter.desiredServoTriggerAt = device.desiredServoTriggerAt;

    const result = await db.collection<DeviceDocument>(DEVICES_COLLECTION).updateOne(filter, {
      $set: { lastSeenAt: now },
    });

    if (result.matchedCount !== 1) {
      return appErrorToResponse(notFound("Device not found"));
    }

    // Only `true` when atomic claim won; `POST` next telemetry clears `desiredServoTriggerAt`.
    const triggerServoDose = servoCandidate && result.modifiedCount === 1;

    return apiSuccess(
      {
        mode: device.mode ?? "AUTO",
        desiredPumpState,
        triggerServoDose,
      },
      200,
    );
  } catch (error: unknown) {
    if (error instanceof AppError) return appErrorToResponse(error);
    // No secrets/raw body; generic 500. No `catch {}`.
    console.error(
      JSON.stringify({
        level: "error",
        message: "control polling failed",
        timestamp: new Date().toISOString(),
        errorName: error instanceof Error ? error.name : "UnknownError",
      }),
    );
    return apiFailure("INTERNAL_ERROR", "Terjadi kesalahan. Coba lagi.", 500);
  }
}
