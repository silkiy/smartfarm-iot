"use client";

import { useEffect, useRef, useState } from "react";
import { FlaskConical, Power, Settings2, ShieldAlert, Waves } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/cn";
import { cardClass } from "@/components/ui/styles";

type Mode = "AUTO" | "MANUAL";
type PumpState = "ON" | "OFF";
type ConfirmAction = { kind: "pump"; target: PumpState } | { kind: "servo" };

type ControlPanelProps = {
  deviceId: string;
  deviceName: string;
  initialMode: Mode;
  tankCm: number;
};

const AUTOMATION_RULES = [
  {
    title: "Siklus sirkulasi pompa",
    body: "Pompa menyala otomatis 5 menit, lalu istirahat 10 menit.",
  },
  {
    title: "Override media kering",
    body: "Bila kelembapan media < 30% saat fase istirahat, pompa menyala 2 menit.",
  },
  {
    title: "Dosis nutrisi otomatis",
    body: "Servo membuka 3 detik lalu menutup, dengan jeda 60 detik antar dosis.",
  },
];

export function ControlPanel({
  deviceId,
  deviceName,
  initialMode,
  tankCm,
}: ControlPanelProps) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [pumpDesired, setPumpDesired] = useState<PumpState>("ON");
  const [pumpActual, setPumpActual] = useState<PumpState>("ON");
  const [pumpPending, setPumpPending] = useState<PumpState | null>(null);
  const [servoOpen, setServoOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    const pendingTimers = timers.current;
    return () => {
      pendingTimers.forEach((timer) => clearTimeout(timer));
    };
  }, []);

  function schedule(callback: () => void, delay: number) {
    const timer = setTimeout(callback, delay);
    timers.current.push(timer);
  }

  function switchMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    setMessage(
      `Mode ${next} dipilih pada simulasi ini. Perubahan belum dikirim ke perangkat.`,
    );
  }

  function requestPump(target: PumpState) {
    if (mode !== "MANUAL" || pumpPending) return;
    setConfirm({ kind: "pump", target });
  }

  function requestServo() {
    if (mode !== "MANUAL" || servoOpen) return;
    setConfirm({ kind: "servo" });
  }

  function runConfirmed() {
    if (!confirm) return;
    const action = confirm;
    setConfirm(null);

    if (action.kind === "pump") {
      const target = action.target;
      setPumpPending(target);
      setMessage(
        `Perintah pompa ${target} dikirim. Menunggu eksekusi perangkat (maks. 5 detik).`,
      );
      schedule(() => {
        setPumpDesired(target);
        setPumpActual(target);
        setPumpPending(null);
        setMessage(`Simulasi: status pompa diperbarui ke ${target} secara lokal.`);
      }, 1600);
      return;
    }

    setServoOpen(true);
    setMessage("Dispenser terbuka — menutup otomatis dalam 3 detik.");
    schedule(() => {
      setServoOpen(false);
      setMessage("Simulasi: dispenser tertutup, dosis selesai.");
    }, 3000);
  }

  const pumpLocked = mode !== "MANUAL" || pumpPending !== null;

  return (
    <div className="flex flex-col gap-6">
      <p
        role="status"
        className="flex items-start gap-2 rounded-md border border-outline-variant bg-surface-container-low px-4 py-3 text-xs leading-relaxed text-on-surface-variant"
      >
        <Settings2 size={15} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
        Mode demo UI — perubahan mode dan perintah aktuator belum dikirim ke perangkat. Endpoint
        kontrol dibangun pada task backend berikutnya.
      </p>

      <section className={cn(cardClass, "flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between")}>
        <div>
          <h3 className="font-headline text-lg font-semibold text-on-surface">Mode operasi</h3>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-on-surface-variant">
            Pilih antara penjadwalan otomatis ESP32 atau kendali aktuator manual langsung.
          </p>
        </div>

        <div
          role="group"
          aria-label="Pilih mode operasi"
          className="inline-flex w-fit rounded-md border border-outline-variant bg-surface-container-low p-1"
        >
          {(["AUTO", "MANUAL"] as const).map((value) => {
            const active = mode === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => switchMode(value)}
                aria-pressed={active}
                className={cn(
                  "rounded px-5 py-2 text-sm font-semibold transition-colors duration-150",
                  active
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-variant hover:text-on-surface",
                )}
              >
                {value}
              </button>
            );
          })}
        </div>
      </section>

      {message ? (
        <p role="status" aria-live="polite" className="text-xs font-medium text-on-surface-variant">
          {message}
        </p>
      ) : null}

      {mode === "AUTO" ? (
        <section className={cn(cardClass, "flex flex-col gap-4 p-5")}>
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Settings2 size={20} strokeWidth={1.75} aria-hidden="true" className="text-primary" />
              <h3 className="font-headline text-base font-semibold text-on-surface">
                Aturan budidaya otomatis aktif
              </h3>
            </div>
            <Badge tone="success">Jadwal AUTO berjalan</Badge>
          </header>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {AUTOMATION_RULES.map((rule) => (
              <div
                key={rule.title}
                className="flex flex-col gap-1.5 rounded-md border border-outline-variant bg-surface-container-low p-4"
              >
                <span className="text-xs font-semibold text-primary">{rule.title}</span>
                <p className="text-sm leading-relaxed text-on-surface">{rule.body}</p>
              </div>
            ))}
          </div>

          <p className="text-xs text-on-surface-variant">
            Tombol pompa dan dispenser nonaktif selama mode AUTO. Beralih ke MANUAL untuk
            mengendalikan aktuator secara langsung.
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <article className={cn(cardClass, "flex flex-col gap-4 p-5")}>
            <header className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-headline text-lg font-semibold text-on-surface">
                  Kontrol pompa air
                </h3>
                <p className="mt-0.5 text-[13px] text-on-surface-variant">
                  Relay sirkulasi NFT untuk {deviceName}
                </p>
              </div>
              <Badge tone={pumpPending ? "warning" : pumpActual === "ON" ? "success" : "neutral"}>
                {pumpPending ? "MENUNGGU" : `AKTUAL: ${pumpActual}`}
              </Badge>
            </header>

            <dl className="grid grid-cols-2 gap-3 rounded-md border border-outline-variant bg-surface-container-low p-4">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
                  Desired state
                </dt>
                <dd className="mt-1 font-headline text-lg font-semibold text-on-surface">
                  {pumpPending ?? pumpDesired}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
                  Actual state
                </dt>
                <dd
                  className={cn(
                    "mt-1 font-headline text-lg font-semibold",
                    pumpActual === "ON" ? "text-success" : "text-on-surface",
                  )}
                >
                  {pumpActual}
                </dd>
              </div>
            </dl>

            <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning-container/50 p-3 text-xs leading-relaxed text-on-warning-container">
              <ShieldAlert
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <p>
                Fail-safe mengunci pompa OFF bila jarak air &gt; 25 cm. Saat ini {tankCm} cm
                (aman).
              </p>
            </div>

            <footer className="flex flex-col gap-2 border-t border-outline-variant pt-4 sm:flex-row">
              <Button
                onClick={() => requestPump("ON")}
                disabled={pumpLocked || pumpDesired === "ON"}
                className="flex-1"
              >
                <Power size={16} strokeWidth={1.75} aria-hidden="true" />
                Nyalakan pompa
              </Button>
              <Button
                variant="secondary"
                onClick={() => requestPump("OFF")}
                disabled={pumpLocked || pumpDesired === "OFF"}
                className="flex-1"
              >
                Matikan pompa
              </Button>
            </footer>
          </article>

          <article className={cn(cardClass, "flex flex-col gap-4 p-5")}>
            <header className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-headline text-lg font-semibold text-on-surface">
                  Kontrol dispenser nutrisi
                </h3>
                <p className="mt-0.5 text-[13px] text-on-surface-variant">
                  Servo membuka 3 detik lalu menutup otomatis
                </p>
              </div>
              <Badge tone={servoOpen ? "success" : "neutral"}>
                {servoOpen ? "TERBUKA" : "TERTUTUP"}
              </Badge>
            </header>

            <div className="flex flex-col gap-2 rounded-md border border-outline-variant bg-surface-container-low p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-on-surface-variant">
                  Indikator aktivasi 3 detik
                </span>
                <span className="font-mono text-xs text-on-surface tabular-nums">
                  {servoOpen ? "Aktif (3,0 s)" : "Siap"}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Progres aktivasi dispenser"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={servoOpen ? 100 : 0}
                className="h-2 w-full overflow-hidden rounded-full bg-surface-container"
              >
                <div
                  className="h-full rounded-full bg-secondary transition-[width] duration-[3000ms] ease-linear"
                  style={{ width: servoOpen ? "100%" : "0%" }}
                />
              </div>
            </div>

            <p className="flex items-center gap-2 text-xs text-on-surface-variant">
              <FlaskConical size={14} strokeWidth={1.75} aria-hidden="true" />
              Dosis terakhir: 02:15:00 (3 detik), jeda antar dosis 60 detik.
            </p>

            <footer className="flex border-t border-outline-variant pt-4">
              <Button onClick={requestServo} disabled={servoOpen} className="w-full">
                <Waves size={16} strokeWidth={1.75} aria-hidden="true" />
                Buka dispenser (3 detik)
              </Button>
            </footer>
          </article>
        </section>
      )}

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm?.kind === "servo" ? "Buka dispenser nutrisi?" : "Kirim perintah pompa?"}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Batal
            </Button>
            <Button onClick={runConfirmed}>Kirim perintah</Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-on-surface-variant">
          {confirm?.kind === "servo"
            ? "Servo akan terbuka selama 3 detik untuk mendosis nutrisi, lalu menutup otomatis."
            : confirm?.kind === "pump"
              ? `Desired state pompa pada ${deviceId} akan diubah menjadi ${confirm.target}. Perangkat mengeksekusi maksimal 5 detik setelah perintah diterima.`
              : ""}
        </p>
      </Modal>
    </div>
  );
}
