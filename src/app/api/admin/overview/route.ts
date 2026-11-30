import { apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth-guard";
import { appErrorToResponse } from "@/lib/app-error-http";
import { getDb } from "@/lib/db";
import { toDeviceListItem, type DeviceDocument } from "@/lib/devices";
import { computeDeviceStatus } from "@/lib/device-status";
import { ALERTS_COLLECTION } from "@/lib/alerts";
import type { StoredAlert } from "@/lib/alerts";
import type { UserDocument } from "@/lib/users";
import type { AdminDeviceView, AdminOverview, AdminUserView } from "@/lib/admin";

const USERS_COLLECTION = "users";
const DEVICES_COLLECTION = "devices";

const USER_PROJECTION = { passwordHash: 0 } as const;
const DEVICE_PROJECTION = { apiKeyHash: 0, passwordHash: 0 } as const;

function isoOrNull(value: Date | string | null | undefined): string | null {
  if (value == null || value === "") return null;
  const time = value instanceof Date ? value.getTime() : Date.parse(String(value));
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

/**
 * GET /api/admin/overview — ADMIN only. Global health + device + user monitoring.
 * Never exposes `passwordHash`, `apiKeyHash`, or any secret. `Cache-Control: no-store`.
 */
export async function GET(): Promise<Response> {
  try {
    await requireAdmin();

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
      ...toDeviceListItem(device, now),
      ownerId: device.ownerId,
      ownerName: ownerNames.get(device.ownerId) ?? null,
    }));

    let online = 0;
    for (const device of devices) {
      if (computeDeviceStatus(device.lastSeenAt ?? null, now) === "ONLINE") online += 1;
    }

    const overview: AdminOverview = {
      stats: {
        users: users.length,
        devices: devices.length,
        online,
        offline: devices.length - online,
        alerts: activeAlerts,
      },
      devices: deviceViews,
      users: userViews,
    };

    return apiSuccess(overview);
  } catch (error) {
    return appErrorToResponse(error);
  }
}
