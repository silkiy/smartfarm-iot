"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { TrendChart } from "@/components/dashboard/TrendChart";
import { cardClass } from "@/components/ui/styles";
import {
  historySeries,
  sampleModeLog,
  samplePumpLog,
  sampleServoLog,
  type HistoryRange,
} from "@/lib/sample-data";

const RANGES: Array<{ value: HistoryRange; label: string }> = [
  { value: "1h", label: "1 jam" },
  { value: "24h", label: "24 jam" },
  { value: "7d", label: "7 hari" },
];

function formatValue(value: number, digits = 1): string {
  return value.toFixed(digits);
}

export function HistoryPanel() {
  const [range, setRange] = useState<HistoryRange>("24h");
  const data = historySeries[range];

  const waterMin = Math.min(...data.water);
  const waterMax = Math.max(...data.water);
  const moistureAvg =
    data.moisture.reduce((total, value) => total + value, 0) / data.moisture.length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-on-surface-variant">
          Menampilkan {data.label} · data contoh.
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

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
          <header>
            <h3 className="font-headline text-base font-semibold text-on-surface">
              Tren jarak air (cm)
            </h3>
            <p className="text-[13px] text-on-surface-variant tabular-nums">
              {data.label} · Min {formatValue(waterMin)} cm / Maks {formatValue(waterMax)} cm
            </p>
          </header>
          <TrendChart
            values={data.water}
            min={0}
            max={30}
            unit=""
            tone="primary"
            threshold={{ value: 25, label: "Kritis 25 cm", tone: "danger" }}
            xLabels={data.xLabels}
            ariaLabel={`Tren jarak air ${data.label}, minimum ${formatValue(waterMin)} sentimeter, maksimum ${formatValue(waterMax)} sentimeter`}
          />
        </article>

        <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
          <header>
            <h3 className="font-headline text-base font-semibold text-on-surface">
              Tren kelembapan media (%)
            </h3>
            <p className="text-[13px] text-on-surface-variant tabular-nums">
              {data.label} · Rata-rata {formatValue(moistureAvg)}%
            </p>
          </header>
          <TrendChart
            values={data.moisture}
            min={0}
            max={100}
            unit="%"
            tone="success"
            threshold={{ value: 30, label: "Ambang 30%", tone: "warning" }}
            xLabels={data.xLabels}
            ariaLabel={`Tren kelembapan media ${data.label}, rata-rata ${formatValue(moistureAvg)} persen`}
          />
        </article>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
          <h3 className="font-headline text-base font-semibold text-on-surface">
            Riwayat pompa ON/OFF
          </h3>
          <ul className="divide-y divide-outline-variant">
            {samplePumpLog.map((entry) => (
              <li key={`${entry.label}-${entry.time}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="text-on-surface">{entry.label}</span>
                <span className="shrink-0 font-mono text-[11px] text-on-surface-variant tabular-nums">
                  {entry.time}
                </span>
              </li>
            ))}
          </ul>
        </article>

        <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
          <h3 className="font-headline text-base font-semibold text-on-surface">
            Riwayat aktivasi servo
          </h3>
          <ul className="divide-y divide-outline-variant">
            {sampleServoLog.map((entry) => (
              <li key={`${entry.label}-${entry.time}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="text-on-surface">{entry.label}</span>
                <span className="shrink-0 font-mono text-[11px] text-on-surface-variant tabular-nums">
                  {entry.time}
                </span>
              </li>
            ))}
          </ul>
        </article>

        <article className={cn(cardClass, "flex flex-col gap-3 p-5")}>
          <h3 className="font-headline text-base font-semibold text-on-surface">
            Riwayat mode operasi
          </h3>
          <ul className="divide-y divide-outline-variant">
            {sampleModeLog.map((entry) => (
              <li key={`${entry.label}-${entry.time}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="text-on-surface">{entry.label}</span>
                <span className="shrink-0 font-mono text-[11px] text-on-surface-variant tabular-nums">
                  {entry.time}
                </span>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </div>
  );
}
