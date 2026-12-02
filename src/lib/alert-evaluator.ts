import type { Db } from "mongodb";

/** `PANDUAN.md` §4.1 / `AGENT.md` §5: media dry threshold. */
export const MEDIA_DRY_PCT = 30;

/** Re-export tank thresholds from one place; no duplicate magic numbers. */
export { TANK_CRITICAL_CM, TANK_LOW_CM } from "./water-level";
import { TANK_CRITICAL_CM, TANK_LOW_CM } from "./water-level";

export const ALERTS_COLLECTION = "alerts";

export type AlertType = "TANK_LOW" | "TANK_CRITICAL" | "MEDIA_DRY";
export type AlertSeverity = "INFO" | "WARNING" | "CRITICAL";

/** Candidate alert before DB insert. */
export type AlertCandidate = {
  type: AlertType;
  severity: AlertSeverity;
  message: string;
};

/** `PANDUAN.md` §5.1 `alerts`. */
export type AlertDocument = {
  ownerId: string;
  deviceId: string;
  type: AlertType | "DEVICE_OFFLINE";
  severity: AlertSeverity;
  message: string;
  resolved: boolean;
  resolvedAt: Date | null;
  resolvedBy: string | null;
  createdAt: Date;
};

export type TelemetryAlertInput = {
  waterDistanceCm: number;
  soilMoisturePct: number;
};

/** `soil-only` pure rules: only `MEDIA_DRY` (`soilMoisturePct < 30`); no `TANK_*`. */
export function evaluateSoilOnlyAlerts(input: { soilMoisturePct: number }): AlertCandidate[] {
  const { soilMoisturePct } = input;
  if (!Number.isFinite(soilMoisturePct)) return [];
  if (soilMoisturePct < MEDIA_DRY_PCT) {
    return [{ type: "MEDIA_DRY", severity: "WARNING", message: `Kelembapan media tanam di bawah ambang ${MEDIA_DRY_PCT}%.` }];
  }
  return [];
}

/**
 * Pure alert rules (`todo.md` Task 10; `PANDUAN.md` §4.1; `AGENT.md` §5).
 *
 * `TANK_CRITICAL`: waterDistanceCm > 25, severity CRITICAL.
 * `TANK_LOW`: waterDistanceCm > 20 && <= 25, severity WARNING (not when >25).
 * `MEDIA_DRY`: soilMoisturePct < 30, severity WARNING.
 * Safe/normal ranges create no alert:
 * `<5` blind spot/full + safe; `5–15` safe; `15–20` normal; `<=20` not `TANK_LOW`;
 * soil `>=30` not `MEDIA_DRY`.
 * No servo/control/fail-safe logic here (Tasks 11/13/16).
 */
export function evaluateAlerts(input: TelemetryAlertInput): AlertCandidate[] {
  const { waterDistanceCm, soilMoisturePct } = input;
  const alerts: AlertCandidate[] = [];

  // Pure-layer defense in depth; route already rejects non-finite/out-of-range. Invalid is no alert.
  if (!Number.isFinite(waterDistanceCm) || !Number.isFinite(soilMoisturePct)) return alerts;

  if (waterDistanceCm > TANK_CRITICAL_CM) {
    alerts.push({
      type: "TANK_CRITICAL",
      severity: "CRITICAL",
      message: `Jarak permukaan air melewati batas kritis ${TANK_CRITICAL_CM} cm.`,
    });
  } else if (waterDistanceCm > TANK_LOW_CM) {
    // >20 and <=25; >25 handled above, not duplicated as TANK_LOW.
    alerts.push({
      type: "TANK_LOW",
      severity: "WARNING",
      message: "Level air tandon mulai menurun.",
    });
  }

  if (soilMoisturePct < MEDIA_DRY_PCT) {
    alerts.push({
      type: "MEDIA_DRY",
      severity: "WARNING",
      message: `Kelembapan media tanam di bawah ambang ${MEDIA_DRY_PCT}%.`,
    });
  }

  return alerts;
}

/**
 * Persist alerts with **atomic dedupe** (`AGENT.md` §11.4):
 * `updateOne(filter {deviceId,type,resolved:false}, {$setOnInsert:...}, {upsert:true})`.
 * Not read-then-write. Only `$setOnInsert`; no `$set` re-arming `createdAt`/`resolved`.
 * Selama `resolved:false` aktif tidak membuat duplikat; setelah resolve, filter tidak
 * match dan upsert boleh membuat alert aktif baru. `Promise.all` independent.
 */
export async function evaluateAndPersistAlerts(args: {
  db: Db;
  ownerId: string;
  deviceId: string;
  /** `undefined` in `soil-only` mode; no `TANK_*` alerts then. */
  waterDistanceCm?: number;
  soilMoisturePct: number;
  now: Date;
  /** `soil-only`: only `MEDIA_DRY`; no `TANK_LOW`/`TANK_CRITICAL`. */
  soilOnly?: boolean;
}): Promise<void> {
  const { db, ownerId, deviceId, waterDistanceCm, soilMoisturePct, now, soilOnly } = args;
  const candidates = soilOnly
    ? evaluateSoilOnlyAlerts({ soilMoisturePct })
    : evaluateAlerts({ waterDistanceCm: waterDistanceCm ?? Number.NaN, soilMoisturePct });
  const collection = db.collection<AlertDocument>(ALERTS_COLLECTION);

  await Promise.all(
    candidates.map((candidate) => {
      const insert: AlertDocument = {
        ownerId,
        deviceId,
        type: candidate.type,
        severity: candidate.severity,
        message: candidate.message,
        resolved: false,
        resolvedAt: null,
        resolvedBy: null,
        createdAt: now,
      };

      return collection.updateOne(
        { deviceId, type: candidate.type, resolved: false },
        { $setOnInsert: insert },
        { upsert: true },
      );
    }),
  );
}
