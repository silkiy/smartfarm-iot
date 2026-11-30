import { beforeEach, describe, expect, it, vi } from "vitest";
import { controlSchema } from "@/lib/validations/control";

// ---- schema ----
describe("controlSchema", () => {
  it("accepts partial control; strips unknown keys; requires at least one field", () => {
    expect(controlSchema.parse({ mode: "MANUAL" })).toEqual({ mode: "MANUAL" });
    expect(controlSchema.parse({ desiredPumpState: true })).toEqual({ desiredPumpState: true });
    expect(controlSchema.safeParse({ triggerServoDose: true, ownerId: "x", apiKey: "y" }).success).toBe(true);
    expect(controlSchema.safeParse({}).success).toBe(false);
    expect(controlSchema.safeParse({ mode: "AUTOX" }).success).toBe(false);
    expect(controlSchema.safeParse({ desiredPumpState: "yes" }).success).toBe(false);
    const stripped = controlSchema.parse({ mode: "AUTO", ownerId: "evil", desiredServoTriggerAt: 1 });
    expect(stripped).toEqual({ mode: "AUTO" });
  });
});

// ---- route ----
const findOneDevice = vi.fn();
const updateOne = vi.fn();
const collection = vi.fn(() => ({ findOne: findOneDevice, updateOne }));
const auth = vi.fn();

vi.mock("@/lib/db", () => ({ getDb: vi.fn(async () => ({ collection })) }));
vi.mock("@/auth", () => ({ auth }));

const { POST } = await import("@/app/api/devices/[deviceId]/control/route");

function params(deviceId: string) {
  return { params: Promise.resolve({ deviceId }) };
}
function req(body: unknown, raw = false): Request {
  return new Request("http://x/api/control", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: raw ? (body as string) : JSON.stringify(body),
  });
}

const DEVICE = { deviceId: "d1", ownerId: "user-1", mode: "AUTO" as const, desiredPumpState: false, lastWaterDistanceCm: 10 };

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "user-1", name: "Siti", email: "s@example.com", role: "USER" } });
  findOneDevice.mockResolvedValue(DEVICE);
  updateOne.mockResolvedValue({ matchedCount: 1 });
  collection.mockReturnValue({ findOne: findOneDevice, updateOne });
});

describe("POST /api/devices/[deviceId]/control", () => {
  it("sets mode; writes only validated fields; owner-scoped; ownerId not taken from client", async () => {
    const res = await POST(req({ mode: "MANUAL", ownerId: "evil" }), params("d1"));
    const json = (await res.json()) as { ok: boolean; data: { mode: string } };
    expect(res.status).toBe(200);
    expect(json.data.mode).toBe("MANUAL");

    const [filter, update] = updateOne.mock.calls[0] as [Record<string, unknown>, { $set: Record<string, unknown> }];
    expect(filter).toEqual({ deviceId: "d1", ownerId: "user-1" });
    expect(update.$set).toEqual({ mode: "MANUAL" });
  });

  it("sets desiredPumpState ON when tank is safe", async () => {
    const res = await POST(req({ desiredPumpState: true }), params("d1"));
    expect(res.status).toBe(200);
    const [, update] = updateOne.mock.calls[0] as [unknown, { $set: Record<string, unknown> }];
    expect(update.$set).toEqual({ desiredPumpState: true });
  });

  it("triggerServoDose=true sets desiredServoTriggerAt; =false clears it", async () => {
    await POST(req({ triggerServoDose: true }), params("d1"));
    const [, updateOn] = updateOne.mock.calls[0] as [unknown, { $set: Record<string, unknown> }];
    expect(updateOn.$set.desiredServoTriggerAt).toBeInstanceOf(Date);

    await POST(req({ triggerServoDose: false }), params("d1"));
    const [, updateOff] = updateOne.mock.calls[1] as [unknown, { $unset?: Record<string, unknown> }];
    expect(updateOff.$unset).toEqual({ desiredServoTriggerAt: "" });
  });

  it("fail-safe: rejects pump ON when lastWaterDistanceCm > 25 (409), does not update", async () => {
    findOneDevice.mockResolvedValue({ ...DEVICE, lastWaterDistanceCm: 25.1, mode: "MANUAL" });
    const res = await POST(req({ desiredPumpState: true }), params("d1"));
    expect(res.status).toBe(409);
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("allows pump ON at exactly 25 cm", async () => {
    findOneDevice.mockResolvedValue({ ...DEVICE, lastWaterDistanceCm: 25 });
    const res = await POST(req({ desiredPumpState: true }), params("d1"));
    expect(res.status).toBe(200);
  });

  it("empty body / invalid -> 400; invalid JSON -> 400; no update", async () => {
    expect((await POST(req({}), params("d1"))).status).toBe(400);
    expect((await POST(req({ mode: "X" }), params("d1"))).status).toBe(400);
    expect((await POST(req("{not json", true), params("d1"))).status).toBe(400);
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("rejects cross-user 403; unknown 404; invalid id 400; unauth 401; no update", async () => {
    findOneDevice.mockResolvedValue({ deviceId: "d1", ownerId: "someone-else" });
    expect((await POST(req({ mode: "MANUAL" }), params("d1"))).status).toBe(403);

    findOneDevice.mockResolvedValue(null);
    expect((await POST(req({ mode: "MANUAL" }), params("d1"))).status).toBe(404);

    expect((await POST(req({ mode: "MANUAL" }), params("bad id!"))).status).toBe(400);

    auth.mockResolvedValue(null);
    expect((await POST(req({ mode: "MANUAL" }), params("d1"))).status).toBe(401);

    expect(updateOne).not.toHaveBeenCalled();
  });

  it("no apiKeyHash/passwordHash in response", async () => {
    findOneDevice.mockResolvedValue({ ...DEVICE, apiKeyHash: "SECRET", passwordHash: "PW" });
    const text = await (await POST(req({ mode: "MANUAL" }), params("d1"))).text();
    expect(text).not.toContain("SECRET");
    expect(text).not.toContain("PW");
    expect(text).not.toContain("apiKeyHash");
  });
});
