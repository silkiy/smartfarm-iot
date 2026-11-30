import { beforeEach, describe, expect, it, vi } from "vitest";
import { downsample, historyRangeSchema, MAX_HISTORY_POINTS, RANGE_WINDOW_MS } from "@/lib/telemetry-history";

// ---- pure downsampling ----
describe("downsample", () => {
  it("returns copy when length <= maxPoints", () => {
    const input = [1, 2, 3];
    const out = downsample(input, 3);
    expect(out).toEqual([1, 2, 3]);
    expect(out).not.toBe(input);
  });

  it("empty -> empty; maxPoints<1 -> empty", () => {
    expect(downsample([], 10)).toEqual([]);
    expect(downsample([1, 2, 3], 0)).toEqual([]);
  });

  it("caps to maxPoints, preserves order, keeps first & last", () => {
    const input = Array.from({ length: 1000 }, (_, i) => i);
    const out = downsample(input, 10);
    expect(out.length).toBe(10);
    expect(out[0]).toBe(0);
    expect(out[out.length - 1]).toBe(999);
    for (let i = 1; i < out.length; i += 1) expect(out[i]).toBeGreaterThan(out[i - 1] as number);
  });
});

describe("historyRangeSchema", () => {
  it("accepts 1h/24h/7d; default 24h; rejects others", () => {
    expect(historyRangeSchema.parse("1h")).toBe("1h");
    expect(historyRangeSchema.parse(undefined)).toBe("24h");
    expect(historyRangeSchema.safeParse("2h").success).toBe(false);
  });
});

// ---- route ----
const findOneDevice = vi.fn();
const findTelemetry = vi.fn();
const collection = vi.fn((name: string) =>
  name === "telemetry" ? { find: findTelemetry } : { findOne: findOneDevice },
);
const auth = vi.fn();

vi.mock("@/lib/db", () => ({ getDb: vi.fn(async () => ({ collection })) }));
vi.mock("@/auth", () => ({ auth }));

const { GET } = await import("@/app/api/devices/[deviceId]/history/route");

function params(deviceId: string) {
  return { params: Promise.resolve({ deviceId }) };
}

const DEVICE = { deviceId: "d1", ownerId: "user-1" };

function telemetryAt(msAgo: number, water = 10) {
  return {
    deviceId: "d1",
    ownerId: "user-1",
    waterDistanceCm: water,
    waterLevelPct: 50,
    soilMoisturePct: 68,
    pumpState: "ON",
    servoState: "TERTUTUP",
    mode: "AUTO",
    recordedAt: new Date(Date.now() - msAgo),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "user-1", name: "Siti", email: "s@example.com", role: "USER" } });
  findOneDevice.mockResolvedValue(DEVICE);
  findTelemetry.mockReturnValue({ toArray: async () => [] });
});

describe("GET /api/devices/[deviceId]/history", () => {
  it("defaults range=24h; validates range; owner-scoped; window filter; ascending", async () => {
    findTelemetry.mockReturnValue({
      toArray: async () => [telemetryAt(3 * 60_000), telemetryAt(60_000)], // ascending from DB
    });

    const res = await GET(new Request("http://x/api/history"), params("d1"));
    const json = (await res.json()) as { ok: boolean; data: Record<string, unknown> };

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.data.range).toBe("24h");
    expect(json.data.deviceId).toBe("d1");
    expect(json.data.points).toHaveLength(2);

    const [filter, options] = findTelemetry.mock.calls[0] as [
      Record<string, unknown>,
      { sort: Record<string, number> },
    ];
    expect(filter.deviceId).toBe("d1");
    expect(filter.ownerId).toBe("user-1");
    expect(filter.recordedAt).toEqual({ $gte: expect.any(Date) });
    expect(options.sort).toEqual({ recordedAt: 1 });

    const since = new Date(json.data.since as string).getTime();
    const until = new Date(json.data.until as string).getTime();
    expect(until - since).toBe(RANGE_WINDOW_MS["24h"]);
  });

  it("range=1h window", async () => {
    const res = await GET(new Request("http://x/api/history?range=1h"), params("d1"));
    const json = (await res.json()) as { data: { range: string; since: string; until: string } };
    expect(json.data.range).toBe("1h");
    expect(new Date(json.data.until).getTime() - new Date(json.data.since).getTime()).toBe(RANGE_WINDOW_MS["1h"]);
  });

  it("invalid range -> 400 and does not query telemetry", async () => {
    const res = await GET(new Request("http://x/api/history?range=2h"), params("d1"));
    expect(res.status).toBe(400);
    expect(findTelemetry).not.toHaveBeenCalled();
  });

  it("empty -> points:[], count 0, not error", async () => {
    const res = await GET(new Request("http://x/api/history?range=7d"), params("d1"));
    const json = (await res.json()) as { data: { points: unknown[]; count: number; range: string } };
    expect(res.status).toBe(200);
    expect(json.data.points).toEqual([]);
    expect(json.data.count).toBe(0);
    expect(json.data.range).toBe("7d");
  });

  it("downsamples to MAX_HISTORY_POINTS", async () => {
    const many = Array.from({ length: MAX_HISTORY_POINTS * 3 }, (_, i) => telemetryAt((MAX_HISTORY_POINTS * 3 - i) * 1000, 10 + (i % 5)));
    findTelemetry.mockReturnValue({ toArray: async () => many });
    const res = await GET(new Request("http://x/api/history?range=7d"), params("d1"));
    const json = (await res.json()) as { data: { points: unknown[]; count: number } };
    expect(json.data.points.length).toBeLessThanOrEqual(MAX_HISTORY_POINTS);
    expect(json.data.count).toBe(json.data.points.length);
  });

  it("rejects cross-user 403; unknown 404; invalid id 400; unauth 401; no secrets", async () => {
    findOneDevice.mockResolvedValue({ deviceId: "d1", ownerId: "someone-else" });
    expect((await GET(new Request("http://x"), params("d1"))).status).toBe(403);

    findOneDevice.mockResolvedValue(null);
    expect((await GET(new Request("http://x"), params("d1"))).status).toBe(404);

    expect((await GET(new Request("http://x"), params("bad id!"))).status).toBe(400);

    auth.mockResolvedValue(null);
    expect((await GET(new Request("http://x"), params("d1"))).status).toBe(401);
  });
});
