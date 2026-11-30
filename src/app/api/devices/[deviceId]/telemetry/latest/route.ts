import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireDeviceAccess, requireSession } from "@/lib/auth-guard";
import { appErrorToResponse } from "@/lib/app-error-http";
import { notFound } from "@/lib/app-error";
import { getDb } from "@/lib/db";
import { toTelemetryView, TELEMETRY_COLLECTION, type TelemetryDocument } from "@/lib/telemetry";
import { deviceIdParamSchema } from "@/lib/validations/device";

/** Fields needed for a safe latest-telemetry view; nothing internal is selected. */
const TELEMETRY_PROJECTION = {
  _id: 0,
  deviceId: 1,
  ownerId: 1,
  waterDistanceCm: 1,
  waterLevelPct: 1,
  soilMoisturePct: 1,
  pumpState: 1,
  servoState: 1,
  mode: 1,
  recordedAt: 1,
} as const;

/**
 * GET /api/devices/[deviceId]/telemetry/latest — newest telemetry for an owned device.
 * Owner/admin only; owner-scoped query; `Cache-Control: no-store`. No telemetry -> 404.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ deviceId: string }> },
): Promise<Response> {
  try {
    const session = await requireSession();
    const rawParams = await params;
    const parsed = deviceIdParamSchema.safeParse(rawParams.deviceId);
    if (!parsed.success) return apiFailure("VALIDATION_ERROR", "ID perangkat tidak valid.", 400);

    const db = await getDb();
    const device = await requireDeviceAccess(parsed.data, db, session);

    const latest = await db
      .collection<TelemetryDocument>(TELEMETRY_COLLECTION)
      .findOne(
        { deviceId: device.deviceId, ownerId: device.ownerId },
        { sort: { recordedAt: -1 }, projection: TELEMETRY_PROJECTION },
      );

    if (!latest) {
      throw notFound("Belum ada telemetri untuk perangkat ini.");
    }

    return apiSuccess(toTelemetryView(latest));
  } catch (error) {
    return appErrorToResponse(error);
  }
}
