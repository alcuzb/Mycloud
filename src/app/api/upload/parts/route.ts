import { fail, isRecord, asNumber, asString, ok, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { presignPart } from "@/lib/storage/r2";
import { getOwnedUpload } from "@/lib/upload/server";

const MAX_PARTS_PER_REQUEST = 6;

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");

  const fileId = asString(body.fileId, 64);
  const requested = Array.isArray(body.partNumbers)
    ? body.partNumbers.map(asNumber).filter((n) => Number.isInteger(n) && n > 0)
    : [];

  if (!fileId) return fail("Missing file id");
  if (requested.length === 0) return fail("No parts requested");
  if (requested.length > MAX_PARTS_PER_REQUEST) {
    return fail("Too many parts requested at once", 400);
  }

  try {
    const result = await getOwnedUpload(ctx, fileId);
    if ("error" in result) return fail(result.error, result.status);
    const { row } = result;

    if (!row.upload_id) return fail("This upload is not multipart.", 400);
    if (row.upload_status !== "pending") {
      return fail("This upload has already been finalised.", 409);
    }

    const maxPart = Math.ceil(row.size_bytes / (row.part_size ?? 1)) + 1;
    const urls = await Promise.all(
      requested
        .filter((n) => n <= maxPart)
        .map(async (partNumber) => ({
          partNumber,
          url: await presignPart(row.storage_key, row.upload_id!, partNumber),
        })),
    );

    return ok({ urls });
  } catch (error) {
    return fail(safeError("POST /api/upload/parts", error), 500);
  }
}
