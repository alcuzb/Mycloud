import { fail, isRecord, asString, ok, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { headObject } from "@/lib/storage/r2";
import { getOwnedUpload } from "@/lib/upload/server";
import { getDb } from "@/lib/db/client";
import { dbMarkUploadReady } from "@/lib/db/files";

/**
 * Step 4 — the trust boundary.
 *
 * The browser's word is not enough: we ask R2 for the object's real size and
 * only then flip the row to `ready`. If the bytes are missing or truncated the
 * upload stays pending and the UI reports a genuine failure.
 */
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

    if (row.upload_status === "ready") {
      return ok({ verified: true, alreadyComplete: true });
    }
    if (row.upload_status !== "pending") {
      return fail("This upload is not in a completable state.", 409);
    }

    let facts;
    try {
      facts = await headObject(row.storage_key);
    } catch {
      return fail(
        "We couldn't find the uploaded file in storage. Please retry the upload.",
        409,
      );
    }

    if (facts.size !== row.size_bytes) {
      return fail(
        `Verification failed: storage has ${facts.size} bytes but ${row.size_bytes} were expected. Please retry.`,
        409,
      );
    }

    const db = await getDb();
    if (!db) return fail("Database unavailable", 503);

    const updated = await dbMarkUploadReady(db, ctx.userId, fileId);
    if (!updated) {
      return fail("This upload was already finalised.", 409);
    }

    return ok({ verified: true, size: facts.size });
  } catch (error) {
    return fail(safeError("POST /api/upload/complete", error), 500);
  }
}
