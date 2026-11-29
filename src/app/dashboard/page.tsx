import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Clock,
  Cpu,
  Droplets,
  FlaskConical,
  Power,
  Settings2,
} from "lucide-react";
import { requireSession } from "@/lib/auth-guard";
import { listDevicesForOwner } from "@/lib/device-queries";
import { formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { TrendChart } from "@/components/dashboard/TrendChart";
import { SampleNotice } from "@/components/ui/SampleNotice";
import { cardClass, eyebrowClass, monoClass } from "@/components/ui/styles";
import {
  sampleAlerts,
  sampleMoistureSeries,
  samplePumpLog,
  sampleTelemetry,
  sampleWaterSeries,
  sampleXLabels,
} from "@/lib/sample-data";

export const metadata: Metadata = { title: "Ringkasan" };

const TIME_ZONE = "Asia/Jakarta";

function greetingForNow(): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  );

  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 19) return "Selamat sore";
  return "Selamat malam";
}

function todayLabel(): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

function MoistureRing({ percent }: { percent: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percent / 100);

  return (
    <svg
      viewBox="0 0 64 64"
      className="h-16 w-16 -rotate-90"
      role="img"
      aria-label={`Kelembapan media ${percent}%`}
    >
      <circle
        cx="32"
        cy="32"
        r={radius}
        fill="none"
        strokeWidth="6"
        stroke="currentColor"
        className="text-surface-container"
      />
      <circle
        cx="32"
        cy="32"
        r={radius}
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        stroke="currentColor"
        className="text-success"
      />
    </svg>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <DashboardOverview />
    </Suspense>
  );
}

function OverviewSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <div className="h-28 w-full animate-pulse rounded-lg bg-surface-container" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <div key={card} className="h-32 w-full animate-pulse rounded-lg bg-surface-container" />
        ))}
      </div>
      <p role="status" className="sr-only">
        Memuat ringkasan…
      </p>
    </div>
  );
}

