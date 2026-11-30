import { z } from "zod";
import { deviceModeSchema } from "@/lib/validations/iot";

/**
 * Web control input (`PANDUAN.md` Task 16; session-auth web path, NOT `/api/iot/*`).
 * Unknown keys (`ownerId`, `apiKey`, `resolved`, ...) are stripped; server sets `ownerId`.
 * At least one control field must be present.
 */
export const controlSchema = z
  .object({
    mode: deviceModeSchema.optional(),
    desiredPumpState: z.boolean().optional(),
    triggerServoDose: z.boolean().optional(),
  })
  .refine(
    (value) =>
      value.mode !== undefined ||
      value.desiredPumpState !== undefined ||
      value.triggerServoDose !== undefined,
    { error: "Minimal satu field kontrol diperlukan." },
  );

export type ControlInput = z.infer<typeof controlSchema>;
