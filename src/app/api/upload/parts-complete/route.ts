import { fail, isRecord, asString, asNumber, ok, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { completeMultipart } from "@/lib/storage/r2";
import { getOwnedUpload } from "@/lib/upload/server";

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");

  const fileId = asString(body.fileId, 64);
  const partsRaw = Array.isArray(body.parts) ? body.parts : [];

  const parts = partsRaw
    .map((p) => {
      if (!isRecord(p)) return null;
      const partNumber = asNumber(p.partNumber);
      const etag = asString(p.etag, 200);
      if (!Number.isInteger(partNumber) || partNumber <= 0 || !etag) return null;
      return { partNumber, etag };
    })
    .filter((p): p is { partNumber: number; etag: string } => p !== null);

  if (!fileId) return fail("Missing file id");
  if (parts.length === 0) return fail("No completed parts were supplied");

  try {
    const result = await getOwnedUpload(ctx, fileId);
    if ("error" in result) return fail(result.error, result.status);
    const { row } = result;

    if (!row.upload_id) return fail("This upload is not multipart.", 400);
    if (row.upload_status !== "pending") {
      return fail("This upload has already been finalised.", 409);
    }

    await completeMultipart(row.storage_key, row.upload_id, parts);
    return ok({ completed: true });
  } catch (error) {
    return fail(safeError("POST /api/upload/parts-complete", error), 500);
  }
}
