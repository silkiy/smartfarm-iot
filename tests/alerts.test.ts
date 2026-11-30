import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId } from "mongodb";
import { recommendationFor, toAlertView } from "@/lib/alerts";

// ---- pure mapping ----
describe("toAlertView / recommendationFor", () => {
  it("maps stored alert to safe view; recommendation derived; ISO timestamps; id string", () => {
    const id = new ObjectId();
    const view = toAlertView({
      _id: id,
      ownerId: "user-1",
      deviceId: "d1",
      type: "TANK_CRITICAL",
      severity: "CRITICAL",
      message: "Jarak permukaan air melewati batas kritis 25 cm.",
      resolved: false,
      resolvedAt: null,
      resolvedBy: null,
      createdAt: new Date("2026-11-30T01:00:00.000Z"),
    });
    expect(view.id).toBe(id.toString());
    expect(view.type).toBe("TANK_CRITICAL");
    expect(view.severity).toBe("CRITICAL");
    expect(view.recommendation).toContain("tandon");
    expect(view.timestamp).toBe("2026-11-30T01:00:00.000Z");
    expect(view.resolved).toBe(false);
    expect(JSON.stringify(view)).not.toContain("ownerId");
  });

  it("recommendationFor covers all alert types", () => {
    expect(recommendationFor("TANK_LOW")).toBeTruthy();
    expect(recommendationFor("MEDIA_DRY")).toBeTruthy();
    expect(recommendationFor("DEVICE_OFFLINE")).toBeTruthy();
    expect(recommendationFor("TANK_CRITICAL")).toBeTruthy();
  });
});

// ---- route ----
const findAlerts = vi.fn();
const collection = vi.fn(() => ({ find: findAlerts }));
const auth = vi.fn();

vi.mock("@/lib/db", () => ({ getDb: vi.fn(async () => ({ collection })) }));
vi.mock("@/auth", () => ({ auth }));

const { GET } = await import("@/app/api/alerts/route");

function alertDoc(overrides: Record<string, unknown> = {}) {
  return {
    _id: new ObjectId(),
    ownerId: "user-1",
    deviceId: "d1",
    type: "TANK_LOW",
    severity: "WARNING",
    message: "Level air tandon mulai menurun.",
    resolved: false,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: new Date(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "user-1", name: "Siti", email: "s@example.com", role: "USER" } });
  findAlerts.mockReturnValue({ toArray: async () => [alertDoc()] });
});

describe("GET /api/alerts", () => {
  it("returns own alerts; owner-scoped; newest first; no-store; no secrets", async () => {
    const res = await GET(new Request("http://x/api/alerts"));
    const text = await res.text();
    const json = JSON.parse(text) as { ok: boolean; data: { alerts: unknown[]; count: number } };

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.data.count).toBe(1);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(text).not.toContain("ownerId");

    const [filter, options] = findAlerts.mock.calls[0] as [Record<string, unknown>, { sort: Record<string, number>; limit: number }];
    expect(filter).toEqual({ ownerId: "user-1" });
    expect(options.sort).toEqual({ createdAt: -1 });
    expect(typeof options.limit).toBe("number");
  });

  it("applies resolved/type/severity filters as validated scalars", async () => {
    await GET(new Request("http://x/api/alerts?resolved=false&type=TANK_CRITICAL&severity=CRITICAL"));
    const [filter] = findAlerts.mock.calls[0] as [Record<string, unknown>];
    expect(filter).toEqual({ ownerId: "user-1", resolved: false, type: "TANK_CRITICAL", severity: "CRITICAL" });
  });

  it("resolved=true filter", async () => {
    await GET(new Request("http://x/api/alerts?resolved=true"));
    const [filter] = findAlerts.mock.calls[0] as [Record<string, unknown>];
    expect(filter.resolved).toBe(true);
  });

  it("invalid filter value -> 400, no query", async () => {
    expect((await GET(new Request("http://x/api/alerts?resolved=maybe"))).status).toBe(400);
    expect((await GET(new Request("http://x/api/alerts?type=HACK"))).status).toBe(400);
    expect(findAlerts).not.toHaveBeenCalled();
  });

  it("empty -> alerts:[], count 0", async () => {
    findAlerts.mockReturnValue({ toArray: async () => [] });
    const res = await GET(new Request("http://x/api/alerts"));
    const json = (await res.json()) as { data: { alerts: unknown[]; count: number } };
    expect(json.data.alerts).toEqual([]);
    expect(json.data.count).toBe(0);
  });

  it("unauthenticated -> 401", async () => {
    auth.mockResolvedValue(null);
    expect((await GET(new Request("http://x/api/alerts"))).status).toBe(401);
  });
});
