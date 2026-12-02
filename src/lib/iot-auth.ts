import type { Db } from "mongodb";
import { z } from "zod";
import { unauthorized } from "./app-error";
import { hashApiKey } from "./crypto";
import type { DeviceDocument } from "./devices";

const DEVICES_COLLECTION = "devices";

/** Validate stored device doc; TypeScript is not runtime safety. */
const deviceDocumentSchema = z.object({
  deviceId: z.string().trim().min(1).max(64),
  ownerId: z.string().trim().min(1),
  mode: z.enum(["AUTO", "MANUAL"]).optional(),
  /** `full` default; `soil-only` = no water sensor; **pump OFF**; no `TANK_*`. */
  sensorMode: z.enum(["full", "soil-only"]).optional(),
  desiredPumpState: z.boolean().optional(),
  /** One-shot servo command timestamp (`PANDUAN.md` §5.1), not auth secret. */
  desiredServoTriggerAt: z.union([z.date(), z.string(), z.number(), z.null()]).optional(),
  /** Latest telemetry snapshot for fail-safe + control, not auth secret. */
  lastWaterDistanceCm: z.number().nullable().optional(),
  lastSoilMoisturePct: z.number().optional(),
  lastPumpState: z.enum(["ON", "OFF"]).optional(),
  lastServoState: z.enum(["TERBUKA", "TERTUTUP"]).optional(),
  lastSeenAt: z.union([z.date(), z.string(), z.null()]).optional(),
  name: z.string().optional(),
  macAddress: z.string().optional(),
  createdAt: z.date().optional(),
});

/** Read `x-api-key`; header trimmed; never log/return. */
export function readApiKey(request: Request): string | undefined {
  const apiKey = request.headers.get("x-api-key")?.trim();
  return apiKey ? apiKey : undefined;
}

/**
 * IoT device auth (`PANDUAN.md` §6.1 / `AGENT.md` §12.2).
 *
 * `x-api-key` is CSPRNG plain-text shown once; only SHA-256 `apiKeyHash` is stored.
 * We hash incoming key and use indexed lookup; no raw key logged/returned.
 * Unknown device, wrong key, or malformed stored device -> `AppError` 401.
 * Processing order in route: missing header `401` -> `getDb` -> `auth` `401` -> validation `400` -> process.
 */
export async function authenticateDevice(request: Request, db: Db): Promise<DeviceDocument> {
  const apiKey = readApiKey(request);

  if (!apiKey) {
    throw unauthorized("x-api-key required");
  }

  const apiKeyHash = hashApiKey(apiKey);
  const found = await db.collection<DeviceDocument>(DEVICES_COLLECTION).findOne(
    { apiKeyHash },
    { projection: { apiKeyHash: 0, passwordHash: 0 } },
  );

  // Runtime-validate DB contents; server-set `ownerId` must be non-empty; `deviceId` safe scalar.
  const parsed = deviceDocumentSchema.safeParse(found);
  if (!parsed.success) {
    throw unauthorized("Invalid x-api-key");
  }

  // Only validated fields are returned; no raw DB passthrough, no `as DeviceDocument`, no secrets.
  return { ...parsed.data };
}
