import {
  asNumber,
  asString,
  fail,
  isRecord,
  ok,
  safeError,
} from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { STORAGE_QUOTA_BYTES, isR2Configured } from "@/lib/env";
import { getDb, newId } from "@/lib/db/client";
import { dbFindByHash, dbInsertFile } from "@/lib/db/files";
import { buildKey, createMultipart } from "@/lib/storage/r2";
import { MULTIPART_THRESHOLD, PART_SIZE } from "@/lib/upload/server";
import { assertUploadAllowed, sanitizeFileName } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { stats } from "@/lib/library";

/**
 * Step 1 of an upload.
 *
 * Validates the file server-side, enforces the storage quota, detects
 * duplicates, reserves the DB row and — for large files — opens an R2
 * multipart upload. Nothing is marked complete here.
 */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  if (ctx.demo) {
    return fail(
      "Uploads are disabled in the demo workspace. Connect Cloudflare R2 to store real files.",
      403,
    );
  }
  if (!isR2Configured) {
    return fail(
      "Cloud storage is not connected yet. Add your Cloudflare R2 credentials as Worker secrets.",
      503,
    );
  }

  const limit = rateLimit(`upload-init:${ctx.userId}`, 90, 60_000);
  if (!limit.allowed) {
    return fail("Too many uploads started at once. Please wait a moment.", 429);
  }

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");

  const name = asString(body.name, 255);
  const mimeType = asString(body.mimeType, 120) || "application/octet-stream";
  const size = asNumber(body.size);
  const fingerprint = asString(body.fingerprint, 128);
  const width = body.width == null ? null : asNumber(body.width);
  const height = body.height == null ? null : asNumber(body.height);
  const durationSeconds =
    body.durationSeconds == null ? null : asNumber(body.durationSeconds);
  const hasThumbnail = body.hasThumbnail === true;

  const check = assertUploadAllowed(name, mimeType, size);
  if (check.error) return fail(check.error, 415);

  try {
    const db = await getDb();
    if (!db) return fail("Database unavailable", 503);

    // Duplicate detection: identical content is reported, never stored twice.
    if (fingerprint) {
      const existing = await dbFindByHash(db, ctx.userId, fingerprint);
      if (existing) return ok({ duplicate: true, file: existing });
    }

    // Quota is enforced server-side; the UI never invents capacity.
    const usage = await stats(ctx);
    const quota = usage.quotaBytes || STORAGE_QUOTA_BYTES;
    if (usage.usedBytes + size > quota) {
      return fail(
        "This upload would exceed your storage allowance. Free up space or expand storage first.",
        413,
      );
    }

    const fileId = newId();
    const safeName = sanitizeFileName(name);
    const storageKey = buildKey(ctx.userId, fileId, safeName, "original");
    const thumbnailKey = hasThumbnail
      ? buildKey(ctx.userId, fileId, safeName, "thumb")
      : null;

    const multipart = size > MULTIPART_THRESHOLD;
    const uploadId = multipart
      ? await createMultipart(storageKey, mimeType)
      : null;

    await dbInsertFile(db, {
      id: fileId,
      user_id: ctx.userId,
      name: safeName,
      original_name: name.slice(0, 255),
      kind: check.kind,
      mime_type: mimeType,
      size_bytes: size,
      width: width && width > 0 ? Math.round(width) : null,
      height: height && height > 0 ? Math.round(height) : null,
      duration_seconds:
        durationSeconds && durationSeconds > 0
          ? Math.round(durationSeconds * 100) / 100
          : null,
      storage_key: storageKey,
      thumbnail_key: thumbnailKey,
      has_thumbnail: Boolean(thumbnailKey),
      upload_status: "pending",
      upload_id: uploadId,
      part_size: multipart ? PART_SIZE : null,
      fingerprint: fingerprint || null,
    });

    return ok({
      fileId,
      mode: multipart ? "multipart" : "single",
      partSize: multipart ? PART_SIZE : null,
      uploadId,
    });
  } catch (error) {
    return fail(safeError("POST /api/upload/init", error), 500);
  }
}
