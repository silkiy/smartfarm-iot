/** Human-readable telemetry/serial logs; identical wording for WiFi and USB. */

export type TelemetryLogView = {
  soilMoisturePct: number;
  mode: "AUTO" | "MANUAL";
  pumpState: "ON" | "OFF";
  servoState: "TERBUKA" | "TERTUTUP";
  soilOnly?: boolean;
  waterDistanceCm?: number | null;
  waterLevelPct?: number | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function moistureLabel(pct: number): string {
  if (pct < 30) return `kering (${Math.round(pct)}%)`;
  if (pct < 50) return `agak kering (${Math.round(pct)}%)`;
  if (pct <= 70) return `lembap (${Math.round(pct)}%)`;
  return `basah (${Math.round(pct)}%)`;
}

/** One human sentence; no connection-specific wording. */
export function formatTelemetryLog(view: TelemetryLogView): string {
  const soilOnly = view.soilOnly ?? false;
  const parts = [`Kelembapan media ${moistureLabel(view.soilMoisturePct)}`];

  if (!soilOnly && view.waterDistanceCm != null) {
    parts.push(`jarak air ${view.waterDistanceCm.toFixed(1)} cm`);
    if (view.waterLevelPct != null) parts.push(`level air ${Math.round(view.waterLevelPct)}%`);
  }

  parts.push(`mode ${view.mode}`);
  parts.push(`pompa ${view.pumpState}`);
  if (!soilOnly) parts.push(`servo ${view.servoState}`);
  parts.push(soilOnly ? "sensor soil-only" : "sensor penuh");

  return parts.join(" · ");
}

/** Turn a serial line into human words; keep `@JSON` machine payload intact for forwarding. */
export function formatSerialLine(line: string): string {
  const trimmed = line.trim();
  if (!trimmed) return "";

  if (trimmed.startsWith("@JSON ")) {
    try {
      const payload = JSON.parse(trimmed.slice("@JSON ".length));
      if (isRecord(payload)) return formatJsonPayload(payload);
    } catch {
      return `Log JSON tidak valid: ${trimmed.slice(0, 120)}`;
    }
  }

  if (trimmed.startsWith("SENSOR_ERR")) return `Sensor belum siap: ${trimmed.slice("SENSOR_ERR".length).trim() || "kalibrasi belum diisi"}`;

  return trimmed;
}

function formatJsonPayload(payload: Record<string, unknown>): string {
  const soilMoisturePct = numberOrNull(payload.soilMoisturePct);
  if (soilMoisturePct == null || payload.soilOnly !== true || payload.valid === false) {
    return `Sensor belum siap: data tidak valid`;
  }

  const mode = payload.mode === "MANUAL" ? "MANUAL" : "AUTO";
  const soilOnly = payload.soilOnly === true;
  const pumpState = payload.pumpState === "ON" ? "ON" : "OFF";
  const servoState = payload.servoState === "TERBUKA" ? "TERBUKA" : "TERTUTUP";

  const log = formatTelemetryLog({
    soilMoisturePct,
    mode,
    pumpState,
    servoState,
    soilOnly,
    waterDistanceCm: numberOrNull(payload.waterDistanceCm),
    waterLevelPct: numberOrNull(payload.waterLevelPct),
  });

  const rawDetails: string[] = [];
  const raw = numberOrNull(payload.raw) ?? numberOrNull(payload.avg);
  const min = numberOrNull(payload.min);
  const max = numberOrNull(payload.max);
  const spread = numberOrNull(payload.spread);
  if (raw != null) rawDetails.push(`raw ${Math.round(raw)}`);
  if (min != null && max != null) rawDetails.push(`min ${Math.round(min)} / max ${Math.round(max)}`);
  if (spread != null) rawDetails.push(`spread ${Math.round(spread)}`);

  return rawDetails.length ? `${log} · ${rawDetails.join(" · ")}` : log;
}
