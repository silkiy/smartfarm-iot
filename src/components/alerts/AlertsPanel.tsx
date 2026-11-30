"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, CircleCheck, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { cardClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { apiSend } from "@/lib/api-client";
import type { AlertView, AlertKind } from "@/lib/alerts";

type SeverityFilter = "ALL" | "CRITICAL" | "WARNING";
type TypeFilter = "ALL" | AlertKind;

const TYPE_OPTIONS: Array<{ value: TypeFilter; label: string }> = [
  { value: "ALL", label: "Semua tipe" },
  { value: "TANK_CRITICAL", label: "TANK_CRITICAL" },
  { value: "TANK_LOW", label: "TANK_LOW" },
  { value: "MEDIA_DRY", label: "MEDIA_DRY" },
  { value: "DEVICE_OFFLINE", label: "DEVICE_OFFLINE" },
];

const SEVERITY_OPTIONS: Array<{ value: SeverityFilter; label: string }> = [
  { value: "ALL", label: "Semua tingkat" },
  { value: "CRITICAL", label: "CRITICAL" },
  { value: "WARNING", label: "WARNING" },
];

const selectClass =
  "w-full appearance-none rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-9 text-sm text-on-surface transition-colors duration-150 hover:border-outline focus:border-primary";

type AlertsResponse = { alerts: AlertView[]; count: number };

