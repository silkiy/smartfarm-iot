import { Cpu } from "lucide-react";
import { requireSession } from "@/lib/auth-guard";
import { listAllDevices, listDevicesForOwner } from "@/lib/device-queries";
import { formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { DeviceActions } from "@/components/devices/DeviceActions";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { cardClass, monoClass } from "@/components/ui/styles";

const headCellClass =
  "px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant";

/**
 * Server Component. Regular `USER`: ONLY own devices (`ownerId === session.user.id`).
 * `ADMIN`: ALL registered devices globally. `apiKeyHash`/`passwordHash` are never selected/returned.
 */
export async function DeviceList() {
  const session = await requireSession();
  const isAdmin = session.role === "ADMIN";
  const devices = isAdmin ? await listAllDevices() : await listDevicesForOwner(session.id);

  if (devices.length === 0) {
    return (
      <EmptyState
        icon={Cpu}
        title="Belum ada perangkat"
        description="Gunakan tombol Tambah perangkat di atas untuk mendaftarkan kontroler ESP32 pertama Anda."
      />
    );
  }

  return (
    <div className={cn(cardClass, "overflow-x-auto")}>
      <table className="w-full min-w-[920px] border-collapse text-left">
        <caption className="sr-only">{isAdmin ? "Daftar semua perangkat ESP32 terdaftar" : "Daftar perangkat ESP32 milik Anda"}</caption>
        <thead className="border-b border-outline-variant bg-surface-container-low">
          <tr>
            <th scope="col" className={headCellClass}>Nama perangkat</th>
            <th scope="col" className={headCellClass}>ID perangkat</th>
            <th scope="col" className={headCellClass}>MAC address</th>
            <th scope="col" className={headCellClass}>Status</th>
            <th scope="col" className={headCellClass}>Terakhir terlihat</th>
            <th scope="col" className={cn(headCellClass, "text-right")}>Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {devices.map((device) => (
            <tr
              key={device.id}
              className="transition-colors duration-150 hover:bg-surface-container-low/60"
            >
              <td className="px-4 py-3.5">
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-on-surface">
                    {device.name ?? device.deviceId}
                  </span>
                  <span className="text-[11px] text-on-surface-variant">Mode {device.mode}</span>
                </div>
              </td>
              <td className={cn("px-4 py-3.5", monoClass, "text-xs")}>{device.deviceId}</td>
              <td className={cn("px-4 py-3.5", monoClass, "text-xs")}>
                {device.macAddress ?? "—"}
              </td>
              <td className="px-4 py-3.5">
                <Badge tone={device.status === "ONLINE" ? "success" : "danger"} dot>
                  {device.status}
                </Badge>
              </td>
              <td className="px-4 py-3.5 text-xs text-on-surface-variant tabular-nums">
                {formatRelativeTime(device.lastSeenAt)}
              </td>
              <td className="px-4 py-3.5">
                <DeviceActions deviceId={device.deviceId} name={device.name ?? device.deviceId} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
