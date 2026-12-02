import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashApiKey } from "@/lib/crypto";
import { resetRateLimitStore } from "@/lib/rate-limit";
import { telemetrySchema } from "@/lib/validations/iot";
import { evaluateAndPersistAlerts, evaluateSoilOnlyAlerts } from "@/lib/alert-evaluator";
import { toTelemetryView } from "@/lib/telemetry";
import { toDeviceListItem } from "@/lib/devices";

// ---- schema ----
describe("telemetrySchema soil-only", () => {
  it("soil-only: `{soilOnly:true, soilMoisturePct}` valid; no waterDistanceCm required; strips water/pump/servo injection", () => {
    const r = telemetrySchema.safeParse({ soilOnly: true, soilMoisturePct: 42 });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).toEqual({ soilOnly: true, soilMoisturePct: 42 });
      expect((r.data as Record<string, unknown>).waterDistanceCm).toBeUndefined();
    }
    // a soil-only device cannot smuggle water data
    const smuggle = telemetrySchema.safeParse({ soilOnly: true, soilMoisturePct: 42, waterDistanceCm: 999, pumpState: "ON" });
    expect(smuggle.success).toBe(true);
    if (smuggle.success) expect((smuggle.data as Record<string, unknown>).waterDistanceCm).toBeUndefined();
  });

  it("soil-only still validates soilMoisturePct 0..100 + finite", () => {
    expect(telemetrySchema.safeParse({ soilOnly: true, soilMoisturePct: 101 }).success).toBe(false);
    expect(telemetrySchema.safeParse({ soilOnly: true, soilMoisturePct: -1 }).success).toBe(false);
    expect(telemetrySchema.safeParse({ soilOnly: true }).success).toBe(false);
  });

  it("full unchanged (waterDistanceCm required)", () => {
    expect(telemetrySchema.safeParse({ waterDistanceCm: 10, soilMoisturePct: 50, pumpState: "OFF", servoState: "TERTUTUP", mode: "AUTO" }).success).toBe(true);
    expect(telemetrySchema.safeParse({ soilMoisturePct: 50, pumpState: "OFF", servoState: "TERTUTUP", mode: "AUTO" }).success).toBe(false);
  });
});

// ---- alerts ----
describe("soil-only alerts", () => {
  it("MEDIA_DRY only; no TANK_*", () => {
    expect(evaluateSoilOnlyAlerts({ soilMoisturePct: 20 })).toEqual([expect.objectContaining({ type: "MEDIA_DRY" })]);
    expect(evaluateSoilOnlyAlerts({ soilMoisturePct: 30 })).toEqual([]);
  });

  it("evaluateAndPersistAlerts soilOnly: no TANK_* even if waterDistanceCm huge", async () => {
    const updateOne = vi.fn().mockResolvedValue({ upsertedCount: 1 });
    const db = { collection: () => ({ updateOne }) } as never;
    await evaluateAndPersistAlerts({ db, ownerId: "u", deviceId: "d", soilMoisturePct: 10, waterDistanceCm: 999, now: new Date(), soilOnly: true });
    const types = updateOne.mock.calls.map((c) => (c[1] as { $setOnInsert: { type: string } }).$setOnInsert.type);
    expect(types).toContain("MEDIA_DRY");
    expect(types).not.toContain("TANK_CRITICAL");
    expect(types).not.toContain("TANK_LOW");
  });
});

// ---- safe views ----
describe("soil-only safe views", () => {
  it("toTelemetryView null water; soilOnly; no secret", () => {
    const v = toTelemetryView({ deviceId: "d", ownerId: "u", waterDistanceCm: null, waterLevelPct: null, soilMoisturePct: 50, pumpState: "OFF", servoState: "TERTUTUP", mode: "AUTO", recordedAt: new Date(0), soilOnly: true });
    expect(v.waterDistanceCm).toBeNull();
    expect(v.waterLevelPct).toBeNull();
    expect(v.soilOnly).toBe(true);
    expect(JSON.stringify(v)).not.toContain("ownerId");
  });

  it("toDeviceListItem sensorMode default full", () => {
    expect(toDeviceListItem({ deviceId: "d", ownerId: "u" }).sensorMode).toBe("full");
    expect(toDeviceListItem({ deviceId: "d", ownerId: "u", sensorMode: "soil-only" }).sensorMode).toBe("soil-only");
  });
});

// ---- /api/iot/control soil-only locks pump + servo ----
const findOne = vi.fn();
const updateOne = vi.fn();
const collection = vi.fn(() => ({ findOne, updateOne }));
vi.mock("@/lib/db", () => ({ getDb: vi.fn(async () => ({ collection })) }));

const { GET } = await import("@/app/api/iot/control/route");

const API_KEY = "k";
const SOIL_DEVICE = { _id: { toString: () => "m" }, deviceId: "d", ownerId: "u", apiKeyHash: hashApiKey(API_KEY), sensorMode: "soil-only" as const, mode: "MANUAL" as const, desiredPumpState: true, lastSeenAt: new Date(0) };

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimitStore();
  findOne.mockResolvedValue(SOIL_DEVICE);
  updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
  collection.mockReturnValue({ findOne, updateOne });
});

describe("GET /api/iot/control soil-only", () => {
  it("desiredPumpState=false + triggerServoDose=false even if desiredPumpState stored true + MANUAL", async () => {
    const res = await GET(new Request("http://x", { headers: { "x-api-key": API_KEY } }));
    const json = (await res.json()) as { data: { desiredPumpState: boolean; triggerServoDose: boolean; mode: string } };
    expect(res.status).toBe(200);
    expect(json.data.desiredPumpState).toBe(false);
    expect(json.data.triggerServoDose).toBe(false);
    expect(json.data.mode).toBe("MANUAL");
  });
});
