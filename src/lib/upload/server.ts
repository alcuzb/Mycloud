import { getDb } from "@/lib/db/client";
import type { AuthContext } from "@/lib/auth";

/** 16 MiB parts: comfortably above R2's 5 MiB minimum, under the 10k part cap. */
export const PART_SIZE = 16 * 1024 * 1024;
export const MULTIPART_THRESHOLD = 24 * 1024 * 1024;
export const SIGNED_URL_TTL_SECONDS = 900;

export interface PendingRow {
  id: string;
  user_id: string;
  name: string;
  kind: string;
  mime_type: string;
  size_bytes: number;
  storage_key: string;
  thumbnail_key: string | null;
  upload_id: string | null;
  part_size: number | null;
  upload_status: string;
  deleted_at: string | null;
}

/** Loads an upload row only if the caller owns it. */
export async function getOwnedUpload(
  ctx: AuthContext,
  id: string,
): Promise<{ row: PendingRow } | { error: string; status: number }> {
  if (ctx.demo) {
    return {
      error: "Uploads are disabled in the demo workspace.",
      status: 403,
    };
  }

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return { error: "Invalid file id", status: 400 };
  }

  const db = await getDb();
  if (!db) return { error: "Database unavailable", status: 503 };

  const row = await db
    .prepare(
      `SELECT id, user_id, name, kind, mime_type, size_bytes, storage_key,
              thumbnail_key, upload_id, part_size, upload_status, deleted_at
         FROM files WHERE id = ? AND user_id = ?`,
    )
    .bind(id, ctx.userId)
    .first<PendingRow>();

  if (!row) return { error: "Upload not found", status: 404 };
  return { row };
}
