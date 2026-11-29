import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Cpu, WifiOff } from "lucide-react";
import { requireSession } from "@/lib/auth-guard";
import { listDevicesForOwner } from "@/lib/device-queries";
import { pickDevice } from "@/lib/resolve-device";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { SampleNotice } from "@/components/ui/SampleNotice";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { TrendChart } from "@/components/dashboard/TrendChart";
import { DeviceSwitcher } from "@/components/layout/DeviceSwitcher";
import { cardClass, monoClass } from "@/components/ui/styles";
import {
  sampleMoistureSeries,
  sampleTelemetry,
  sampleWaterSeries,
  sampleXLabels,
} from "@/lib/sample-data";

export const metadata: Metadata = { title: "Monitoring" };

type MonitoringPageProps = {
  searchParams: Promise<{ device?: string | string[] }>;
};

export default function MonitoringPage({ searchParams }: MonitoringPageProps) {
  return (
    <Suspense fallback={<MonitoringSkeleton />}>
      <MonitoringContent searchParams={searchParams} />
    </Suspense>
  );
}

function MonitoringSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <div className="h-10 w-full animate-pulse rounded-lg bg-surface-container" />
      <div className="h-20 w-full animate-pulse rounded-lg bg-surface-container" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[0, 1, 2, 3, 4].map((card) => (
          <div key={card} className="h-28 w-full animate-pulse rounded-lg bg-surface-container" />
        ))}
      </div>
      <p role="status" className="sr-only">
        Memuat telemetri…
      </p>
    </div>
  );
}

async function MonitoringContent({ searchParams }: MonitoringPageProps) {
  const user = await requireSession();
  const devices = await listDevicesForOwner(user.id);
  const params = await searchParams;
  const requested = Array.isArray(params.device) ? params.device[0] : params.device;
  const device = pickDevice(devices, requested);

  if (!device) {
    return (
      <EmptyState
        icon={Cpu}
        title="Belum ada perangkat untuk dipantau"
        description="Daftarkan perangkat ESP32 terlebih dahulu agar telemetri level air dan kelembapan media dapat ditampilkan."
        action={
          <Link href="/dashboard/devices" className={buttonClass()}>
            Tambah perangkat
          </Link>
        }
      />
    );
  }

  const query = `?device=${encodeURIComponent(device.deviceId)}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Telemetri perangkat"
        description="Pantau pembacaan sensor dan status aktuator terakhir. Nilai di bawah adalah data contoh sampai endpoint telemetri tersedia."
        meta={<SampleNotice />}
        actions={
          <DeviceSwitcher
            devices={devices}
            value={device.deviceId}
            basePath="/dashboard/monitoring"
          />
        }
      />

      {device.status === "OFFLINE" ? (
        <p
          role="status"
          className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning-container/60 px-4 py-3 text-sm text-on-warning-container"
        >
          <WifiOff size={17} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
          Perangkat sedang OFFLINE. Pembacaan terakhir mungkin sudah tidak mencerminkan kondisi
          greenhouse.
        </p>
      ) : null}

      <section className={cn(cardClass, "flex flex-wrap items-center justify-between gap-4 p-5")}>
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
            <Cpu size={26} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate font-headline text-lg font-semibold text-on-surface">
                {device.name ?? device.deviceId}
              </h3>
              <Badge tone={device.status === "ONLINE" ? "success" : "danger"} dot>
                {device.status}
              </Badge>
            </div>
            <p className={cn(monoClass, "mt-1 text-xs")}>
              ID: {device.deviceId} · Terakhir terlihat: {formatDateTime(device.lastSeenAt)} (
              {formatRelativeTime(device.lastSeenAt)})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/dashboard/control${query}`} className={buttonClass()}>
            Buka kontrol
          </Link>
          <Link
            href={`/dashboard/history${query}`}
            className={buttonClass({ variant: "secondary" })}
          >
            Lihat riwayat
          </Link>
        </div>
      </section>

      <section aria-label="Metrik pemantauan" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          label="Level Air Tandon"
          badge={<Badge tone="success">SAFE</Badge>}
          value={`${sampleTelemetry.tankCm} cm`}
          detail={`${sampleTelemetry.tankPercent}% kapasitas`}
        />
        <MetricCard
          label="Kelembapan Media"
          badge={<Badge tone="success">NORMAL</Badge>}
          value={`${sampleTelemetry.moisturePercent}%`}
          detail="Ambang minimum 30%"
        />
        <MetricCard
          label="Pompa Air"
          value={sampleTelemetry.pumpState}
          valueClassName="text-success"
          detail="Desired: ON · Actual: ON"
        />
        <MetricCard
          label="Servo Nutrisi"
          value={sampleTelemetry.servoState}
          detail={sampleTelemetry.servoDetail}
        />
        <MetricCard
          label="Mode Operasi"
          value={<Badge tone="primary">{sampleTelemetry.mode}</Badge>}
          detail="Kontrol otomatis aktif"
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
          <header>
            <h3 className="font-headline text-base font-semibold text-on-surface">
              Telemetri Jarak Air (cm)
            </h3>
            <p className="text-[13px] text-on-surface-variant">
              Nilai lebih besar berarti permukaan air lebih jauh dari sensor.
            </p>
          </header>
          <TrendChart
            values={sampleWaterSeries}
            min={0}
            max={30}
            unit=""
            tone="primary"
            threshold={{ value: 25, label: "Kritis 25 cm", tone: "danger" }}
            xLabels={sampleXLabels}
            ariaLabel="Telemetri jarak air tandon, nilai terakhir 11,4 sentimeter"
          />
        </article>

        <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
          <header>
            <h3 className="font-headline text-base font-semibold text-on-surface">
              Telemetri Kelembapan Media (%)
            </h3>
            <p className="text-[13px] text-on-surface-variant">
              Pompa cadangan aktif bila kelembapan turun di bawah 30%.
            </p>
          </header>
          <TrendChart
            values={sampleMoistureSeries}
            min={0}
            max={100}
            unit="%"
            tone="success"
            threshold={{ value: 30, label: "Ambang 30%", tone: "warning" }}
            xLabels={sampleXLabels}
            ariaLabel="Telemetri kelembapan media tanam, nilai terakhir 68 persen"
          />
        </article>
      </section>
    </div>
  );
}
