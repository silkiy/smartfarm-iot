import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashApiKey } from "@/lib/crypto";
import { resetRateLimitStore } from "@/lib/rate-limit";

const findOne = vi.fn();
const updateOne = vi.fn();
const collection = vi.fn(() => ({ findOne, updateOne }));
vi.mock("@/lib/db", () => ({ getDb: vi.fn(async () => ({ collection })) }));

const { GET } = await import("@/app/api/iot/control/route");

const API_KEY = "test-device-key";
const DEVICE = {
  _id: { toString: () => "mongo-id-1" },
  deviceId: "rak-1",
  ownerId: "user-1",
  apiKeyHash: hashApiKey(API_KEY),
  mode: "AUTO" as const,
  desiredPumpState: true,
  lastWaterDistanceCm: 10,
  lastSeenAt: new Date(0),
};

function req(options: { apiKey?: string | null; headers?: Record<string, string> } = {}): Request {
  const headers: Record<string, string> = { ...options.headers };
  if (options.apiKey !== null) headers["x-api-key"] = options.apiKey ?? API_KEY;
  return new Request("http://localhost/api/iot/control", { method: "GET", headers });
}

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimitStore();
  findOne.mockResolvedValue(DEVICE);
  updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
  collection.mockReturnValue({ findOne, updateOne });
});

describe("GET /api/iot/control", () => {
  it("rejects missing x-api-key with 401 before getDb; wrong key 401", async () => {
    const { getDb } = await import("@/lib/db");
    const missing = await GET(req({ apiKey: null }));
    expect(missing.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();

    findOne.mockResolvedValue(null);
    const wrong = await GET(req({ apiKey: "wrong" }));
    expect(wrong.status).toBe(401);
  });

  it("returns mode/desiredPumpState/triggerServoDose; no-store; no secret; updates lastSeenAt; filter ownerId", async () => {
    const res = await GET(req());
    const text = await res.text();
    const json = JSON.parse(text) as { ok: boolean; data: Record<string, unknown> };

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.data.mode).toBe("AUTO");
    expect(json.data.desiredPumpState).toBe(true);
    expect(json.data.triggerServoDose).toBe(false);
    expect(Object.keys(json.data).sort()).toEqual(["desiredPumpState", "mode", "triggerServoDose"].sort());
    expect(text).not.toContain("apiKeyHash");
    expect(text).not.toContain(API_KEY);
    expect(res.headers.get("cache-control")).toContain("no-store");

    const [filter, update] = updateOne.mock.calls[0] as [Record<string, unknown>, { $set: Record<string, unknown> }];
    expect(filter.deviceId).toBe("rak-1");
    expect(filter.ownerId).toBe("user-1");
    expect(filter.lastSeenAt).toEqual(new Date(0));
    expect(update.$set.lastSeenAt).toBeInstanceOf(Date);
    expect(update.$set.apiKeyHash).toBeUndefined();
  });

  it("fail-safe: lastWaterDistanceCm >25 forces desiredPumpState=false even MANUAL; exactly 25 not critical", async () => {
    findOne.mockResolvedValue({ ...DEVICE, mode: "MANUAL", desiredPumpState: true, lastWaterDistanceCm: 25.1 });
    const critical = await GET(req());
    expect(((await critical.json()) as { data: { desiredPumpState: boolean; mode: string } }).data.desiredPumpState).toBe(false);
    expect(((await (await GET(req())).json()) as { data: { mode: string } }).data.mode).toBe("MANUAL");

    findOne.mockResolvedValue({ ...DEVICE, mode: "MANUAL", desiredPumpState: true, lastWaterDistanceCm: 25 });
    updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
    const at25 = await GET(req());
    expect(((await at25.json()) as { data: { desiredPumpState: boolean } }).data.desiredPumpState).toBe(true);
  });

  it("D5: triggerServoDose=true once per desiredServoTriggerAt; atomic claim; no re-trigger every polling", async () => {
    findOne.mockResolvedValue({
      ...DEVICE,
      lastSeenAt: new Date(0),
      desiredServoTriggerAt: new Date(1000),
    });
    updateOne
      .mockResolvedValueOnce({ matchedCount: 1, modifiedCount: 1 })
      .mockResolvedValueOnce({ matchedCount: 1, modifiedCount: 0 });

    const first = await GET(req());
    const second = await GET(req());
    expect(((await first.json()) as { data: { triggerServoDose: boolean } }).data.triggerServoDose).toBe(true);
    expect(((await second.json()) as { data: { triggerServoDose: boolean } }).data.triggerServoDose).toBe(false);

    const calls = updateOne.mock.calls as Array<[Record<string, unknown>, { $set: Record<string, unknown> }]>;
    expect(calls[0]?.[0].desiredServoTriggerAt).toEqual(new Date(1000));
    expect(calls[0]?.[0].lastSeenAt).toEqual(new Date(0));
    expect(calls[1]?.[0].desiredServoTriggerAt).toEqual(new Date(1000));
  });

  it("does not trigger servo if desiredServoTriggerAt already before lastSeenAt", async () => {
    findOne.mockResolvedValue({ ...DEVICE, lastSeenAt: new Date(2000), desiredServoTriggerAt: new Date(1000) });
    const res = await GET(req());
    expect(((await res.json()) as { data: { triggerServoDose: boolean } }).data.triggerServoDose).toBe(false);
    const [filter] = updateOne.mock.calls[0] as [Record<string, unknown>];
    expect(filter.desiredServoTriggerAt).toBeUndefined();
  });

  it("no-store on success/failure; generic 500 no secret; no raw `x-api-key`", async () => {
    updateOne.mockRejectedValueOnce(new Error("db secret-token boom"));
    const res = await GET(req());
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(text).not.toContain("secret-token");
    expect(text).not.toContain(API_KEY);
  });
});
