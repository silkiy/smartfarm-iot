import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireDeviceAccess, requireSession } from "@/lib/auth-guard";
import { appErrorToResponse } from "@/lib/app-error-http";
import { getDb } from "@/lib/db";
import { toTelemetryView, TELEMETRY_COLLECTION, type TelemetryDocument, type TelemetryView } from "@/lib/telemetry";
import { downsample, historyRangeSchema, MAX_HISTORY_POINTS, RANGE_WINDOW_MS, type HistoryRange } from "@/lib/telemetry-history";
import { deviceIdParamSchema } from "@/lib/validations/device";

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

export type HistoryResponse = {
  deviceId: string;
  range: HistoryRange;
  since: string;
  until: string;
  count: number;
  points: TelemetryView[];
};

/**
 * GET /api/devices/[deviceId]/history?range=1h|24h|7d — chronological, downsampled telemetry.
 * Owner/admin only; `range` validated; owner-scoped query; `Cache-Control: no-store`.
 * Empty result is `points: []`, never an error.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ deviceId: string }> },
): Promise<Response> {
  try {
    const session = await requireSession();
    const rawParams = await params;
    const parsedParams = deviceIdParamSchema.safeParse(rawParams.deviceId);
    if (!parsedParams.success) return apiFailure("VALIDATION_ERROR", "ID perangkat tidak valid.", 400);

    const url = new URL(request.url);
    const parsedRange = historyRangeSchema.safeParse(url.searchParams.get("range") ?? undefined);
    if (!parsedRange.success) {
      return apiFailure("VALIDATION_ERROR", "range harus salah satu dari 1h, 24h, 7d.", 400);
    }
    const range = parsedRange.data;

    const db = await getDb();
    const device = await requireDeviceAccess(parsedParams.data, db, session);

    const until = new Date();
    const since = new Date(until.getTime() - RANGE_WINDOW_MS[range]);

    const docs = await db
      .collection<TelemetryDocument>(TELEMETRY_COLLECTION)
      .find(
        { deviceId: device.deviceId, ownerId: device.ownerId, recordedAt: { $gte: since } },
        { sort: { recordedAt: 1 }, projection: TELEMETRY_PROJECTION },
      )
      .toArray();

    const points = downsample(docs.map(toTelemetryView), MAX_HISTORY_POINTS);

    const body: HistoryResponse = {
      deviceId: device.deviceId,
      range,
      since: since.toISOString(),
      until: until.toISOString(),
      count: points.length,
      points,
    };

    return apiSuccess(body);
  } catch (error) {
    return appErrorToResponse(error);
  }
}
