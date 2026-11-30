import { z } from "zod";

/** Supported history windows; `PANDUAN.md` Task 17 (`1h`, `24h`, `7d`). */
export const HISTORY_RANGES = ["1h", "24h", "7d"] as const;
export type HistoryRange = (typeof HISTORY_RANGES)[number];

export const historyRangeSchema = z.enum(HISTORY_RANGES).default("24h");

/** Window length in milliseconds per range. */
export const RANGE_WINDOW_MS: Record<HistoryRange, number> = {
  "1h": 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
};

/** Max points returned per series after downsampling; keeps payloads + charts light. */
export const MAX_HISTORY_POINTS = 240;

/**
 * Uniform-stride downsampling preserving order, first and last elements.
 * `maxPoints < 1` returns `[]`. Input is not mutated. `maxPoints >= length` returns a copy.
 */
export function downsample<T>(items: readonly T[], maxPoints: number): T[] {
  if (!Number.isFinite(maxPoints) || maxPoints < 1) return [];
  const length = items.length;
  if (length === 0) return [];
  if (length <= maxPoints) return items.slice();

  const lastIndex = length - 1;
  const targetLast = maxPoints - 1;
  const result: T[] = [];
  const seen = new Set<number>();

  for (let i = 0; i < maxPoints; i += 1) {
    // Map output index -> input index; round to spread evenly across [0, lastIndex].
    const inputIndex = Math.round((i * lastIndex) / targetLast);
    if (!seen.has(inputIndex)) {
      seen.add(inputIndex);
      result.push(items[inputIndex] as T);
    }
  }

  return result;
}
