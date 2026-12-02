import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Cpu, WifiOff } from "lucide-react";
import { requireSession } from "@/lib/auth-guard";
import { listDevicesForOwner } from "@/lib/device-queries";
import { getOwnedDeviceDetail } from "@/lib/queries";
import { pickDevice } from "@/lib/resolve-device";
import { buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { DeviceSwitcher } from "@/components/layout/DeviceSwitcher";
import { ControlPanel } from "@/components/control/ControlPanel";

export const metadata: Metadata = { title: "Kontrol Perangkat" };

type ControlPageProps = {
  searchParams: Promise<{ device?: string | string[] }>;
};

export default function ControlPage({ searchParams }: ControlPageProps) {
  return (
    <Suspense fallback={<ControlSkeleton />}>
      <ControlContent searchParams={searchParams} />
    </Suspense>
  );
}

function ControlSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <div className="h-10 w-full animate-pulse rounded-lg bg-surface-container" />
      <div className="h-24 w-full animate-pulse rounded-lg bg-surface-container" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-72 w-full animate-pulse rounded-lg bg-surface-container" />
        <div className="h-72 w-full animate-pulse rounded-lg bg-surface-container" />
      </div>
      <p role="status" className="sr-only">
        Memuat panel kontrol…
      </p>
    </div>
  );
}

async function ControlContent({ searchParams }: ControlPageProps) {
  const user = await requireSession();
  const devices = await listDevicesForOwner(user.id);
  const params = await searchParams;
  const requested = Array.isArray(params.device) ? params.device[0] : params.device;
  const device = pickDevice(devices, requested);

  if (!device) {
    return (
      <EmptyState
        icon={Cpu}
        title="Belum ada perangkat untuk dikontrol"
        description="Daftarkan perangkat ESP32 terlebih dahulu. Panel kontrol membutuhkan perangkat yang terhubung."
        action={
          <Link href="/dashboard/devices" className={buttonClass()}>
            Tambah perangkat
          </Link>
        }
      />
    );
  }

  const detail = await getOwnedDeviceDetail(user.id, device.deviceId);
  const tankCm = detail?.snapshot.waterDistanceCm ?? 0;
  const snap = detail?.snapshot;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Kontrol aktuator"
        description="Kelola mode operasi, pompa sirkulasi, dan dispenser nutrisi. Perintah manual hanya aktif pada mode MANUAL."
        actions={
          <DeviceSwitcher devices={devices} value={device.deviceId} basePath="/dashboard/control" />
        }
      />

      {device.status === "OFFLINE" ? (
        <p
          role="status"
          className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning-container/60 px-4 py-3 text-sm text-on-warning-container"
        >
          <WifiOff size={17} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
          Perangkat OFFLINE. Perintah akan menunggu hingga perangkat kembali mengirim heartbeat.
        </p>
      ) : null}

      <ControlPanel
        deviceId={device.deviceId}
        deviceName={device.name ?? device.deviceId}
        initialMode={detail?.mode ?? device.mode}
        tankCm={tankCm}
        initialPumpDesired={detail?.desiredPumpState ?? false}
        initialPumpActual={snap?.pumpState ?? "OFF"}
        initialServoState={snap?.servoState ?? "TERTUTUP"}
        soilOnly={(detail?.sensorMode ?? device.sensorMode ?? "full") === "soil-only"}
      />
    </div>
  );
}
