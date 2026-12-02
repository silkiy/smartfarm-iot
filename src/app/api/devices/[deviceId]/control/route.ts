import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireDeviceAccess, requireSession } from "@/lib/auth-guard";
import { appErrorToResponse } from "@/lib/app-error-http";
import { AppError } from "@/lib/app-error";
import { getDb } from "@/lib/db";
import type { DeviceDocument, DeviceMode } from "@/lib/devices";
import { controlSchema } from "@/lib/validations/control";
import { deviceIdParamSchema } from "@/lib/validations/device";
import { TANK_CRITICAL_CM } from "@/lib/water-level";

const DEVICES_COLLECTION = "devices";

export type ControlResult = {
  deviceId: string;
  mode: DeviceMode;
  desiredPumpState: boolean;
  triggerServoDose: boolean;
};

/**
 * POST /api/devices/[deviceId]/control — web control for frontend (session auth).
 * Writes DESIRED state only; does not touch hardware or `/api/iot/*`.
 * Owner/admin only; `mode`/`desiredPumpState`/`triggerServoDose` validated; `ownerId` server-set.
 * **Fail-safe:** turning the pump ON is rejected (409) while `lastWaterDistanceCm > TANK_CRITICAL_CM`.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ deviceId: string }> },
): Promise<Response> {
  try {
    const session = await requireSession();
    const rawParams = await params;
    const parsedParams = deviceIdParamSchema.safeParse(rawParams.deviceId);
    if (!parsedParams.success) return apiFailure("VALIDATION_ERROR", "ID perangkat tidak valid.", 400);

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return apiFailure("INVALID_JSON", "Body harus berupa JSON valid.", 400);
    }

    const parsedBody = controlSchema.safeParse(rawBody);
    if (!parsedBody.success) return apiFailure("VALIDATION_ERROR", "Perintah kontrol tidak valid.", 400);

    const db = await getDb();
    const device = await requireDeviceAccess(parsedParams.data, db, session);

    const { mode, desiredPumpState, triggerServoDose } = parsedBody.data;

    // `soil-only`: NO water sensor -> NO water fail-safe -> pump can never be turned ON; servo ignored.
    const soilOnly = device.sensorMode === "soil-only";

    // Fail-safe: never allow turning the pump ON while the tank is critical.
    const lastWaterDistanceCm = device.lastWaterDistanceCm;
    const tankCritical = typeof lastWaterDistanceCm === "number" && lastWaterDistanceCm > TANK_CRITICAL_CM;
    if (soilOnly && desiredPumpState === true) {
      throw new AppError(
        "Pompa tidak bisa dinyalakan: perangkat `soil-only`, tidak ada sensor level air / fail-safe pompa.",
        "UNSAFE",
        409,
      );
    }
    if (soilOnly && triggerServoDose === true) {
      throw new AppError("Perangkat `soil-only`, servo tidak tersedia.", "UNSAFE", 409);
    }
    if (desiredPumpState === true && tankCritical) {
      throw new AppError(
        `Pompa tidak bisa dinyalakan: jarak air > ${TANK_CRITICAL_CM} cm (fail-safe).`,
        "UNSAFE",
        409,
      );
    }

    const set: Record<string, unknown> = {};
    if (mode !== undefined) set.mode = mode;
    if (desiredPumpState !== undefined) set.desiredPumpState = desiredPumpState;
    if (triggerServoDose === true) set.desiredServoTriggerAt = new Date();

    // Build update conditionally; never send an empty `$set` operator to MongoDB.
    const update: { $set?: Record<string, unknown>; $unset?: Record<string, "" | true | 1> } = {};
    if (Object.keys(set).length > 0) update.$set = set;
    if (triggerServoDose === false) update.$unset = { desiredServoTriggerAt: "" };

    const result = await db
      .collection<DeviceDocument>(DEVICES_COLLECTION)
      .updateOne({ deviceId: device.deviceId, ownerId: device.ownerId }, update);

    if (result.matchedCount !== 1) {
      return apiFailure("NOT_FOUND", "Perangkat tidak ditemukan.", 404);
    }

    const body: ControlResult = {
      deviceId: device.deviceId,
      mode: mode ?? device.mode ?? "AUTO",
      desiredPumpState: desiredPumpState ?? device.desiredPumpState === true,
      triggerServoDose: triggerServoDose === true,
    };

    return apiSuccess(body);
  } catch (error) {
    return appErrorToResponse(error);
  }
}
