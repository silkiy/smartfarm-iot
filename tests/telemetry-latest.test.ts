import { beforeEach, describe, expect, it, vi } from "vitest";

const findOneDevice = vi.fn();
const findOneTelemetry = vi.fn();
const collection = vi.fn((name: string) =>
  name === "telemetry" ? { findOne: findOneTelemetry } : { findOne: findOneDevice },
);

const auth = vi.fn();

vi.mock("@/lib/db", () => ({ getDb: vi.fn(async () => ({ collection })) }));
vi.mock("@/auth", () => ({ auth }));

const { GET } = await import("@/app/api/devices/[deviceId]/telemetry/latest/route");

function params(deviceId: string) {
  return { params: Promise.resolve({ deviceId }) };
}

const DEVICE = { deviceId: "d1", ownerId: "user-1", apiKeyHash: "SECRET" };

const TELEMETRY = {
  deviceId: "d1",
  ownerId: "user-1",
  waterDistanceCm: 10,
  waterLevelPct: 50,
  soilMoisturePct: 68,
  pumpState: "ON" as const,
  servoState: "TERTUTUP" as const,
  mode: "AUTO" as const,
  recordedAt: new Date("2026-11-30T01:02:03.000Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "user-1", name: "Siti", email: "s@example.com", role: "USER" } });
  findOneDevice.mockResolvedValue(DEVICE);
  findOneTelemetry.mockResolvedValue(TELEMETRY);
});

describe("GET /api/devices/[deviceId]/telemetry/latest", () => {
  it("returns newest telemetry as safe view; owner-scoped; no-store; no secrets", async () => {
    const res = await GET(new Request("http://x"), params("d1"));
    const text = await res.text();
    const json = JSON.parse(text) as { ok: boolean; data: Record<string, unknown> };

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.data).toMatchObject({
      deviceId: "d1",
      recordedAt: "2026-11-30T01:02:03.000Z",
      waterDistanceCm: 10,
      waterLevelPct: 50,
      soilMoisturePct: 68,
      pumpState: "ON",
      servoState: "TERTUTUP",
      mode: "AUTO",
    });
    expect(text).not.toContain("SECRET");
    expect(text).not.toContain("ownerId");
    expect(res.headers.get("cache-control")).toContain("no-store");

    // newest first + owner scope + nothing internal selected
    const [filter, options] = findOneTelemetry.mock.calls[0] as [
      Record<string, unknown>,
      { sort: Record<string, number>; projection: Record<string, number> },
    ];
    expect(filter).toEqual({ deviceId: "d1", ownerId: "user-1" });
    expect(options.sort).toEqual({ recordedAt: -1 });
    expect(options.projection.ownerId).toBe(1);
    expect(options.projection._id).toBe(0);
  });

  it("no telemetry yet -> 404", async () => {
    findOneTelemetry.mockResolvedValue(null);
    const res = await GET(new Request("http://x"), params("d1"));
    expect(res.status).toBe(404);
  });

  it("rejects cross-user with 403 and does not query telemetry", async () => {
    findOneDevice.mockResolvedValue({ deviceId: "d1", ownerId: "someone-else" });
    const res = await GET(new Request("http://x"), params("d1"));
    expect(res.status).toBe(403);
    expect(findOneTelemetry).not.toHaveBeenCalled();
  });

  it("unknown device -> 404", async () => {
    findOneDevice.mockResolvedValue(null);
    const res = await GET(new Request("http://x"), params("d1"));
    expect(res.status).toBe(404);
  });

  it("invalid deviceId param -> 400", async () => {
    const res = await GET(new Request("http://x"), params("bad id!"));
    expect(res.status).toBe(400);
    expect(findOneDevice).not.toHaveBeenCalled();
  });

  it("unauthenticated -> 401", async () => {
    auth.mockResolvedValue(null);
    const res = await GET(new Request("http://x"), params("d1"));
    expect(res.status).toBe(401);
  });
});
