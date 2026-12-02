import { getDb } from "@/lib/db";
import { toDeviceDetail, type DeviceDetail, type DeviceDocument } from "@/lib/devices";
import { toTelemetryView, TELEMETRY_COLLECTION, type TelemetryDocument, type TelemetryView } from "@/lib/telemetry";
import { downsample, RANGE_WINDOW_MS, type HistoryRange } from "@/lib/telemetry-history";
import { toAlertView, ALERTS_COLLECTION, type StoredAlert, type AlertView } from "@/lib/alerts";
import { computeDeviceStatus } from "@/lib/device-status";
import type { UserDocument } from "@/lib/users";
import type { AdminOverview, AdminDeviceView, AdminUserView } from "@/lib/admin";

const DEVICES_COLLECTION = "devices";
const USERS_COLLECTION = "users";

const DEVICE_PROJECTION = { apiKeyHash: 0, passwordHash: 0 } as const;
const USER_PROJECTION = { passwordHash: 0 } as const;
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
  soilOnly: 1,
} as const;

function isoOrNull(value: Date | string | null | undefined): string | null {
  if (value == null || value === "") return null;
  const time = value instanceof Date ? value.getTime() : Date.parse(String(value));
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

/** Full safe device detail for a page; owner-scoped; `apiKeyHash` never selected. */
export async function getOwnedDeviceDetail(ownerId: string, deviceId: string): Promise<DeviceDetail | null> {
  const db = await getDb();
  const doc = await db
    .collection<DeviceDocument>(DEVICES_COLLECTION)
    .findOne({ deviceId, ownerId }, { projection: DEVICE_PROJECTION });
  return doc ? toDeviceDetail(doc) : null;
}

/** Chronological downsampled telemetry for a page; owner-scoped. */
export async function listOwnedTelemetry(
  ownerId: string,
  deviceId: string,
  range: HistoryRange = "24h",
  maxPoints = 60,
): Promise<TelemetryView[]> {
  const db = await getDb();
  const since = new Date(Date.now() - RANGE_WINDOW_MS[range]);
  const docs = await db
    .collection<TelemetryDocument>(TELEMETRY_COLLECTION)
    .find(
      { deviceId, ownerId, recordedAt: { $gte: since } },
      { sort: { recordedAt: 1 }, projection: TELEMETRY_PROJECTION },
    )
    .toArray();
  return downsample(docs.map(toTelemetryView), maxPoints);
}

/** Latest safe alerts for a user; newest first. */
export async function listAlertsForOwner(ownerId: string, limit = 100): Promise<AlertView[]> {
  const db = await getDb();
  const docs = await db
    .collection<StoredAlert>(ALERTS_COLLECTION)
    .find({ ownerId }, { sort: { createdAt: -1 }, limit })
    .toArray();
  return docs.map(toAlertView);
}

/** Count unresolved alerts for a user. */
export async function countUnresolvedAlertsForOwner(ownerId: string): Promise<number> {
  const db = await getDb();
  return db.collection<StoredAlert>(ALERTS_COLLECTION).countDocuments({ ownerId, resolved: false });
}

/** Recent alerts for a user (e.g. dashboard summary). */
export async function listRecentAlertsForOwner(ownerId: string, limit = 3): Promise<AlertView[]> {
  const db = await getDb();
  const docs = await db
    .collection<StoredAlert>(ALERTS_COLLECTION)
    .find({ ownerId }, { sort: { createdAt: -1 }, limit })
    .toArray();
  return docs.map(toAlertView);
}

/** Admin global overview; ADMIN enforced by caller. No secrets. */
export async function getAdminOverviewData(): Promise<AdminOverview> {
  const db = await getDb();
  const now = Date.now();

  const [users, devices, activeAlerts] = await Promise.all([
    db.collection<UserDocument>(USERS_COLLECTION).find({}, { projection: USER_PROJECTION }).sort({ createdAt: -1 }).toArray(),
    db.collection<DeviceDocument>(DEVICES_COLLECTION).find({}, { projection: DEVICE_PROJECTION }).sort({ createdAt: -1 }).toArray(),
    db.collection<StoredAlert>(ALERTS_COLLECTION).countDocuments({ resolved: false }),
  ]);

  const userViews: AdminUserView[] = users.map((user) => ({
    id: user._id?.toString() ?? "",
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: isoOrNull(user.createdAt),
  }));

  const ownerNames = new Map<string, string>();
  for (const user of users) {
    const id = user._id?.toString();
    if (id) ownerNames.set(id, user.name);
  }

  const deviceViews: AdminDeviceView[] = devices.map((device) => ({
    // reuse safe mapping; status on-read
    id: device._id?.toString() ?? device.deviceId,
    deviceId: device.deviceId,
    name: device.name ?? null,
    macAddress: device.macAddress ?? null,
    mode: device.mode ?? "AUTO",
    sensorMode: device.sensorMode ?? "full",
    status: computeDeviceStatus(device.lastSeenAt ?? null, now),
    lastSeenAt: isoOrNull(device.lastSeenAt),
    createdAt: isoOrNull(device.createdAt),
    ownerId: device.ownerId,
    ownerName: ownerNames.get(device.ownerId) ?? null,
  }));

  let online = 0;
  for (const device of devices) {
    if (computeDeviceStatus(device.lastSeenAt ?? null, now) === "ONLINE") online += 1;
  }

  return {
    stats: { users: users.length, devices: devices.length, online, offline: devices.length - online, alerts: activeAlerts },
    devices: deviceViews,
    users: userViews,
  };
}
