import { getDb } from "@/lib/db";
import { toDeviceListItem, type DeviceDocument, type DeviceListItem } from "@/lib/devices";

const DEVICES_COLLECTION = "devices";

/**
 * Server-only list of a user's devices. `apiKeyHash` is never selected, so it
 * can never leak into a view model (AGENT.md §11).
 */
export async function listDevicesForOwner(
  ownerId: string,
  limit = 200,
): Promise<DeviceListItem[]> {
  const db = await getDb();
  const docs = await db
    .collection<DeviceDocument>(DEVICES_COLLECTION)
    .find({ ownerId }, { projection: { apiKeyHash: 0, passwordHash: 0 } })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  return docs.map((device) => toDeviceListItem(device));
}

/**
 * Server-only list of ALL registered devices (`ADMIN` only; caller enforces role).
 * `apiKeyHash`/`passwordHash` are never selected, so they can never leak into a view model.
 */
export async function listAllDevices(limit = 200): Promise<DeviceListItem[]> {
  const db = await getDb();
  const docs = await db
    .collection<DeviceDocument>(DEVICES_COLLECTION)
    .find({}, { projection: { apiKeyHash: 0, passwordHash: 0 } })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  return docs.map((device) => toDeviceListItem(device));
}
