/**
 * Water tank capacity constants and pure `%` calculation.
 *
 * D3 answered 2026-11-29 (user approval, recorded in tasks/plan.md):
 * global `TANK_FULL_CM=5`, global `TANK_EMPTY_CM=15`, safe zone `5–15 cm`.
 * HC-SR04 distance increases as water level drops; `waterLevelPct` is clamped 0–100.
 */
export const SAFE_WATER_MIN_CM = 5;
export const SAFE_WATER_MAX_CM = 15;
export const TANK_FULL_CM = 5;
export const TANK_EMPTY_CM = 15;

/** Critical/fail-safe thresholds remain unchanged; not alert logic (Task 10/11). */
export const TANK_LOW_CM = 20;
export const TANK_CRITICAL_CM = 25;

/** Server-computed capacity percentage; invalid input is rejected at the boundary. */
export function calculateWaterLevelPct(waterDistanceCm: number): number {
  if (!Number.isFinite(waterDistanceCm)) return 0;

  const span = TANK_EMPTY_CM - TANK_FULL_CM;
  if (span <= 0) return 0;

  const pct = ((TANK_EMPTY_CM - waterDistanceCm) / span) * 100;
  if (pct <= 0) return 0;
  if (pct >= 100) return 100;
  return pct;
}
