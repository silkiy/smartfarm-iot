import { z } from "zod";

/** ESP32 pump actual state. UI displays `ON`/`OFF`. */
export const pumpStateSchema = z.enum(["ON", "OFF"]);

/** ESP32 servo actual state. UI displays `TERBUKA`/`TERTUTUP`. */
export const servoStateSchema = z.enum(["TERBUKA", "TERTUTUP"]);

/** Operating mode; server never trusts a separate mode source for safety. */
export const deviceModeSchema = z.enum(["AUTO", "MANUAL"]);

/**
 * IoT telemetry payload from ESP32 (`PANDUAN.md` §6.2 / `AGENT.md` §13.1).
 * Unknown keys are stripped. `ownerId`, `recordedAt`, `waterLevelPct`, `deviceId`,
 * `apiKeyHash`, `mode` injection is never trusted; `mode` here is reported current mode.
 * Server always re-derives `ownerId`, `recordedAt`, `waterLevelPct`.
 */
export const telemetrySchema = z.object({
  waterDistanceCm: z
    .number({ error: "waterDistanceCm harus angka" })
    .nonnegative({ error: "waterDistanceCm tidak boleh negatif" })
    .refine(Number.isFinite, { error: "waterDistanceCm harus hingga" }),
  soilMoisturePct: z
    .number({ error: "soilMoisturePct harus angka" })
    .min(0, { error: "soilMoisturePct minimal 0" })
    .max(100, { error: "soilMoisturePct maksimal 100" })
    .refine(Number.isFinite, { error: "soilMoisturePct harus hingga" }),
  pumpState: pumpStateSchema,
  servoState: servoStateSchema,
  mode: deviceModeSchema,
});

export type TelemetryInput = z.infer<typeof telemetrySchema>;
