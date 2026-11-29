import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashApiKey } from "@/lib/crypto";
import { resetRateLimitStore } from "@/lib/rate-limit";

const findOne = vi.fn();
const insertOne = vi.fn();
const updateOne = vi.fn();

const devicesCollection = { findOne, updateOne };
const telemetryCollection = { insertOne };
const alertsCollection = { updateOne };
const collection = vi.fn((name: string) => {
  if (name === "devices") return devicesCollection;
  if (name === "telemetry") return telemetryCollection;
  if (name === "alerts") return alertsCollection;
  return {};
});

vi.mock("@/lib/db", () => ({ getDb: vi.fn(async () => ({ collection })) }));

const { POST } = await import("@/app/api/iot/telemetry/route");

const API_KEY = "test-device-api-key-not-secret";
const DEVICE = {
  _id: { toString: () => "mongo-id-1" },
  deviceId: "rak-1",
  ownerId: "user-1",
  apiKeyHash: hashApiKey(API_KEY),
  mode: "AUTO" as const,
  desiredPumpState: false,
};

const validPayload = {
  waterDistanceCm: 10,
  soilMoisturePct: 42,
  pumpState: "ON",
  servoState: "TERTUTUP",
  mode: "AUTO",
};

function req(
  body: unknown,
  options: { apiKey?: string | null; headers?: Record<string, string>; rawBody?: string } = {},
): Request {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...options.headers,
  };
  if (options.apiKey !== null) headers["x-api-key"] = options.apiKey ?? API_KEY;

  return new Request("http://localhost/api/iot/telemetry", {
    method: "POST",
    headers,
    body: options.rawBody ?? (typeof body === "string" ? body : JSON.stringify(body)),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimitStore();
  findOne.mockResolvedValue(DEVICE);
  insertOne.mockResolvedValue({ insertedId: { toString: () => "telemetry-1" } });
  updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
  collection.mockImplementation((name: string) => {
    if (name === "devices") return devicesCollection;
    if (name === "telemetry") return telemetryCollection;
    if (name === "alerts") return alertsCollection;
    return {};
  });
});

