import { z } from "zod";
import type { ObjectId } from "mongodb";
import type { AlertDocument, AlertSeverity, AlertType } from "@/lib/alert-evaluator";

export const ALERTS_COLLECTION = "alerts";

/** Alert types shown in the UI; `DEVICE_OFFLINE` is produced by the offline detector. */
export type AlertKind = AlertType | "DEVICE_OFFLINE";
export type AlertSeverityLevel = AlertSeverity;

/** Stored alert + `_id`. */
export type StoredAlert = AlertDocument & { _id?: ObjectId };

/** Safe alert view for API responses. */
export type AlertView = {
  id: string;
  type: AlertKind;
  severity: AlertSeverityLevel;
  message: string;
  recommendation: string;
  deviceId: string;
  timestamp: string;
  resolved: boolean;
  resolvedAt: string | null;
  resolvedBy: string | null;
};

/** Human recommendation per alert type; recommendation is derived, not stored in MongoDB. */
export function recommendationFor(type: AlertKind): string {
  switch (type) {
    case "TANK_CRITICAL":
      return "Isi ulang tandon air dan nutrisi, lalu periksa pompa.";
    case "TANK_LOW":
      return "Periksa pasokan air dan nutrisi.";
    case "MEDIA_DRY":
      return "Periksa sirkulasi air pada saluran NFT.";
    case "DEVICE_OFFLINE":
      return "Periksa catu daya dan koneksi WiFi ESP32.";
    default:
      return "Periksa kondisi perangkat.";
  }
}

function isoOrNull(value: Date | string | null | undefined): string | null {
  if (value == null || value === "") return null;
  const time = value instanceof Date ? value.getTime() : Date.parse(String(value));
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

/** Map a stored alert to a safe view; no internal fields. */
export function toAlertView(alert: StoredAlert): AlertView {
  const timestamp = isoOrNull(alert.createdAt) ?? new Date(0).toISOString();
  return {
    id: alert._id?.toString() ?? "",
    type: alert.type,
    severity: alert.severity,
    message: alert.message,
    recommendation: recommendationFor(alert.type),
    deviceId: alert.deviceId,
    timestamp,
    resolved: alert.resolved === true,
    resolvedAt: isoOrNull(alert.resolvedAt),
    resolvedBy: alert.resolvedBy ?? null,
  };
}

/** Query filters for `GET /api/alerts`. Unknown keys rejected; only validated scalars reach Mongo. */
export const alertQuerySchema = z.object({
  resolved: z.enum(["true", "false"]).optional(),
  type: z.enum(["TANK_LOW", "TANK_CRITICAL", "MEDIA_DRY", "DEVICE_OFFLINE"]).optional(),
  severity: z.enum(["INFO", "WARNING", "CRITICAL"]).optional(),
});

export const DEFAULT_ALERTS_LIMIT = 100;
export const MAX_ALERTS_LIMIT = 200;
