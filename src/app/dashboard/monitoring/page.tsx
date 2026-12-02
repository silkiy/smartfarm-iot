import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Cpu, WifiOff } from "lucide-react";
import { requireSession } from "@/lib/auth-guard";
import { listDevicesForOwner } from "@/lib/device-queries";
import { getOwnedDeviceDetail, listOwnedTelemetry } from "@/lib/queries";
import { pickDevice } from "@/lib/resolve-device";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { TrendChart } from "@/components/dashboard/TrendChart";
import { DeviceSwitcher } from "@/components/layout/DeviceSwitcher";
import { cardClass, monoClass } from "@/components/ui/styles";
import type { TelemetryView } from "@/lib/telemetry";
import { formatTelemetryLog } from "@/lib/telemetry-log";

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

/** Four evenly-spaced labels from a chronological series. */
function xLabelsFor(points: TelemetryView[]): string[] {
  if (points.length === 0) return [];
  const fmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const pick = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))];
  const idx = [0, Math.floor((points.length - 1) / 3), Math.floor(((points.length - 1) * 2) / 3), points.length - 1];
  return idx.map((i) => fmt.format(new Date(pick(i).recordedAt)));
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

  const [detail, history] = await Promise.all([
    getOwnedDeviceDetail(user.id, device.deviceId),
    listOwnedTelemetry(user.id, device.deviceId, "24h", 60),
  ]);

  const snap = detail?.snapshot;
  const mode = detail?.mode ?? device.mode;
  const soilOnly = (detail?.sensorMode ?? device.sensorMode ?? "full") === "soil-only";
  const hasTelemetry = (snap?.waterDistanceCm != null && !soilOnly) || snap?.soilMoisturePct != null;

  const waterSeries = history.map((p) => p.waterDistanceCm).filter((x): x is number => x != null);
  const moistureSeries = history.map((p) => p.soilMoisturePct);
  const labels = xLabelsFor(history);
  const latestTelemetry = history.length ? history[history.length - 1] : null;
  const lastLine = latestTelemetry ? formatTelemetryLog(latestTelemetry) : null;
  const lastWater = waterSeries.length ? waterSeries[waterSeries.length - 1].toFixed(1) : null;
  const lastMoisture = moistureSeries.length ? moistureSeries[moistureSeries.length - 1].toFixed(0) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Telemetri perangkat"
        description="Pantau pembacaan sensor dan status aktuator terakhir dari database."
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

      <section aria-label="Metrik pemantauan" className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2", soilOnly ? "xl:grid-cols-4" : "xl:grid-cols-5")}>
        {!soilOnly ? (
          <MetricCard
            label="Level Air Tandon"
            value={snap?.waterDistanceCm != null ? `${snap.waterDistanceCm.toFixed(1)} cm` : "—"}
            detail={snap?.waterLevelPct != null ? `${Math.round(snap.waterLevelPct)}% kapasitas` : "Belum ada data"}
          />
        ) : null}
        <MetricCard
          label="Kelembapan Media"
                    value={snap?.soilMoisturePct != null ? `${Math.round(snap.soilMoisturePct)}%` : "—"}
          detail="Ambang minimum 30%"
        />
        <MetricCard
          label="Pompa Air"
          value={snap?.pumpState ?? "—"}
          valueClassName="text-success"
          detail={`Desired: ${detail?.desiredPumpState ? "ON" : "OFF"} · Actual: ${snap?.pumpState ?? "—"}`}
        />
        {!soilOnly ? (
          <MetricCard
            label="Servo Nutrisi"
            value={snap?.servoState ?? "—"}
            detail="Katup servo"
          />
        ) : null}
        <MetricCard
          label="Mode Operasi"
          value={<Badge tone="primary">{mode}</Badge>}
          detail="Kontrol aktif"
        />
      </section>

      {!hasTelemetry ? (
        <EmptyState
          icon={Cpu}
          title="Belum ada telemetri"
          description="Perangkat terdaftar tetapi belum mengirim pembacaan. Data akan muncul otomatis saat telemetri masuk."
        />
      ) : null}

      <section className={cn(cardClass, "flex flex-col gap-3 p-5")} aria-labelledby="monitoring-last-line-title">
        <header className="flex items-center justify-between gap-2">
          <h3 id="monitoring-last-line-title" className="font-headline text-base font-semibold text-on-surface">
            Last line
          </h3>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
            sama untuk WiFi &amp; USB
          </span>
        </header>
        <p className={cn(monoClass, "break-words rounded-md border border-outline-variant bg-surface-container-low p-3 text-xs leading-relaxed")}>
          {lastLine ?? "—"}
        </p>
        <p className="text-xs text-on-surface-variant">Log sama dari telemetri database; hanya koneksi berbeda.</p>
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
          {waterSeries.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-on-surface-variant">Belum ada data riwayat.</p>
          ) : (
            <TrendChart
              values={waterSeries}
              min={0}
              max={30}
              unit=""
              tone="primary"
              threshold={{ value: 25, label: "Kritis 25 cm", tone: "danger" }}
              xLabels={labels}
              ariaLabel={`Telemetri jarak air tandon, nilai terakhir ${lastWater ?? "tidak ada"} sentimeter`}
            />
          )}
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
          {moistureSeries.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-on-surface-variant">Belum ada data riwayat.</p>
          ) : (
            <TrendChart
              values={moistureSeries}
              min={0}
              max={100}
              unit="%"
              tone="success"
              threshold={{ value: 30, label: "Ambang 30%", tone: "warning" }}
              xLabels={labels}
              ariaLabel={`Telemetri kelembapan media tanam, nilai terakhir ${lastMoisture ?? "tidak ada"} persen`}
            />
          )}
        </article>
      </section>
    </div>
  );
}
