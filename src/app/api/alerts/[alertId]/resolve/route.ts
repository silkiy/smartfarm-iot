import { ObjectId } from "mongodb";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireSession } from "@/lib/auth-guard";
import { appErrorToResponse } from "@/lib/app-error-http";
import { getDb } from "@/lib/db";
import { ALERTS_COLLECTION, toAlertView, type StoredAlert } from "@/lib/alerts";

/**
 * POST /api/alerts/[alertId]/resolve — mark an alert resolved.
 * Owner/admin only; sets `resolved`, `resolvedAt`, `resolvedBy`. Idempotent.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ alertId: string }> },
): Promise<Response> {
  try {
    const session = await requireSession();
    const { alertId } = await params;

    if (!ObjectId.isValid(alertId)) {
      return apiFailure("VALIDATION_ERROR", "ID peringatan tidak valid.", 400);
    }
    const _id = new ObjectId(alertId);

    const db = await getDb();
    const collection = db.collection<StoredAlert>(ALERTS_COLLECTION);

    const alert = await collection.findOne({ _id });
    if (!alert) return apiFailure("NOT_FOUND", "Peringatan tidak ditemukan.", 404);

    // Cross-user access rejected; do not leak existence to others.
    if (session.role !== "ADMIN" && alert.ownerId !== session.id) {
      return apiFailure("FORBIDDEN", "Bukan pemilik peringatan.", 403);
    }

    // Idempotent: already resolved -> return current state, no write.
    if (alert.resolved === true) {
      return apiSuccess(toAlertView(alert));
    }

    const resolvedAt = new Date();
    const updated: StoredAlert = { ...alert, resolved: true, resolvedAt, resolvedBy: session.id };

    const result = await collection.updateOne(
      { _id },
      { $set: { resolved: true, resolvedAt, resolvedBy: session.id } },
    );
    if (result.matchedCount !== 1) return apiFailure("NOT_FOUND", "Peringatan tidak ditemukan.", 404);

    return apiSuccess(toAlertView(updated));
  } catch (error) {
    return appErrorToResponse(error);
  }
}
