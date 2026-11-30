import type { ObjectId } from "mongodb";
import type { DeviceMode, PumpState, ServoState } from "@/lib/devices";

export const TELEMETRY_COLLECTION = "telemetry";

/** MongoDB `telemetry` document (`PANDUAN.md` §5.2); server-set fields never trusted from clients. */
export type TelemetryDocument = {
  _id?: ObjectId;
  deviceId: string;
  ownerId: string;
  waterDistanceCm: number;
  waterLevelPct: number;
  soilMoisturePct: number;
  pumpState: PumpState;
  servoState: ServoState;
  mode: DeviceMode;
  recordedAt: Date;
};

/** Safe telemetry view for API responses; no internal `_id`/`ownerId`. */
export type TelemetryView = {
  deviceId: string;
  recordedAt: string;
  waterDistanceCm: number;
  waterLevelPct: number;
  soilMoisturePct: number;
  pumpState: PumpState;
  servoState: ServoState;
  mode: DeviceMode;
};

/** Map a raw `telemetry` document to a safe view; ISO-8601 `recordedAt`. */
export function toTelemetryView(doc: TelemetryDocument): TelemetryView {
  const recordedAt = doc.recordedAt instanceof Date ? doc.recordedAt : new Date(doc.recordedAt);
  return {
    deviceId: doc.deviceId,
    recordedAt: recordedAt.toISOString(),
    waterDistanceCm: doc.waterDistanceCm,
    waterLevelPct: doc.waterLevelPct,
    soilMoisturePct: doc.soilMoisturePct,
    pumpState: doc.pumpState,
    servoState: doc.servoState,
    mode: doc.mode,
  };
}
