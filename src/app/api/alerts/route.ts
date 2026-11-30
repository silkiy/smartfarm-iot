import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireSession } from "@/lib/auth-guard";
import { appErrorToResponse } from "@/lib/app-error-http";
import { getDb } from "@/lib/db";
import { ALERTS_COLLECTION, alertQuerySchema, DEFAULT_ALERTS_LIMIT, MAX_ALERTS_LIMIT, toAlertView, type StoredAlert } from "@/lib/alerts";

/**
 * GET /api/alerts — alerts for the signed-in user only.
 * Filters: `resolved=true|false`, `type`, `severity`. Newest first. `Cache-Control: no-store`.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const session = await requireSession();

    const url = new URL(request.url);
    const parsedQuery = alertQuerySchema.safeParse({
      resolved: url.searchParams.get("resolved") ?? undefined,
      type: url.searchParams.get("type") ?? undefined,
      severity: url.searchParams.get("severity") ?? undefined,
    });
    if (!parsedQuery.success) return apiFailure("VALIDATION_ERROR", "Filter peringatan tidak valid.", 400);

    const limitParam = Number(url.searchParams.get("limit") ?? DEFAULT_ALERTS_LIMIT);
    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(Math.trunc(limitParam), 1), MAX_ALERTS_LIMIT)
      : DEFAULT_ALERTS_LIMIT;

    const filter: Record<string, unknown> = { ownerId: session.id }; // server-scoped; no client ownerId
    if (parsedQuery.data.resolved !== undefined) filter.resolved = parsedQuery.data.resolved === "true";
    if (parsedQuery.data.type !== undefined) filter.type = parsedQuery.data.type;
    if (parsedQuery.data.severity !== undefined) filter.severity = parsedQuery.data.severity;

    const db = await getDb();
    const docs = await db
      .collection<StoredAlert>(ALERTS_COLLECTION)
      .find(filter, { sort: { createdAt: -1 }, limit })
      .toArray();

    return apiSuccess({ alerts: docs.map(toAlertView), count: docs.length });
  } catch (error) {
    return appErrorToResponse(error);
  }
}
