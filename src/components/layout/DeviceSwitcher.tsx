"use client";

import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

type SwitcherDevice = {
  deviceId: string;
  name: string | null;
  status: "ONLINE" | "OFFLINE";
};

type DeviceSwitcherProps = {
  devices: SwitcherDevice[];
  value: string;
  basePath: string;
  className?: string;
};

/** Selects a device and navigates to the same screen with `?device=`. */
export function DeviceSwitcher({ devices, value, basePath, className }: DeviceSwitcherProps) {
  const router = useRouter();

  return (
    <div className={cn("relative", className)}>
      <label htmlFor="device-switcher" className="sr-only">
        Pilih perangkat
      </label>
      <select
        id="device-switcher"
        value={value}
        onChange={(event) => {
          router.push(`${basePath}?device=${encodeURIComponent(event.target.value)}`);
        }}
        className="w-full appearance-none rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-9 text-sm text-on-surface transition-colors duration-150 hover:border-outline focus:border-primary sm:w-auto sm:min-w-64"
      >
        {devices.map((device) => (
          <option key={device.deviceId} value={device.deviceId}>
            {device.name ?? device.deviceId} — {device.deviceId}
            {device.status === "OFFLINE" ? " (offline)" : ""}
          </option>
        ))}
      </select>
      <ChevronDown
        size={16}
        strokeWidth={1.75}
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
      />
    </div>
  );
}
