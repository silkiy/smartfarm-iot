import type { DeviceListItem } from "@/lib/devices";

/**
 * Resolve the `?device=` query against the user's own devices. Unknown IDs fall
 * back to the newest device instead of leaking whether another user owns them.
 */
export function pickDevice(
  devices: DeviceListItem[],
  requested: string | undefined,
): DeviceListItem | null {
  if (requested) {
    const match = devices.find((device) => device.deviceId === requested);
    if (match) return match;
  }
  return devices[0] ?? null;
}
