import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId } from "mongodb";

const findOneAlert = vi.fn();
const updateOne = vi.fn();
const collection = vi.fn(() => ({ findOne: findOneAlert, updateOne }));
const auth = vi.fn();

vi.mock("@/lib/db", () => ({ getDb: vi.fn(async () => ({ collection })) }));
vi.mock("@/auth", () => ({ auth }));

const { POST } = await import("@/app/api/alerts/[alertId]/resolve/route");

function params(alertId: string) {
  return { params: Promise.resolve({ alertId }) };
}

const ALERT_ID = new ObjectId();
function alertDoc(overrides: Record<string, unknown> = {}) {
  return {
    _id: ALERT_ID,
    ownerId: "user-1",
    deviceId: "d1",
    type: "TANK_CRITICAL",
    severity: "CRITICAL",
    message: "Jarak permukaan air melewati batas kritis 25 cm.",
    resolved: false,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: new Date("2026-11-30T01:00:00.000Z"),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "user-1", name: "Siti", email: "s@example.com", role: "USER" } });
  findOneAlert.mockResolvedValue(alertDoc());
  updateOne.mockResolvedValue({ matchedCount: 1 });
  collection.mockReturnValue({ findOne: findOneAlert, updateOne });
});

describe("POST /api/alerts/[alertId]/resolve", () => {
  it("resolves: sets resolved/resolvedAt/resolvedBy; returns view; no secrets", async () => {
    const res = await POST(new Request("http://x"), params(ALERT_ID.toString()));
    const text = await res.text();
    const json = JSON.parse(text) as { ok: boolean; data: Record<string, unknown> };

    expect(res.status).toBe(200);
    expect(json.data.resolved).toBe(true);
    expect(json.data.resolvedBy).toBe("user-1");
    expect(json.data.resolvedAt).toEqual(expect.any(String));
    expect(text).not.toContain("ownerId");

    const [filter, update] = updateOne.mock.calls[0] as [Record<string, unknown>, { $set: Record<string, unknown> }];
    expect(filter).toEqual({ _id: ALERT_ID });
    expect(update.$set.resolved).toBe(true);
    expect(update.$set.resolvedBy).toBe("user-1");
    expect(update.$set.resolvedAt).toBeInstanceOf(Date);
  });

  it("idempotent: already resolved -> 200, no write", async () => {
    findOneAlert.mockResolvedValue(alertDoc({ resolved: true, resolvedAt: new Date(), resolvedBy: "user-1" }));
    const res = await POST(new Request("http://x"), params(ALERT_ID.toString()));
    expect(res.status).toBe(200);
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("invalid alertId -> 400, no query", async () => {
    const res = await POST(new Request("http://x"), params("not-an-objectid"));
    expect(res.status).toBe(400);
    expect(findOneAlert).not.toHaveBeenCalled();
  });

  it("unknown alert -> 404", async () => {
    findOneAlert.mockResolvedValue(null);
    expect((await POST(new Request("http://x"), params(ALERT_ID.toString()))).status).toBe(404);
  });

  it("rejects cross-user with 403 and does not update", async () => {
    findOneAlert.mockResolvedValue(alertDoc({ ownerId: "someone-else" }));
    const res = await POST(new Request("http://x"), params(ALERT_ID.toString()));
    expect(res.status).toBe(403);
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("ADMIN can resolve another user's alert", async () => {
    auth.mockResolvedValue({ user: { id: "admin-1", name: "Admin", email: "a@example.com", role: "ADMIN" } });
    findOneAlert.mockResolvedValue(alertDoc({ ownerId: "someone-else" }));
    const res = await POST(new Request("http://x"), params(ALERT_ID.toString()));
    expect(res.status).toBe(200);
  });

  it("unauthenticated -> 401", async () => {
    auth.mockResolvedValue(null);
    expect((await POST(new Request("http://x"), params(ALERT_ID.toString()))).status).toBe(401);
  });
});
