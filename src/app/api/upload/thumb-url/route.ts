import { fail, isRecord, asString, ok, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { presignPut } from "@/lib/storage/r2";
import { getOwnedUpload } from "@/lib/upload/server";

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

    if (!row.thumbnail_key) return fail("No thumbnail slot for this file", 400);

    const url = await presignPut(row.thumbnail_key, "image/webp", 900);
    return ok({ url });
  } catch (error) {
    return fail(safeError("POST /api/upload/thumb-url", error), 500);
  }
}
