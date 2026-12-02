"use client";

import { useRef, useState } from "react";
import { Cable, Cpu, ShieldCheck, Unplug } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { cardClass, fieldClass, fieldLabelClass, monoClass, sectionTitleClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { formatSerialLine } from "@/lib/telemetry-log";

/**
 * Browser Web Serial (no WiFi on ESP32, no secrets on ESP32).
 * `esp32-soil-test.ino` -> USB COM -> `navigator.serial` -> `POST /api/iot/telemetry` `soilOnly`.
 * localhost secure context; Chrome/Edge; close Arduino Serial Monitor; no pump.
 */
type SerialPortLike = {
  open: (opts: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  readable: { getReader: () => { read: () => Promise<{ value?: Uint8Array; done: boolean }>; releaseLock: () => void } } | null;
};
type NavigatorSerial = { serial: { requestPort: () => Promise<SerialPortLike> } };

const BAUD = 115200;
const INTERVAL_MS = 12000;

export function UsbSoilSerial() {
  const [apiKey, setApiKey] = useState("");
  const [connected, setConnected] = useState(false);
  const [lastLine, setLastLine] = useState<string | null>(null);
  const [lastSend, setLastSend] = useState<string | null>(null);
  const [soilPct, setSoilPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const portRef = useRef<SerialPortLike | null>(null);
  const readerRef = useRef<{ releaseLock: () => void } | null>(null);
  const cancelRef = useRef(false);
  const lastSentRef = useRef(0);

  const webSerialAvailable =
    typeof navigator !== "undefined" &&
    typeof window !== "undefined" &&
    "serial" in navigator &&
    window.isSecureContext;

  function apiBase(): string {
    return window.location.origin;
  }

  async function postSoilOnly(pct: number): Promise<boolean> {
    const key = apiKey.trim();
    if (!key) return false;
    try {
      const res = await fetch(`${apiBase()}/api/iot/telemetry`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": key },
        body: JSON.stringify({ soilOnly: true, soilMoisturePct: pct, mode: "AUTO" }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async function onLine(text: string) {
    const trimmed = text.trim();
    setLastLine(formatSerialLine(trimmed).slice(0, 240));
    if (!trimmed.startsWith("@JSON ")) return;

    let payload: { soilOnly?: boolean; soilMoisturePct?: unknown; valid?: boolean };
    try {
      payload = JSON.parse(trimmed.slice("@JSON ".length));
    } catch {
      return;
    }
    if (payload.soilOnly !== true || typeof payload.soilMoisturePct !== "number") return;
    if (payload.valid === false) return;
    const pct = Math.max(0, Math.min(100, payload.soilMoisturePct));
    setSoilPct(pct);

    const now = Date.now();
    if (now - lastSentRef.current < INTERVAL_MS) return;
    lastSentRef.current = now;
    const ok = await postSoilOnly(pct);
    setLastSend(`${new Date().toLocaleTimeString("id-ID")} -> ${ok ? "2xx" : "fail"}`);
  }

  async function readLoop(port: SerialPortLike) {
    const decoder = new TextDecoder();
    let buffer = "";
    try {
      const readable = port.readable;
      if (!readable) return;
      const reader = readable.getReader();
      readerRef.current = reader;
      while (!cancelRef.current) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 1);
          void onLine(line);
        }
      }
      reader.releaseLock();
    } catch (e) {
      if (!cancelRef.current) setError(e instanceof Error ? e.message : "serial error");
    }
  }

  async function connect() {
    setError(null);
    try {
      const nav = navigator as unknown as NavigatorSerial;
      const port = await nav.serial.requestPort();
      await port.open({ baudRate: BAUD });
      portRef.current = port;
      cancelRef.current = false;
      setConnected(true);
      void readLoop(port);
    } catch (e) {
      setError(e instanceof Error ? e.message : "gagal connect USB");
    }
  }

  async function disconnect() {
    cancelRef.current = true;
    try {
      readerRef.current?.releaseLock();
    } catch {
      // ignore
    }
    try {
      await portRef.current?.close();
    } catch {
      // ignore
    }
    portRef.current = null;
    setConnected(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Koneksi USB tanpa WiFi"
        description="ESP32 dikirim lewat USB Serial ke halaman ini. Peramban membaca `@JSON`, memvalidasi `soilOnly`, lalu mengirim `soilMoisturePct` ke `POST /api/iot/telemetry` dengan `x-api-key`. Tidak ada WiFi di ESP32 dan tidak ada pompa."
        meta={<Badge tone={connected ? "success" : "neutral"} dot>{connected ? "USB terhubung" : "USB tidak terhubung"}</Badge>}
      />

      {!webSerialAvailable ? (
        <p role="alert" className="rounded-lg border border-warning/30 bg-warning-container/60 px-4 py-3 text-sm text-on-warning-container">
          Web Serial tidak tersedia. Pakai <strong>Chrome/Edge</strong> + `http://localhost` atau `https`; tutup Arduino Serial Monitor; bukan Firefox. Jalankan `npm run dev`, buka `http://localhost:3000/dashboard/usb-soil`.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-lg border border-error/30 bg-error-container/60 px-4 py-3 text-sm text-on-error-container">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <section className={cn(cardClass, "flex flex-col gap-5 p-5 sm:p-6")} aria-labelledby="usb-connection-title">
            <header className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
                <Cable size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 id="usb-connection-title" className={sectionTitleClass}>Koneksi perangkat</h3>
                <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">
                  `COM5`, baud `115200`, `sensorMode=soil-only`, `@JSON` `soilOnly`, `soilMoisturePct` 0..100. Perangkat wajib terdaftar `POST /api/devices`.
                </p>
              </div>
            </header>

            <label className="flex flex-col gap-1.5">
              <span className={fieldLabelClass}>`x-api-key` perangkat</span>
              <input
                id="usb-api-key"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className={fieldClass}
                placeholder="x-api-key (not printed)"
                autoComplete="off"
                spellCheck={false}
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={connect} disabled={connected || !apiKey.trim() || !webSerialAvailable}>
                <Cable size={17} strokeWidth={1.75} aria-hidden="true" />
                Connect USB
              </Button>
              <Button type="button" variant="secondary" onClick={disconnect} disabled={!connected}>
                <Unplug size={17} strokeWidth={1.75} aria-hidden="true" />
                Disconnect
              </Button>
            </div>

            <p className="text-xs leading-relaxed text-on-surface-variant">
              Kunci disimpan hanya di state browser untuk request ini; tidak dicetak, tidak di-commit, tidak dikirim ke ESP32. Satu Serial port tidak bisa dipakai dua app.
            </p>
          </section>

          <section className={cn(cardClass, "flex flex-col gap-4 p-5 sm:p-6")} aria-labelledby="usb-status-title">
            <header>
              <h3 id="usb-status-title" className={sectionTitleClass}>Status koneksi</h3>
              <p className="mt-1 text-sm text-on-surface-variant">Tidak ada data dummy; `—` berarti belum ada data.</p>
            </header>

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-outline-variant bg-surface-container-low p-4">
                <dt className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Connected</dt>
                <dd className="mt-1 text-sm font-semibold text-on-surface">{connected ? "yes" : "no"}</dd>
              </div>
              <div className="rounded-md border border-outline-variant bg-surface-container-low p-4">
                <dt className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Soil %</dt>
                <dd className="mt-1 text-sm font-semibold text-on-surface">{soilPct == null ? "—" : `${Math.round(soilPct)}%`}</dd>
              </div>
              <div className="rounded-md border border-outline-variant bg-surface-container-low p-4">
                <dt className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Last send</dt>
                <dd className="mt-1 text-sm font-semibold text-on-surface">{lastSend ?? "—"}</dd>
              </div>
              <div className="rounded-md border border-outline-variant bg-surface-container-low p-4">
                <dt className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Last line</dt>
                <dd className={cn(monoClass, "mt-1 break-all text-xs")}>{lastLine ?? "—"}</dd>
              </div>
            </dl>
          </section>

          <section className={cn(cardClass, "flex flex-col gap-4 p-5 sm:p-6")} aria-labelledby="usb-steps-title">
            <header className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-container-low text-on-surface-variant">
                <Cpu size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div>
                <h3 id="usb-steps-title" className={sectionTitleClass}>Petunjuk setup</h3>
                <p className="mt-1 text-sm text-on-surface-variant">Firmware `esp32-soil-test.ino`, tanpa WiFi di ESP32.</p>
              </div>
            </header>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-on-surface-variant">
              <li>`npm run dev`, login, buka `/dashboard/usb-soil`. Chrome/Edge, `http://localhost`. Tutup Arduino Serial Monitor.</li>
              <li>Flash `firmware/esp32-soil-test/esp32-soil-test.ino`. USB `COM5`, `GPIO34`, `115200`. <strong>AO sensor → `GPIO34`, bukan `DO`.</strong></li>
              <li>`GND sensor ↔ GND ESP32`, `VCC sensor` sesuai datasheet, output `AO` ≤3.3V. Tidak ada pompa di firmware ini.</li>
              <li>Daftarkan perangkat `POST /api/devices` `sensorMode=soil-only`, simpan `x-api-key` SEKALI, tempel di kolom di atas (tidak di-print/di-commit).</li>
              <li>Kalibrasi `SOIL_AIR_VALUE` / `SOIL_WATER_VALUE`, `SOIL_CALIBRATED=true`, recompile + flash. `SENSOR_ERR` / `valid=false` tidak diteruskan.</li>
              <li>Connect USB, pilih port. `@JSON soilOnly` `soilMoisturePct` valid dikirim setiap ~12s. Monitoring `/dashboard/monitoring`, `MEDIA_DRY&lt;30`.</li>
            </ol>
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <section className={cn(cardClass, "flex flex-col gap-3 p-5")} aria-labelledby="usb-safety-title">
            <header className="flex items-center gap-2">
              <ShieldCheck size={18} strokeWidth={1.75} aria-hidden="true" className="text-primary" />
              <h3 id="usb-safety-title" className={sectionTitleClass}>Keamanan</h3>
            </header>
            <ul className="space-y-2 text-sm leading-relaxed text-on-surface-variant">
              <li>`soilOnly:true`, `soilMoisturePct` 0..100.</li>
              <li>`sensorMode=soil-only`, backend `POST /api/iot/telemetry`, `x-api-key`, session + perangkat sendiri.</li>
              <li>No WiFi on ESP32; no `DEVICE_API_KEY`, no `config.h`, no `setInsecure`, no secrets on ESP32.</li>
              <li>No `waterDistanceCm`, no `waterLevelPct`, no `TANK_*`, no pump, no servo, no `pumpState`, no `servoState`.</li>
              <li>`MEDIA_DRY&lt;30`; pump forced OFF; `soil-only` tidak mengaktifkan pompa.</li>
            </ul>
          </section>

          <section className={cn(cardClass, "flex flex-col gap-3 p-5")}>
            <h3 className={sectionTitleClass}>Cara cepat</h3>
            <p className="text-sm leading-relaxed text-on-surface-variant">
              Gunakan menu <strong>USB tanpa WiFi</strong> di sidebar. Route `/dashboard/usb-soil`. Tidak perlu WiFi di ESP32; PC/website tetap perlu app + MongoDB + internet untuk API lokal/deploy.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
