import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Cpu } from "lucide-react";
import { requireSession } from "@/lib/auth-guard";
import { listDevicesForOwner } from "@/lib/device-queries";
import { pickDevice } from "@/lib/resolve-device";
import { buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { SampleNotice } from "@/components/ui/SampleNotice";
import { DeviceSwitcher } from "@/components/layout/DeviceSwitcher";
import { HistoryPanel } from "@/components/history/HistoryPanel";

export const metadata: Metadata = { title: "Riwayat & Log" };

type HistoryPageProps = {
  searchParams: Promise<{ device?: string | string[] }>;
};

export default function HistoryPage({ searchParams }: HistoryPageProps) {
  return (
    <Suspense fallback={<HistorySkeleton />}>
      <HistoryContent searchParams={searchParams} />
    </Suspense>
  );
}

function HistorySkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <div className="h-10 w-full animate-pulse rounded-lg bg-surface-container" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-64 w-full animate-pulse rounded-lg bg-surface-container" />
        <div className="h-64 w-full animate-pulse rounded-lg bg-surface-container" />
      </div>
      <p role="status" className="sr-only">
        Memuat riwayat…
      </p>
    </div>
  );
}

async function HistoryContent({ searchParams }: HistoryPageProps) {
  const user = await requireSession();
  const devices = await listDevicesForOwner(user.id);
  const params = await searchParams;
  const requested = Array.isArray(params.device) ? params.device[0] : params.device;
  const device = pickDevice(devices, requested);

  if (!device) {
    return (
      <EmptyState
        icon={Cpu}
        title="Belum ada riwayat perangkat"
        description="Riwayat telemetri tersedia setelah Anda mendaftarkan dan menghubungkan perangkat ESP32."
        action={
          <Link href="/dashboard/devices" className={buttonClass()}>
            Tambah perangkat
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Riwayat & log"
        description="Tinjau tren sensor dan aktivitas aktuator. Data pada layar ini masih berupa contoh sampai penyimpanan telemetri tersedia."
        meta={<SampleNotice />}
        actions={
          <DeviceSwitcher devices={devices} value={device.deviceId} basePath="/dashboard/history" />
        }
      />

      <HistoryPanel />
    </div>
  );
}
