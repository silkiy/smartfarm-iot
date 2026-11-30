import type { UserRole } from "@/lib/users";
import type { DeviceListItem } from "@/lib/devices";

/** Admin-safe user view; `passwordHash` never included. */
export type AdminUserView = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string | null;
};

/** Admin-safe global device view; `apiKeyHash` never included. */
export type AdminDeviceView = DeviceListItem & {
  ownerId: string;
  ownerName: string | null;
};

/** System-wide summary for the admin panel. */
export type AdminStats = {
  users: number;
  devices: number;
  online: number;
  offline: number;
  alerts: number;
};

export type AdminOverview = {
  stats: AdminStats;
  devices: AdminDeviceView[];
  users: AdminUserView[];
};
