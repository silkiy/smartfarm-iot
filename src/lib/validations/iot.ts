import { z } from "zod";

/** ESP32 pump actual state. UI displays `ON`/`OFF`. */
export const pumpStateSchema = z.enum(["ON", "OFF"]);

/** ESP32 servo actual state. UI displays `TERBUKA`/`TERTUTUP`. */
export const servoStateSchema = z.enum(["TERBUKA", "TERTUTUP"]);

/** Operating mode; server never trusts a separate mode source for safety. */
export const deviceModeSchema = z.enum(["AUTO", "MANUAL"]);

/** `full` (water + soil + actuators) or `soil-only`. `sensorMode` is a DEVICE property, not trusted blindly for safety. */
export const sensorModeSchema = z.enum(["full", "soil-only"]);

const soilMoistureSchema = z
  .number({ error: "soilMoisturePct harus angka" })
  .min(0, { error: "soilMoisturePct minimal 0" })
  .max(100, { error: "soilMoisturePct maksimal 100" })
  .refine(Number.isFinite, { error: "soilMoisturePct harus hingga" });

const waterDistanceSchema = z
  .number({ error: "waterDistanceCm harus angka" })
  .nonnegative({ error: "waterDistanceCm tidak boleh negatif" })
  .refine(Number.isFinite, { error: "waterDistanceCm harus hingga" });

/**
 * FULL telemetry from ESP32 (`waterDistanceCm` + soil + actual pump/servo + `mode`).
 * Unknown keys stripped; `ownerId`/`recordedAt`/`waterLevelPct`/`deviceId`/`apiKeyHash` never trusted;
 * server re-derives `ownerId`, `recordedAt`, `waterLevelPct`. `soilOnly` not accepted here.
 */
export const fullTelemetrySchema = z.object({
  waterDistanceCm: waterDistanceSchema,
  soilMoisturePct: soilMoistureSchema,
  pumpState: pumpStateSchema,
  servoState: servoStateSchema,
  mode: deviceModeSchema,
});

/**
 * SOIL-ONLY telemetry. `soilOnly: true`; only `soilMoisturePct` required; `mode` optional.
 * NO `waterDistanceCm`, NO `waterLevelPct`, NO `TANK_*`, NO water fail-safe, NO `TANK_LOW/TANK_CRITICAL`.
 * `MEDIA_DRY<30` still applies. `pumpState`/`servoState` not trusted; pump forced OFF; servo ignored.
 * Server still derives `ownerId`, `recordedAt`. (`soilOnly` does not grant anything; `sensorMode` is server-set.)
 */
export const soilOnlyTelemetrySchema = z.object({
  soilOnly: z.literal(true),
  soilMoisturePct: soilMoistureSchema,
  mode: deviceModeSchema.optional(),
  // any `waterDistanceCm` sent by a soil-only device is STRIPPED, never used for `TANK_*`/fail-safe.
});

/** `full` OR `soil-only`. */
export const telemetrySchema = z.union([fullTelemetrySchema, soilOnlyTelemetrySchema]);

export type TelemetryInput = z.infer<typeof telemetrySchema>;