describe("POST /api/iot/telemetry", () => {
  it("rejects missing or wrong x-api-key with 401 before validation/processing", async () => {
    const missing = await POST(req(validPayload, { apiKey: null }));
    expect(missing.status).toBe(401);

    findOne.mockResolvedValue(null);
    const wrong = await POST(req(validPayload, { apiKey: "wrong" }));
    expect(wrong.status).toBe(401);

    expect(insertOne).not.toHaveBeenCalled();
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("looks up device by SHA-256 apiKeyHash and never returns apiKeyHash/apiKey", async () => {
    const res = await POST(req(validPayload));
    const text = await res.text();

    expect(res.status).toBe(200);
    expect(findOne).toHaveBeenCalledWith(
      { apiKeyHash: hashApiKey(API_KEY) },
      expect.anything(),
    );
    expect(text).not.toContain("apiKeyHash");
    expect(text).not.toContain(API_KEY);
    expect(text).not.toContain("mongodb");
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("stores valid telemetry and updates device snapshot + lastSeenAt; server sets ownerId/recordedAt/waterLevelPct", async () => {
    const recordedAtBefore = Date.now();
    const res = await POST(
      req({
        ...validPayload,
        waterDistanceCm: 10,
        ownerId: "attacker",
        recordedAt: "1999-01-01T00:00:00.000Z",
        waterLevelPct: 999,
        deviceId: "evil",
        apiKeyHash: "evil",
      }),
    );
    const recordedAtAfter = Date.now();

    expect(res.status).toBe(200);

    const telemetry = insertOne.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(telemetry.deviceId).toBe("rak-1");
    expect(telemetry.ownerId).toBe("user-1");
    expect(telemetry.waterDistanceCm).toBe(10);
    expect(telemetry.waterLevelPct).toBe(50);
    expect(telemetry.soilMoisturePct).toBe(42);
    expect(telemetry.pumpState).toBe("ON");
    expect(telemetry.servoState).toBe("TERTUTUP");
    expect(telemetry.mode).toBe("AUTO");
    expect(telemetry.recordedAt).toBeInstanceOf(Date);
    expect((telemetry.recordedAt as Date).getTime()).toBeGreaterThanOrEqual(recordedAtBefore);
    expect((telemetry.recordedAt as Date).getTime()).toBeLessThanOrEqual(recordedAtAfter);
    expect(telemetry.apiKeyHash).toBeUndefined();
    expect(JSON.stringify(telemetry)).not.toContain("attacker");
    expect(JSON.stringify(telemetry)).not.toContain("1999-01-01");

    const [filter, update] = updateOne.mock.calls[0] as [
      Record<string, unknown>,
      { $set: Record<string, unknown>; $unset?: Record<string, unknown> },
    ];
    expect(filter).toEqual({ deviceId: "rak-1", ownerId: "user-1" });
    expect(update.$set.lastWaterDistanceCm).toBe(10);
    expect(update.$set.lastSoilMoisturePct).toBe(42);
    expect(update.$set.lastPumpState).toBe("ON");
    expect(update.$set.lastServoState).toBe("TERTUTUP");
    expect(update.$set.lastSeenAt).toEqual(telemetry.recordedAt);
    expect(update.$set.ownerId).toBeUndefined();
    expect(update.$set.apiKeyHash).toBeUndefined();
    expect(update.$unset).toEqual({ desiredServoTriggerAt: "" }); // D5 ack next telemetry
  });

  it("clamps waterLevelPct to 0-100 using TANK_FULL_CM=5 and TANK_EMPTY_CM=15", async () => {
    const cases = [
      { waterDistanceCm: 0, expected: 100 },
      { waterDistanceCm: 4, expected: 100 },
      { waterDistanceCm: 5, expected: 100 },
      { waterDistanceCm: 10, expected: 50 },
      { waterDistanceCm: 12.5, expected: 25 },
      { waterDistanceCm: 15, expected: 0 },
      { waterDistanceCm: 25, expected: 0 },
    ];

    for (const c of cases) {
      vi.clearAllMocks();
      findOne.mockResolvedValue(DEVICE);
      insertOne.mockResolvedValue({ insertedId: { toString: () => "x" } });
      updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
      collection.mockImplementation((name: string) =>
        name === "devices"
          ? devicesCollection
          : name === "telemetry"
            ? telemetryCollection
            : name === "alerts"
              ? alertsCollection
              : {},
      );

      const res = await POST(req({ ...validPayload, waterDistanceCm: c.waterDistanceCm }));
      expect(res.status).toBe(200);
      const telemetry = insertOne.mock.calls[0]?.[0] as Record<string, unknown>;
      expect(telemetry.waterLevelPct).toBe(c.expected);
    }
  });

  it("rejects invalid JSON and invalid payload with 400 before processing", async () => {
    const invalid = [
      {},
      { ...validPayload, waterDistanceCm: -1 },
      { ...validPayload, waterDistanceCm: Number.NaN },
      { ...validPayload, soilMoisturePct: -1 },
      { ...validPayload, soilMoisturePct: 100.1 },
      { ...validPayload, soilMoisturePct: 101 },
      { ...validPayload, pumpState: "ONLINE" },
      { ...validPayload, servoState: "OPEN" },
      { ...validPayload, mode: "AUTOX" },
      { ...validPayload, waterDistanceCm: "10" },
    ];

    for (const body of invalid) {
      const res = await POST(req(body));
      expect(res.status).toBe(400);
    }

    const badJson = await POST(req("not json", { rawBody: "not json" }));
    expect(badJson.status).toBe(400);
    expect(insertOne).not.toHaveBeenCalled();
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("rejects physically out-of-range values and invalid types", async () => {
    const cases = [
      { ...validPayload, waterDistanceCm: -0.1 },
      { ...validPayload, soilMoisturePct: -0.1 },
      { ...validPayload, soilMoisturePct: 100.0001 },
      { ...validPayload, pumpState: true },
      { ...validPayload, servoState: null },
      { ...validPayload, mode: "manual" },
    ];
    for (const body of cases) {
      const res = await POST(req(body));
      expect(res.status).toBe(400);
    }
    expect(insertOne).not.toHaveBeenCalled();
  });

  it("rejects payload too large with 413 after auth", async () => {
    const huge = "x".repeat(20_000);
    const res = await POST(req({ ...validPayload, extra: huge }));
    expect(res.status).toBe(413);
    expect(insertOne).not.toHaveBeenCalled();
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("does not run validation/processing before successful auth", async () => {
    findOne.mockResolvedValue(null);
    const res = await POST(req({ ...validPayload, waterDistanceCm: -999 }, { apiKey: "wrong" }));
    expect(res.status).toBe(401);
    expect(insertOne).not.toHaveBeenCalled();
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("returns generic 500 without leaking internals or secrets", async () => {
    insertOne.mockRejectedValue(new Error("db boom"));
    const res = await POST(req(validPayload));
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(text).not.toContain("secret");
    expect(text).not.toContain("mongodb");
    expect(text).not.toContain(API_KEY);
  });

  it("returns 401 before getDb when x-api-key is missing", async () => {
    const { getDb } = await import("@/lib/db");

    const res = await POST(req(validPayload, { apiKey: null }));
    expect(res.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
    expect(insertOne).not.toHaveBeenCalled();
  });

  it("returns generic 500 on getDb failure without leaking secrets", async () => {
    const { getDb } = await import("@/lib/db");
    vi.mocked(getDb).mockRejectedValueOnce(new Error("db down"));

    const res = await POST(req(validPayload));
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(text).not.toContain("secret");
    expect(text).not.toContain("mongodb");
    expect(text).not.toContain(API_KEY);
  });

  it("rejects malformed stored device document with 401", async () => {
    findOne.mockResolvedValue({ ...DEVICE, ownerId: "", deviceId: "rak-1" });
    const res = await POST(req(validPayload));
    expect(res.status).toBe(401);
    expect(insertOne).not.toHaveBeenCalled();
  });

  it("rejects non-JSON content-type", async () => {
    const res = await POST(req(validPayload, { headers: { "content-type": "text/plain" } }));
    expect(res.status).toBe(400);
    expect(insertOne).not.toHaveBeenCalled();
  });

  it("does not return success when device snapshot updateOne rejects", async () => {
    updateOne.mockRejectedValueOnce(new Error("db boom"));
    const res = await POST(req(validPayload));
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(text).not.toContain("secret");
    expect(text).not.toContain("mongodb");
    expect(text).not.toContain(API_KEY);
    expect(insertOne).toHaveBeenCalled(); // telemetry not rolled back; no success claimed
  });

  it("does not return success when device snapshot matchedCount is 0", async () => {
    updateOne.mockResolvedValueOnce({ matchedCount: 0, modifiedCount: 0 });
    const res = await POST(req(validPayload));
    expect(res.status).toBe(500);
    expect(insertOne).toHaveBeenCalled();
  });

  it("returns 429 with Retry-After when rate limit exceeded", async () => {
    let res = await POST(req(validPayload));
    for (let i = 0; i < 120; i += 1) {
      res = await POST(req(validPayload));
    }
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBeTruthy();
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("sets no-store on success and failure", async () => {
    const ok = await POST(req(validPayload));
    expect(ok.headers.get("cache-control")).toContain("no-store");
    const bad = await POST(req({ ...validPayload, waterDistanceCm: -1 }));
    expect(bad.headers.get("cache-control")).toContain("no-store");
    const unauth = await POST(req(validPayload, { apiKey: null }));
    expect(unauth.headers.get("cache-control")).toContain("no-store");
  });
});
