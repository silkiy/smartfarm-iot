"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { TrendChart } from "@/components/dashboard/TrendChart";
import { cardClass } from "@/components/ui/styles";
import { apiSend } from "@/lib/api-client";
import type { TelemetryView } from "@/lib/telemetry";
import type { HistoryRange } from "@/lib/telemetry-history";
import { formatTelemetryLog } from "@/lib/telemetry-log";

const RANGES: Array<{ value: HistoryRange; label: string }> = [
  { value: "1h", label: "1 jam" },
  { value: "24h", label: "24 jam" },
  { value: "7d", label: "7 hari" },
];

const RANGE_LABEL: Record<HistoryRange, string> = {
  "1h": "1 jam terakhir",
  "24h": "24 jam terakhir",
  "7d": "7 hari terakhir",
};

type HistoryResponse = {
  deviceId: string;
  range: HistoryRange;
  points: TelemetryView[];
};

type LogEntry = { key: string; label: string; time: string };

function formatValue(value: number, digits = 1): string {
  return value.toFixed(digits);
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

function xLabelsFor(points: TelemetryView[]): string[] {
  if (points.length === 0) return [];
  const fmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const pick = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))];
  const idx = [0, Math.floor((points.length - 1) / 3), Math.floor(((points.length - 1) * 2) / 3), points.length - 1];
  return idx.map((i) => fmt.format(new Date(pick(i).recordedAt)));
}

/** Derive ON/OFF or state transitions from a chronological series. */
function deriveTransitions(
  points: TelemetryView[],
  pick: (p: TelemetryView) => string,
  label: (value: string) => string,
  onlyValue?: string,
): LogEntry[] {
  const entries: LogEntry[] = [];
  let previous: string | null = null;
  for (const point of points) {
    const current = pick(point);
    if (previous !== null && current !== previous && (onlyValue === undefined || current === onlyValue)) {
      entries.push({ key: `${point.recordedAt}-${current}`, label: label(current), time: formatTime(point.recordedAt) });
    }
    previous = current;
  }
  return entries.reverse();
}

