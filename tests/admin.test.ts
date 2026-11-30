import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId } from "mongodb";

const findUsers = vi.fn();
const findDevices = vi.fn();
const countDocuments = vi.fn();

function makeCursor(toArray: () => Promise<unknown[]>) {
  return { sort: () => ({ toArray }), toArray };
}

const collection = vi.fn((name: string) => {
  if (name === "users") return { find: findUsers };
  if (name === "devices") return { find: findDevices };
  return { countDocuments };
});

const auth = vi.fn();

vi.mock("@/lib/db", () => ({ getDb: vi.fn(async () => ({ collection })) }));
vi.mock("@/auth", () => ({ auth }));

const { GET } = await import("@/app/api/admin/overview/route");

const USER_ID = new ObjectId();
const NOW = Date.now();

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "admin-1", name: "Admin", email: "a@example.com", role: "ADMIN" } });
  findUsers.mockReturnValue(
    makeCursor(async () => [
      { _id: USER_ID, name: "Rafi", email: "rafi@x.id", role: "USER", createdAt: new Date("2026-09-14"), passwordHash: "PW-SECRET" },
      { _id: new ObjectId(), name: "Admin", email: "a@example.com", role: "ADMIN", createdAt: new Date("2026-09-01"), passwordHash: "PW2" },
    ]),
  );
  findDevices.mockReturnValue(
    makeCursor(async () => [
      { _id: new ObjectId(), deviceId: "d1", ownerId: USER_ID.toString(), name: "Rak A", lastSeenAt: new Date(NOW - 1000), apiKeyHash: "KEY-SECRET", createdAt: new Date() },
      { _id: new ObjectId(), deviceId: "d2", ownerId: USER_ID.toString(), name: "Rak B", lastSeenAt: new Date(NOW - 10 * 60_000), apiKeyHash: "KEY2", createdAt: new Date() },
    ]),
  );
  countDocuments.mockResolvedValue(4);
});

describe("GET /api/admin/overview", () => {
  it("ADMIN gets global stats + safe devices + safe users; no secrets", async () => {
    const res = await GET();
    const text = await res.text();
    const json = JSON.parse(text) as { ok: boolean; data: Record<string, unknown> };

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);

    const stats = json.data.stats as Record<string, number>;
    expect(stats).toEqual({ users: 2, devices: 2, online: 1, offline: 1, alerts: 4 });

    const devices = json.data.devices as Array<Record<string, unknown>>;
    expect(devices).toHaveLength(2);
    expect(devices[0]).toMatchObject({ deviceId: "d1", ownerId: USER_ID.toString(), ownerName: "Rafi", status: "ONLINE" });

    const users = json.data.users as Array<Record<string, unknown>>;
    expect(users).toHaveLength(2);
    expect(users[0]).toMatchObject({ name: "Rafi", email: "rafi@x.id", role: "USER" });

    // secrets never exposed; nothing internal selected
    expect(text).not.toContain("passwordHash");
    expect(text).not.toContain("apiKeyHash");
    expect(text).not.toContain("PW-SECRET");
    expect(text).not.toContain("KEY-SECRET");

    expect(res.headers.get("cache-control")).toContain("no-store");

    // user projection excludes passwordHash; device projection excludes apiKeyHash
    const userProjection = findUsers.mock.calls[0]?.[1] as { projection: Record<string, number> };
    expect(userProjection.projection.passwordHash).toBe(0);
    const deviceProjection = findDevices.mock.calls[0]?.[1] as { projection: Record<string, number> };
    expect(deviceProjection.projection.apiKeyHash).toBe(0);
    expect(countDocuments).toHaveBeenCalledWith({ resolved: false });
  });

  it("counts active alerts as-is", async () => {
    countDocuments.mockResolvedValue(0);
    const json = (await (await GET()).json()) as { data: { stats: { alerts: number } } };
    expect(json.data.stats.alerts).toBe(0);
  });

  it("non-admin (USER) -> 403", async () => {
    auth.mockResolvedValue({ user: { id: "u", name: "U", email: "u@x", role: "USER" } });
    expect((await GET()).status).toBe(403);
  });

  it("unauthenticated -> 401", async () => {
    auth.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
  });
});
