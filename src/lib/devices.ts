import type { ObjectId } from "mongodb";
import { computeDeviceStatus, type DeviceStatus } from "@/lib/device-status";
import { calculateWaterLevelPct } from "@/lib/water-level";

export type DeviceMode = "AUTO" | "MANUAL";

/**
 * Which sensors a device has. `full` = water-level (`waterDistanceCm`) + soil + actuators;
 * `soil-only` = ONLY soil moisture. In `soil-only`, `waterDistanceCm`/`waterLevelPct`/`TANK_*`
 * are unavailable; **no water fail-safe**; **pump forced OFF**; servo IoT ignored. `MEDIA_DRY` kept.
 */
export type SensorMode = "full" | "soil-only";

/** ESP32 pump actual state (`ON`/`OFF`). */
export type PumpState = "ON" | "OFF";

/** ESP32 servo actual state (`TERBUKA`/`TERTUTUP`). */
export type ServoState = "TERBUKA" | "TERTUTUP";

/** MongoDB `devices` document. `apiKeyHash` never leaves the server. */
export type DeviceDocument = {
  _id?: ObjectId;
  deviceId: string;
  ownerId: string;
  name?: string;
  macAddress?: string;
  apiKeyHash?: string;
  mode?: DeviceMode;
  /** `full` default; `soil-only` = only soil moisture sensor; no water fail-safe; pump OFF. */
  sensorMode?: SensorMode;
  desiredPumpState?: boolean;
  /** One-shot servo command timestamp; server clears on next telemetry ack. */
  desiredServoTriggerAt?: Date | string | number | null;
  createdAt?: Date;
  lastSeenAt?: Date | string | null;
  /** Latest telemetry snapshot (`PANDUAN.md` §5.1); server-set, optional. */
  lastWaterDistanceCm?: number | null;
  lastSoilMoisturePct?: number;
  lastPumpState?: PumpState;
  lastServoState?: ServoState;
};

/** Safe device view for lists; `apiKeyHash` is never included. */
export type DeviceListItem = {
  id: string;
  deviceId: string;
  name: string | null;
  macAddress: string | null;
  mode: DeviceMode;
  sensorMode: SensorMode;
  status: DeviceStatus;
  lastSeenAt: string | null;
  createdAt: string | null;
};

/** Latest telemetry snapshot mirrored on the `devices` document; `null` until data arrives. */
export type DeviceSnapshot = {
  waterDistanceCm: number | null;
  waterLevelPct: number | null;
  soilMoisturePct: number | null;
  pumpState: PumpState | null;
  servoState: ServoState | null;
};

/** Full safe device view for a detail page; `apiKeyHash` is never included. */
export type DeviceDetail = DeviceListItem & {
  desiredPumpState: boolean;
  snapshot: DeviceSnapshot;
};

function finiteOrNull(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Map a raw `devices` document to a safe detail view; `apiKeyHash` dropped. */
export function toDeviceDetail(
  device: DeviceDocument,
  now: number = Date.now(),
): DeviceDetail {
  const waterDistanceCm = finiteOrNull(device.lastWaterDistanceCm);
  return {
    ...toDeviceListItem(device, now),
    desiredPumpState: device.desiredPumpState === true,
    snapshot: {
      waterDistanceCm,
      waterLevelPct: waterDistanceCm === null ? null : calculateWaterLevelPct(waterDistanceCm),
      soilMoisturePct: finiteOrNull(device.lastSoilMoisturePct),
      pumpState: device.lastPumpState ?? null,
      servoState: device.lastServoState ?? null,
    },
  };
}

/** Map a raw `devices` document to a safe view; `apiKeyHash` dropped. */
export function toDeviceListItem(
  device: DeviceDocument,
  now: number = Date.now(),
): DeviceListItem {
  const lastSeen = device.lastSeenAt ?? null;
  return {
    id: device._id?.toString() ?? device.deviceId,
    deviceId: device.deviceId,
    name: device.name ?? null,
    macAddress: device.macAddress ?? null,
    mode: device.mode ?? "AUTO",
    sensorMode: device.sensorMode ?? "full",
    status: computeDeviceStatus(lastSeen, now),
    lastSeenAt: lastSeen ? new Date(lastSeen).toISOString() : null,
    createdAt: device.createdAt ? new Date(device.createdAt).toISOString() : null,
  };
}
