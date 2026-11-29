import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "mongodb";
import {
  MEDIA_DRY_PCT,
  TANK_CRITICAL_CM,
  TANK_LOW_CM,
  evaluateAlerts,
  evaluateAndPersistAlerts,
} from "@/lib/alert-evaluator";

const NOW = new Date("2026-11-29T12:00:00.000Z");

describe("evaluateAlerts (pure)", () => {
  it("documents thresholds without changing fail-safe/servo/safe-zone constants", () => {
    expect(TANK_LOW_CM).toBe(20);
    expect(TANK_CRITICAL_CM).toBe(25);
    expect(MEDIA_DRY_PCT).toBe(30);
  });

  it("creates TANK_CRITICAL severity CRITICAL only when waterDistanceCm > 25", () => {
    expect(evaluateAlerts({ waterDistanceCm: 24.9, soilMoisturePct: 50 }).some((a) => a.type === "TANK_CRITICAL")).toBe(false);
    expect(evaluateAlerts({ waterDistanceCm: 25, soilMoisturePct: 50 })).not.toContainEqual(
      expect.objectContaining({ type: "TANK_CRITICAL" }),
    );

    const at25 = evaluateAlerts({ waterDistanceCm: 25, soilMoisturePct: 50 });
    expect(at25.some((a) => a.type === "TANK_LOW")).toBe(true);
    expect(at25.some((a) => a.type === "TANK_CRITICAL")).toBe(false);

    const over25 = evaluateAlerts({ waterDistanceCm: 25.1, soilMoisturePct: 50 });
    expect(over25).toContainEqual(expect.objectContaining({ type: "TANK_CRITICAL", severity: "CRITICAL" }));
    expect(over25.some((a) => a.type === "TANK_LOW")).toBe(false);
  });

  it("creates TANK_LOW severity WARNING when >20 and <=25, not >25", () => {
    expect(evaluateAlerts({ waterDistanceCm: 20, soilMoisturePct: 50 })).toEqual([]);
    expect(evaluateAlerts({ waterDistanceCm: 20.1, soilMoisturePct: 50 })).toContainEqual(
      expect.objectContaining({ type: "TANK_LOW", severity: "WARNING" }),
    );
    expect(evaluateAlerts({ waterDistanceCm: 25, soilMoisturePct: 50 })).toContainEqual(
      expect.objectContaining({ type: "TANK_LOW", severity: "WARNING" }),
    );
    expect(evaluateAlerts({ waterDistanceCm: 25.1, soilMoisturePct: 50 }).some((a) => a.type === "TANK_LOW")).toBe(false);
  });

  it("creates MEDIA_DRY severity WARNING when soilMoisturePct < 30", () => {
    expect(evaluateAlerts({ waterDistanceCm: 10, soilMoisturePct: 30 })).toEqual([]);
    expect(evaluateAlerts({ waterDistanceCm: 10, soilMoisturePct: 29.9 })).toContainEqual(
      expect.objectContaining({ type: "MEDIA_DRY", severity: "WARNING" }),
    );
    expect(evaluateAlerts({ waterDistanceCm: 10, soilMoisturePct: 31 })).toEqual([]);
  });

  it("does not alert on safe ranges: <5 blind spot/full, 5-15 safe, 15-20 normal", () => {
    expect(evaluateAlerts({ waterDistanceCm: 0, soilMoisturePct: 50 })).toEqual([]);
    expect(evaluateAlerts({ waterDistanceCm: 4.9, soilMoisturePct: 50 })).toEqual([]);
    expect(evaluateAlerts({ waterDistanceCm: 5, soilMoisturePct: 50 })).toEqual([]);
    expect(evaluateAlerts({ waterDistanceCm: 15, soilMoisturePct: 50 })).toEqual([]);
    expect(evaluateAlerts({ waterDistanceCm: 15.1, soilMoisturePct: 50 })).toEqual([]);
    expect(evaluateAlerts({ waterDistanceCm: 20, soilMoisturePct: 50 })).toEqual([]);
  });

  it("can emit TANK_* and MEDIA_DRY together", () => {
    const alerts = evaluateAlerts({ waterDistanceCm: 25.1, soilMoisturePct: 10 });
    expect(alerts.map((a) => a.type).sort()).toEqual(["MEDIA_DRY", "TANK_CRITICAL"].sort());
  });
});

describe("evaluateAndPersistAlerts (atomic dedupe)", () => {
  const updateOne = vi.fn();
  const db = { collection: vi.fn(() => ({ updateOne })) } as unknown as Db;

  beforeEach(() => {
    vi.clearAllMocks();
    updateOne.mockResolvedValue({ upsertedCount: 1, matchedCount: 0, modifiedCount: 0 });
  });

  it("uses updateOne upsert on deviceId+type+resolved:false with $setOnInsert; no read-then-write", async () => {
    await evaluateAndPersistAlerts({
      db,
      ownerId: "user-1",
      deviceId: "rak-1",
      waterDistanceCm: 25.1,
      soilMoisturePct: 10,
      now: NOW,
    });

    expect(updateOne).toHaveBeenCalledTimes(2); // TANK_CRITICAL + MEDIA_DRY

    const calls = updateOne.mock.calls as Array<[Record<string, unknown>, Record<string, unknown>, Record<string, unknown>]>;
    for (const [filter, update, options] of calls) {
      expect(filter).toMatchObject({ resolved: false });
      expect(filter.deviceId).toBe("rak-1");
      expect(typeof filter.type).toBe("string");
      expect(options).toEqual({ upsert: true });
      expect(update.$setOnInsert).toBeDefined();
      expect(update.$set).toBeUndefined();
      const insert = update.$setOnInsert as Record<string, unknown>;
      expect(insert.ownerId).toBe("user-1");
      expect(insert.deviceId).toBe("rak-1");
      expect(insert.resolved).toBe(false);
      expect(insert.createdAt).toEqual(NOW);
      expect(insert.resolvedAt).toBeNull();
      expect(insert.resolvedBy).toBeNull();
    }

    expect(calls.some(([f]) => f.type === "TANK_CRITICAL")).toBe(true);
    expect(calls.some(([f]) => f.type === "MEDIA_DRY")).toBe(true);
  });

  it("does not read before write; repeated conditions rely on DB atomic upsert, not app dedupe", async () => {
    await evaluateAndPersistAlerts({
      db,
      ownerId: "user-1",
      deviceId: "rak-1",
      waterDistanceCm: 30,
      soilMoisturePct: 50,
      now: NOW,
    });
    await evaluateAndPersistAlerts({
      db,
      ownerId: "user-1",
      deviceId: "rak-1",
      waterDistanceCm: 30,
      soilMoisturePct: 50,
      now: NOW,
    });

    expect((db.collection as unknown as { mock: { calls: unknown[] } }).mock.calls.length).toBeGreaterThan(0);
    expect(updateOne).toHaveBeenCalledTimes(2); // one atomic upsert per critical telemetry; no findOne
    // filter targets active unresolved alerts; once resolved:true, upsert can create a new active alert.
    expect(updateOne.mock.calls[0]?.[0]).toMatchObject({ type: "TANK_CRITICAL", resolved: false });
  });
});