async function DashboardOverview() {
  const user = await requireSession();
  const devices = await listDevicesForOwner(user.id);
  const device = devices[0] ?? null;
  const firstName = (user.name.trim() || user.email).split(/\s+/)[0];

  const query = device ? `?device=${encodeURIComponent(device.deviceId)}` : "";
  const recentAlerts = sampleAlerts.slice(0, 3);

  return (
    <div className="flex flex-col gap-6">
      <section
        className={cn(
          cardClass,
          "flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:justify-between lg:p-6",
        )}
      >
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
              {greetingForNow()}, {firstName}
            </h2>
            <SampleNotice />
          </div>
          <p className="text-sm text-on-surface-variant">{todayLabel()} · Waktu Indonesia Barat</p>
          <p className="flex items-center gap-1.5 text-xs text-on-surface-variant">
            <Clock size={13} strokeWidth={1.75} aria-hidden="true" />
            Telemetri contoh diperbarui {sampleTelemetry.updatedAt}
          </p>
        </div>

        {device ? (
          <dl className="grid grid-cols-2 gap-4 rounded-md border border-outline-variant bg-surface-container-low px-4 py-3 sm:grid-cols-3">
            <div className="min-w-0">
              <dt className={eyebrowClass}>Perangkat aktif</dt>
              <dd className="truncate text-sm font-semibold text-on-surface">
                {device.name ?? device.deviceId}
              </dd>
            </div>
            <div>
              <dt className={eyebrowClass}>Koneksi</dt>
              <dd className="mt-1">
                <Badge tone={device.status === "ONLINE" ? "success" : "danger"} dot>
                  {device.status}
                </Badge>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className={eyebrowClass}>Terakhir terlihat</dt>
              <dd className={cn(monoClass, "truncate text-xs")}>
                {formatRelativeTime(device.lastSeenAt)}
              </dd>
            </div>
          </dl>
        ) : null}
      </section>

      {!device ? (
        <EmptyState
          icon={Cpu}
          title="Belum ada perangkat terdaftar"
          description="Tambahkan perangkat ESP32 pertama Anda untuk mulai memantau level air tandon dan kelembapan media tanam."
          action={
            <Link href="/dashboard/devices" className={buttonClass()}>
              Tambah perangkat
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          }
        />
      ) : (
        <>
          <section aria-label="Metrik telemetri utama" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <MetricCard
              label="Level Air Tandon"
              sublabel="Sensor ultrasonik"
              badge={<Badge tone="success">SAFE</Badge>}
              value={`${sampleTelemetry.tankCm} cm`}
              detail={`${sampleTelemetry.tankPercent}% kapasitas · zona aman 5–15 cm`}
              visual={
                <div
                  className="flex h-20 w-8 flex-col justify-end overflow-hidden rounded border border-outline-variant bg-surface-container-low"
                  role="img"
                  aria-label={`Level air ${sampleTelemetry.tankPercent}%`}
                >
                  <div
                    className="w-full bg-secondary"
                    style={{ height: `${sampleTelemetry.tankPercent}%` }}
                  />
                </div>
              }
            />

            <MetricCard
              label="Kelembapan Media"
              sublabel="Media tanam"
              badge={<Badge tone="success">NORMAL</Badge>}
              value={`${sampleTelemetry.moisturePercent}%`}
              detail="Ambang minimum 30%"
              visual={<MoistureRing percent={sampleTelemetry.moisturePercent} />}
            />

            <MetricCard
              label="Pompa Air"
              sublabel="Status aktuator aktual"
              icon={<Power size={20} strokeWidth={1.75} className="text-primary" aria-hidden="true" />}
              value={sampleTelemetry.pumpState}
              valueClassName="text-success"
              detail={sampleTelemetry.pumpDetail}
            />

            <MetricCard
              label="Dispenser Nutrisi"
              sublabel="Katup servo"
              icon={
                <FlaskConical
                  size={20}
                  strokeWidth={1.75}
                  className="text-on-surface-variant"
                  aria-hidden="true"
                />
              }
              value={sampleTelemetry.servoState}
              detail={sampleTelemetry.servoDetail}
            />

            <MetricCard
              label="Mode Operasi"
              sublabel="Kebijakan kontrol"
              icon={
                <Settings2
                  size={20}
                  strokeWidth={1.75}
                  className="text-primary"
                  aria-hidden="true"
                />
              }
              value={
                <Badge tone="primary" className="text-xs">
                  {sampleTelemetry.mode}
                </Badge>
              }
              detail={
                <Link
                  href={`/dashboard/control${query}`}
                  className="inline-flex items-center gap-1 rounded-md font-semibold text-primary hover:underline"
                >
                  Kelola kontrol
                  <ArrowRight size={13} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              }
            />
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
              <header className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-headline text-base font-semibold text-on-surface">
                    Tren Level Air (cm)
                  </h3>
                  <p className="text-[13px] text-on-surface-variant">
                    Zona aman 5–15 cm · peringatan &gt;20 cm
                  </p>
                </div>
                <Link
                  href={`/dashboard/history${query}`}
                  className="rounded-md text-[13px] font-semibold text-primary hover:underline"
                >
                  Riwayat lengkap
                </Link>
              </header>
              <TrendChart
                values={sampleWaterSeries}
                min={0}
                max={30}
                unit=""
                tone="primary"
                threshold={{ value: 25, label: "Kritis 25 cm", tone: "danger" }}
                xLabels={sampleXLabels}
                ariaLabel="Tren level air tandon dalam sentimeter, nilai terakhir 11,4 cm"
              />
            </article>

            <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
              <header className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-headline text-base font-semibold text-on-surface">
                    Tren Kelembapan Media (%)
                  </h3>
                  <p className="text-[13px] text-on-surface-variant">
                    Pompa otomatis aktif saat kelembapan &lt; 30%
                  </p>
                </div>
                <Badge tone="success">Rata-rata 66%</Badge>
              </header>
              <TrendChart
                values={sampleMoistureSeries}
                min={0}
                max={100}
                unit="%"
                tone="success"
                threshold={{ value: 30, label: "Ambang 30%", tone: "warning" }}
                xLabels={sampleXLabels}
                ariaLabel="Tren kelembapan media tanam dalam persen, nilai terakhir 68 persen"
              />
            </article>
          </section>

          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
              <header className="flex items-center justify-between gap-2">
                <h3 className="font-headline text-base font-semibold text-on-surface">
                  Aktivitas Pompa
                </h3>
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
                  AUTO 5m/10m
                </span>
              </header>
              <ul className="divide-y divide-outline-variant">
                {samplePumpLog.map((entry) => (
                  <li key={`${entry.label}-${entry.time}`} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-on-surface">{entry.label}</p>
                      <p className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                        {entry.time}
                      </p>
                    </div>
                    <Badge tone={entry.label.includes("ON") ? "success" : "neutral"}>
                      {entry.label.includes("ON") ? "ON" : "OFF"}
                    </Badge>
                  </li>
                ))}
              </ul>
            </article>

            <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
              <header className="flex items-center justify-between gap-2">
                <h3 className="font-headline text-base font-semibold text-on-surface">
                  Peringatan Terbaru
                </h3>
                <Link
                  href="/dashboard/alerts"
                  className="rounded-md text-[13px] font-semibold text-primary hover:underline"
                >
                  Lihat semua
                </Link>
              </header>
              <ul className="flex flex-col gap-2">
                {recentAlerts.map((alert) => (
                  <li
                    key={alert.id}
                    className={cn(
                      "flex items-start justify-between gap-2 rounded-md border p-3",
                      alert.severity === "CRITICAL"
                        ? "border-error/25 bg-error-container/60"
                        : "border-warning/25 bg-warning-container/60",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-on-surface">
                        <BellRing
                          size={12}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className={alert.severity === "CRITICAL" ? "text-error" : "text-warning"}
                        />
                        {alert.type}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-on-surface-variant">
                        {alert.message}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 font-mono text-[10px] font-semibold tabular-nums",
                        alert.severity === "CRITICAL" ? "text-error" : "text-warning",
                      )}
                    >
                      {alert.timestamp.slice(11, 16)}
                    </span>
                  </li>
                ))}
              </ul>
            </article>

            <article className={cn(cardClass, "flex flex-col justify-between gap-4 p-5")}>
              <header className="flex items-center justify-between gap-2">
                <h3 className="font-headline text-base font-semibold text-on-surface">
                  Info Koneksi Perangkat
                </h3>
                <Link
                  href={`/dashboard/monitoring${query}`}
                  className="rounded-md text-[13px] font-semibold text-primary hover:underline"
                >
                  Periksa
                </Link>
              </header>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                <div className="min-w-0">
                  <dt className={eyebrowClass}>ID perangkat</dt>
                  <dd className={cn(monoClass, "truncate text-xs")}>{device.deviceId}</dd>
                </div>
                <div className="min-w-0">
                  <dt className={eyebrowClass}>MAC address</dt>
                  <dd className={cn(monoClass, "truncate text-xs")}>
                    {device.macAddress ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className={eyebrowClass}>Mode</dt>
                  <dd className="mt-1">
                    <Badge tone="neutral">{device.mode}</Badge>
                  </dd>
                </div>
                <div>
                  <dt className={eyebrowClass}>Status</dt>
                  <dd className="mt-1">
                    <Badge tone={device.status === "ONLINE" ? "success" : "danger"} dot>
                      {device.status}
                    </Badge>
                  </dd>
                </div>
              </dl>

              <p className="flex items-center gap-1.5 border-t border-outline-variant pt-3 text-xs text-on-surface-variant">
                <Droplets size={13} strokeWidth={1.75} aria-hidden="true" />
                Heartbeat diperbarui setiap 5 detik.
              </p>
            </article>
          </section>
        </>
      )}
    </div>
  );
}
