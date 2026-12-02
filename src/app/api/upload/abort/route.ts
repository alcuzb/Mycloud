import { fail, isRecord, asString, ok, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { abortMultipart, deleteObject } from "@/lib/storage/r2";
import { getOwnedUpload } from "@/lib/upload/server";
import { getDb } from "@/lib/db/client";
import { dbDeletePendingUpload } from "@/lib/db/files";

/** Cancelling an upload removes the reservation and any partial bytes. */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");
  const fileId = asString(body.fileId, 64);
  if (!fileId) return fail("Missing file id");

  try {
    const result = await getOwnedUpload(ctx, fileId);
    if ("error" in result) return fail(result.error, result.status);
    const { row } = result;

    // Only pending uploads can be aborted — a verified file is never removed here.
    if (row.upload_status !== "pending") {
      return fail("Only unfinished uploads can be cancelled.", 409);
    }

    if (row.upload_id) {
      try {
        await abortMultipart(row.storage_key, row.upload_id);
      } catch {
        // Already aborted or expired — fine.
      }
    }
    try {
      await deleteObject(row.storage_key);
    } catch {
      // Object may never have existed.
    }

    const db = await getDb();
    if (db) await dbDeletePendingUpload(db, ctx.userId, fileId);

    return ok({ aborted: true });
  } catch (error) {
    return fail(safeError("POST /api/upload/abort", error), 500);
  }
}
