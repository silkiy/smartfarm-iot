import { describe, expect, it } from "vitest";
import {
  SAFE_WATER_MAX_CM,
  SAFE_WATER_MIN_CM,
  TANK_CRITICAL_CM,
  TANK_EMPTY_CM,
  TANK_FULL_CM,
  TANK_LOW_CM,
  calculateWaterLevelPct,
} from "@/lib/water-level";

describe("water level capacity (D3: global TANK_FULL_CM=5, TANK_EMPTY_CM=15; safe 5–15 cm)", () => {
  it("documents constants without changing fail-safe/alert thresholds", () => {
    expect(SAFE_WATER_MIN_CM).toBe(5);
    expect(SAFE_WATER_MAX_CM).toBe(15);
    expect(TANK_FULL_CM).toBe(5);
    expect(TANK_EMPTY_CM).toBe(15);
    expect(TANK_LOW_CM).toBe(20);
    expect(TANK_CRITICAL_CM).toBe(25);
  });

  it("calculates clamped capacity percentage", () => {
    expect(calculateWaterLevelPct(5)).toBe(100);
    expect(calculateWaterLevelPct(0)).toBe(100);
    expect(calculateWaterLevelPct(4.9)).toBe(100);
    expect(calculateWaterLevelPct(10)).toBe(50);
    expect(calculateWaterLevelPct(12.5)).toBe(25);
    expect(calculateWaterLevelPct(7.5)).toBe(75);
    expect(calculateWaterLevelPct(15)).toBe(0);
    expect(calculateWaterLevelPct(25)).toBe(0);
  });

  it("clamps invalid/non-finite input to 0 without throwing", () => {
    expect(calculateWaterLevelPct(Number.NaN)).toBe(0);
    expect(calculateWaterLevelPct(Number.POSITIVE_INFINITY)).toBe(0);
    expect(calculateWaterLevelPct(Number.NEGATIVE_INFINITY)).toBe(0);
  });
});
