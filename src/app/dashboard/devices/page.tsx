import { Suspense } from "react";
import type { Metadata } from "next";
import { requireSession } from "@/lib/auth-guard";
import { AddDeviceDialog } from "@/components/devices/AddDeviceDialog";
import { DeviceList } from "@/components/devices/DeviceList";
import { PageHeader } from "@/components/ui/PageHeader";
import { cardClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Perangkat" };

function DeviceListSkeleton() {
  return (
    <div className={cn(cardClass, "overflow-hidden")}>
      <div className="h-11 border-b border-outline-variant bg-surface-container-low" />
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="flex items-center gap-4 border-b border-outline-variant px-4 py-4 last:border-0"
          aria-hidden="true"
        >
          <div className="h-4 w-40 animate-pulse rounded bg-surface-container" />
          <div className="h-4 w-28 animate-pulse rounded bg-surface-container" />
          <div className="h-4 w-32 animate-pulse rounded bg-surface-container" />
          <div className="ml-auto h-6 w-20 animate-pulse rounded-full bg-surface-container" />
        </div>
      ))}
      <p role="status" className="sr-only">
        Memuat daftar perangkat…
      </p>
    </div>
  );
}

export default async function DevicesPage() {
  const session = await requireSession();
  const isAdmin = session.role === "ADMIN";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Perangkat ESP32 terdaftar"
        description={
          isAdmin
            ? "Perangkat ditandai ONLINE bila telemetri diterima dalam 30 detik terakhir. Sebagai ADMIN, semua perangkat terdaftar tampil di sini."
            : "Perangkat ditandai ONLINE bila telemetri diterima dalam 30 detik terakhir. Hanya perangkat milik akun Anda yang tampil di sini."
        }
        actions={<AddDeviceDialog />}
      />

      <Suspense fallback={<DeviceListSkeleton />}>
        <DeviceList />
      </Suspense>
    </div>
  );
}
