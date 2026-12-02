import { fail, isRecord, asString, ok, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { presignPut } from "@/lib/storage/r2";
import { getOwnedUpload, SIGNED_URL_TTL_SECONDS } from "@/lib/upload/server";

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

    if (row.upload_status !== "pending") {
      return fail("This upload has already been finalised.", 409);
    }
    if (row.part_size) {
      return fail("This file must be uploaded in parts.", 400);
    }

    const url = await presignPut(
      row.storage_key,
      row.mime_type,
      SIGNED_URL_TTL_SECONDS,
    );
    return ok({
      url,
      contentType: row.mime_type,
      expiresIn: SIGNED_URL_TTL_SECONDS,
    });
  } catch (error) {
    return fail(safeError("POST /api/upload/sign", error), 500);
  }
}