export function HistoryPanel({ deviceId }: { deviceId: string }) {
  const [range, setRange] = useState<HistoryRange>("24h");
  const [points, setPoints] = useState<TelemetryView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const data = await apiSend<HistoryResponse>(
          `/api/devices/${encodeURIComponent(deviceId)}/history?range=${range}`,
          "GET",
        );
        if (active) {
          setPoints(data.points ?? []);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setPoints([]);
          setError(err instanceof Error ? err.message : "Gagal memuat riwayat.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [deviceId, range]);

  const water = useMemo(() => points.map((p) => p.waterDistanceCm).filter((x): x is number => x != null), [points]);
  const moisture = useMemo(() => points.map((p) => p.soilMoisturePct), [points]);
  const labels = useMemo(() => xLabelsFor(points), [points]);

  const waterMin = water.length ? Math.min(...water) : 0;
  const waterMax = water.length ? Math.max(...water) : 0;
  const moistureAvg = moisture.length ? moisture.reduce((t, v) => t + v, 0) / moisture.length : 0;
  const latestTelemetry = points.length ? points[points.length - 1] : null;
  const lastLine = latestTelemetry ? formatTelemetryLog(latestTelemetry) : null;

  const pumpLog = useMemo(
    () => deriveTransitions(points, (p) => p.pumpState, (v) => `Pompa ${v}`).slice(0, 5),
    [points],
  );
  const servoLog = useMemo(
    () => deriveTransitions(points, (p) => p.servoState, (v) => (v === "TERBUKA" ? "Servo terbuka" : "Servo tertutup"), "TERBUKA").slice(0, 5),
    [points],
  );
  const modeLog = useMemo(
    () => deriveTransitions(points, (p) => p.mode, (v) => `Beralih ke mode ${v}`).slice(0, 5),
    [points],
  );

  const empty = !loading && points.length === 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-on-surface-variant">
          Menampilkan {RANGE_LABEL[range]} · dari database.
        </p>
        <div
          role="group"
          aria-label="Pilih rentang waktu"
          className="inline-flex w-fit rounded-md border border-outline-variant bg-surface-container-low p-1"
        >
          {RANGES.map((option) => {
            const active = range === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setRange(option.value)}
                aria-pressed={active}
                className={cn(
                  "rounded px-3 py-1.5 text-xs font-semibold transition-colors duration-150",
                  active
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-variant hover:text-on-surface",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-md border border-error/30 bg-error-container/50 px-4 py-3 text-sm text-on-error-container">
          {error}
        </p>
      ) : null}

      <section className={cn(cardClass, "flex flex-col gap-3 p-5")} aria-labelledby="history-last-line-title">
        <header className="flex items-center justify-between gap-2">
          <h3 id="history-last-line-title" className="font-headline text-base font-semibold text-on-surface">
            Last line
          </h3>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
            sama untuk WiFi &amp; USB
          </span>
        </header>
        <p className="break-words rounded-md border border-outline-variant bg-surface-container-low p-3 font-mono text-xs leading-relaxed text-on-surface-variant">
          {lastLine ?? "—"}
        </p>
        <p className="text-xs text-on-surface-variant">Log sama dari telemetri database; hanya koneksi berbeda.</p>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
          <header>
            <h3 className="font-headline text-base font-semibold text-on-surface">
              Tren jarak air (cm)
            </h3>
            <p className="text-[13px] text-on-surface-variant tabular-nums">
              {RANGE_LABEL[range]} · Min {formatValue(waterMin)} cm / Maks {formatValue(waterMax)} cm
            </p>
          </header>
          {loading ? (
            <p className="px-2 py-8 text-center text-sm text-on-surface-variant" aria-busy="true">Memuat…</p>
          ) : water.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-on-surface-variant">Belum ada data riwayat.</p>
          ) : (
            <TrendChart
              values={water}
              min={0}
              max={30}
              unit=""
              tone="primary"
              threshold={{ value: 25, label: "Kritis 25 cm", tone: "danger" }}
              xLabels={labels}
              ariaLabel={`Tren jarak air ${RANGE_LABEL[range]}, minimum ${formatValue(waterMin)} sentimeter, maksimum ${formatValue(waterMax)} sentimeter`}
            />
          )}
        </article>

        <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
          <header>
            <h3 className="font-headline text-base font-semibold text-on-surface">
              Tren kelembapan media (%)
            </h3>
            <p className="text-[13px] text-on-surface-variant tabular-nums">
              {RANGE_LABEL[range]} · Rata-rata {formatValue(moistureAvg)}%
            </p>
          </header>
          {loading ? (
            <p className="px-2 py-8 text-center text-sm text-on-surface-variant" aria-busy="true">Memuat…</p>
          ) : moisture.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-on-surface-variant">Belum ada data riwayat.</p>
          ) : (
            <TrendChart
              values={moisture}
              min={0}
              max={100}
              unit="%"
              tone="success"
              threshold={{ value: 30, label: "Ambang 30%", tone: "warning" }}
              xLabels={labels}
              ariaLabel={`Tren kelembapan media ${RANGE_LABEL[range]}, rata-rata ${formatValue(moistureAvg)} persen`}
            />
          )}
        </article>
      </section>

      {empty ? (
        <p className={cn(cardClass, "px-4 py-10 text-center text-sm text-on-surface-variant")}>
          Belum ada telemetri pada rentang ini. Data akan muncul setelah perangkat mengirim pembacaan.
        </p>
      ) : (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
            <h3 className="font-headline text-base font-semibold text-on-surface">
              Riwayat pompa ON/OFF
            </h3>
            <ul className="divide-y divide-outline-variant">
              {pumpLog.length === 0 ? (
                <li className="py-2.5 text-sm text-on-surface-variant">Tidak ada perubahan pada rentang ini.</li>
              ) : (
                pumpLog.map((entry) => (
                  <li key={entry.key} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="text-on-surface">{entry.label}</span>
                    <span className="shrink-0 font-mono text-[11px] text-on-surface-variant tabular-nums">
                      {entry.time}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </article>

          <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
            <h3 className="font-headline text-base font-semibold text-on-surface">
              Riwayat aktivasi servo
            </h3>
            <ul className="divide-y divide-outline-variant">
              {servoLog.length === 0 ? (
                <li className="py-2.5 text-sm text-on-surface-variant">Tidak ada aktivasi pada rentang ini.</li>
              ) : (
                servoLog.map((entry) => (
                  <li key={entry.key} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="text-on-surface">{entry.label}</span>
                    <span className="shrink-0 font-mono text-[11px] text-on-surface-variant tabular-nums">
                      {entry.time}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </article>

          <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
            <h3 className="font-headline text-base font-semibold text-on-surface">
              Riwayat mode operasi
            </h3>
            <ul className="divide-y divide-outline-variant">
              {modeLog.length === 0 ? (
                <li className="py-2.5 text-sm text-on-surface-variant">Tidak ada perubahan pada rentang ini.</li>
              ) : (
                modeLog.map((entry) => (
                  <li key={entry.key} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="text-on-surface">{entry.label}</span>
                    <span className="shrink-0 font-mono text-[11px] text-on-surface-variant tabular-nums">
                      {entry.time}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </article>
        </section>
      )}
    </div>
  );
}