export function AlertsPanel() {
  const [alerts, setAlerts] = useState<AlertView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("ALL");
  const [selected, setSelected] = useState<AlertView | null>(null);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const data = await apiSend<AlertsResponse>("/api/alerts", "GET");
        if (active) {
          setAlerts(data.alerts ?? []);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setAlerts([]);
          setError(err instanceof Error ? err.message : "Gagal memuat peringatan.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(
    () =>
      alerts.filter(
        (alert) =>
          (typeFilter === "ALL" || alert.type === typeFilter) &&
          (severityFilter === "ALL" || alert.severity === severityFilter),
      ),
    [alerts, typeFilter, severityFilter],
  );

  const unresolved = alerts.filter((alert) => !alert.resolved).length;
  const critical = alerts.filter((alert) => !alert.resolved && alert.severity === "CRITICAL").length;
  const resolved = alerts.length - unresolved;

  async function resolveSelected() {
    if (!selected) return;
    setResolving(true);
    setError(null);
    try {
      const updated = await apiSend<AlertView>(
        `/api/alerts/${encodeURIComponent(selected.id)}/resolve`,
        "POST",
      );
      setAlerts((current) => current.map((alert) => (alert.id === updated.id ? updated : alert)));
      setSelected(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menandai selesai.");
    } finally {
      setResolving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <article className={cn(cardClass, "flex items-center justify-between gap-3 p-5")}>
          <div>
            <p className="text-xs font-semibold text-on-surface-variant">Belum ditangani</p>
            <p className="mt-1 font-headline text-2xl font-bold tabular-nums text-on-surface">
              {unresolved}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-warning-container text-on-warning-container">
            <TriangleAlert size={19} strokeWidth={1.75} aria-hidden="true" />
          </span>
        </article>

        <article className={cn(cardClass, "flex items-center justify-between gap-3 p-5")}>
          <div>
            <p className="text-xs font-semibold text-on-surface-variant">Kritis aktif</p>
            <p className="mt-1 font-headline text-2xl font-bold tabular-nums text-error">
              {critical}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-error-container text-on-error-container">
            <TriangleAlert size={19} strokeWidth={1.75} aria-hidden="true" />
          </span>
        </article>

        <article className={cn(cardClass, "flex items-center justify-between gap-3 p-5")}>
          <div>
            <p className="text-xs font-semibold text-on-surface-variant">Selesai</p>
            <p className="mt-1 font-headline text-2xl font-bold tabular-nums text-success">
              {resolved}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-success-container text-on-success-container">
            <CircleCheck size={19} strokeWidth={1.75} aria-hidden="true" />
          </span>
        </article>
      </section>

      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-lg font-semibold text-on-surface">
            Daftar peringatan
          </h2>
          <p className="text-sm text-on-surface-variant">
            Peringatan kritis selalu menampilkan teks dan ikon, bukan hanya warna.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative">
            <label htmlFor="filter-type" className="sr-only">
              Filter berdasarkan tipe peringatan
            </label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
              className={cn(selectClass, "sm:w-44")}
            >
              {TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
            />
          </div>

          <div className="relative">
            <label htmlFor="filter-severity" className="sr-only">
              Filter berdasarkan tingkat keparahan
            </label>
            <select
              id="filter-severity"
              value={severityFilter}
              onChange={(event) => setSeverityFilter(event.target.value as SeverityFilter)}
              className={cn(selectClass, "sm:w-40")}
            >
              {SEVERITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
            />
          </div>
        </div>
      </section>

      {error ? (
        <p role="alert" className="rounded-md border border-error/30 bg-error-container/50 px-4 py-3 text-sm text-on-error-container">
          {error}
        </p>
      ) : null}

      <div className={cn(cardClass, "overflow-x-auto")}>
        <table className="w-full min-w-[900px] border-collapse text-left">
          <caption className="sr-only">Daftar peringatan perangkat</caption>
          <thead className="border-b border-outline-variant bg-surface-container-low">
            <tr>
              {["Tipe & tingkat", "Deskripsi & rekomendasi", "Perangkat", "Waktu", "Status", "Aksi"].map(
                (label) => (
                  <th
                    key={label}
                    scope="col"
                    className={cn(
                      "px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant",
                      label === "Aksi" && "text-right",
                    )}
                  >
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {filtered.map((alert) => (
              <tr key={alert.id} className="transition-colors duration-150 hover:bg-surface-container-low/60">
                <td className="px-4 py-4">
                  <div className="flex flex-col gap-1.5">
                    <span className="font-mono text-[13px] font-medium text-on-surface">
                      {alert.type}
                    </span>
                    <Badge tone={alert.severity === "CRITICAL" ? "danger" : "warning"}>
                      {alert.severity}
                    </Badge>
                  </div>
                </td>
                <td className="max-w-md px-4 py-4">
                  <p className="text-sm leading-snug text-on-surface">{alert.message}</p>
                  <p className="mt-1 text-xs leading-snug text-on-surface-variant">
                    Rekomendasi: {alert.recommendation}
                  </p>
                </td>
                <td className="px-4 py-4 font-mono text-xs text-on-surface-variant">
                  {alert.deviceId}
                </td>
                <td className="px-4 py-4 font-mono text-xs text-on-surface-variant tabular-nums">
                  {alert.timestamp.slice(0, 16).replace("T", " ")}
                </td>
                <td className="px-4 py-4">
                  <Badge
                    tone={alert.resolved ? "success" : alert.severity === "CRITICAL" ? "danger" : "warning"}
                  >
                    {alert.resolved ? "Selesai" : "Belum ditangani"}
                  </Badge>
                </td>
                <td className="px-4 py-4 text-right">
                  {alert.resolved ? (
                    <span className="text-xs font-medium text-on-surface-variant">Diakui</span>
                  ) : (
                    <Button size="sm" onClick={() => setSelected(alert)}>
                      Tandai selesai
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {loading ? (
          <p className="px-4 py-10 text-center text-sm text-on-surface-variant" aria-busy="true">Memuat…</p>
        ) : filtered.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-on-surface-variant">
            {alerts.length === 0 ? "Belum ada peringatan." : "Tidak ada peringatan yang cocok dengan filter saat ini."}
          </p>
        ) : null}
      </div>

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title="Tandai peringatan selesai?"
        description="Konfirmasi bahwa kondisi sudah diperiksa dan ditangani."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelected(null)}>
              Batal
            </Button>
            <Button onClick={resolveSelected} disabled={resolving}>{resolving ? "Menyimpan…" : "Tandai selesai"}</Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-on-surface-variant">
          {selected
            ? `${selected.type} — ${selected.message} Peringatan akan ditandai selesai di database.`
            : ""}
        </p>
      </Modal>
    </div>
  );
}
