import { beforeEach, describe, expect, it, vi } from "vitest";

const findOne = vi.fn();
const deleteOne = vi.fn();
const updateOne = vi.fn();
const collection = vi.fn(() => ({ findOne, deleteOne, updateOne }));

const auth = vi.fn();

vi.mock("@/lib/db", () => ({ getDb: vi.fn(async () => ({ collection })) }));
vi.mock("@/auth", () => ({ auth }));

const { GET, DELETE } = await import("@/app/api/devices/[deviceId]/route");

function params(deviceId: string) {
  return { params: Promise.resolve({ deviceId }) };
}

const ownedDevice = {
  _id: { toString: () => "mongo-1" },
  deviceId: "d1",
  ownerId: "user-1",
  name: "Rak A — Kangkung",
  macAddress: "AA:BB:CC:DD:EE:FF",
  apiKeyHash: "SECRET-HASH",
  mode: "MANUAL" as const,
  desiredPumpState: true,
  createdAt: new Date("2026-11-01T00:00:00.000Z"),
  lastSeenAt: new Date(),
  lastWaterDistanceCm: 10,
  lastSoilMoisturePct: 55,
  lastPumpState: "ON" as const,
  lastServoState: "TERTUTUP" as const,
};

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "user-1", name: "Siti", email: "s@example.com", role: "USER" } });
  findOne.mockResolvedValue(ownedDevice);
  deleteOne.mockResolvedValue({ deletedCount: 1 });
  updateOne.mockResolvedValue({ matchedCount: 1 });
  collection.mockReturnValue({ findOne, deleteOne, updateOne });
});

describe("GET /api/devices/[deviceId]", () => {
  it("returns safe device detail with snapshot; never exposes apiKeyHash", async () => {
    const res = await GET(new Request("http://x"), params("d1"));
    const text = await res.text();
    const json = JSON.parse(text) as { ok: boolean; data: Record<string, unknown> };

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.data.deviceId).toBe("d1");
    expect(json.data.name).toBe("Rak A — Kangkung");
    expect(json.data.mode).toBe("MANUAL");
    expect(json.data.desiredPumpState).toBe(true);
    expect(json.data.status).toBe("ONLINE");
    expect(json.data.lastSeenAt).toEqual(expect.any(String));

    const snapshot = json.data.snapshot as Record<string, unknown>;
    expect(snapshot.waterDistanceCm).toBe(10);
    expect(snapshot.waterLevelPct).toBe(50); // clamp((15-10)/(15-5)*100)=50
    expect(snapshot.soilMoisturePct).toBe(55);
    expect(snapshot.pumpState).toBe("ON");
    expect(snapshot.servoState).toBe("TERTUTUP");

    expect(text).not.toContain("apiKeyHash");
    expect(text).not.toContain("SECRET-HASH");
    expect(findOne).toHaveBeenCalledWith({ deviceId: "d1" });
  });

  it("returns nulls in snapshot when no telemetry has arrived", async () => {
    findOne.mockResolvedValue({ ...ownedDevice, lastWaterDistanceCm: undefined, lastSoilMoisturePct: undefined, lastPumpState: undefined, lastServoState: undefined, lastSeenAt: null });
    const res = await GET(new Request("http://x"), params("d1"));
    const json = (await res.json()) as { data: { status: string; snapshot: Record<string, unknown> } };
    expect(json.data.status).toBe("OFFLINE");
    expect(json.data.snapshot).toEqual({
      waterDistanceCm: null,
      waterLevelPct: null,
      soilMoisturePct: null,
      pumpState: null,
      servoState: null,
    });
  });

  it("rejects cross-user with 403", async () => {
    findOne.mockResolvedValue({ ...ownedDevice, ownerId: "someone-else" });
    const res = await GET(new Request("http://x"), params("d1"));
    expect(res.status).toBe(403);
  });

  it("unknown device -> 404", async () => {
    findOne.mockResolvedValue(null);
    const res = await GET(new Request("http://x"), params("d1"));
    expect(res.status).toBe(404);
  });

  it("invalid deviceId param -> 400", async () => {
    const res = await GET(new Request("http://x"), params("bad id!"));
    expect(res.status).toBe(400);
    expect(findOne).not.toHaveBeenCalled();
  });

  it("unauthenticated -> 401", async () => {
    auth.mockResolvedValue(null);
    const res = await GET(new Request("http://x"), params("d1"));
    expect(res.status).toBe(401);
  });
});

describe("DELETE /api/devices/[deviceId] still works", () => {
  it("deletes own device -> 204", async () => {
    const res = await DELETE(new Request("http://x"), params("d1"));
    expect(res.status).toBe(204);
    expect(deleteOne).toHaveBeenCalledWith({ deviceId: "d1" });
  });
});
