import { fail, isRecord, ok, asStringArray, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { presignGet } from "@/lib/storage/r2";
import { isR2Configured } from "@/lib/env";
import { getDb } from "@/lib/db/client";
import { dbGetStorageRows } from "@/lib/db/files";

const MAX_BULK_DOWNLOAD = 20;

/**
 * Returns short-lived download URLs for a selection. The browser opens them
 * individually — no zip streaming through the Worker, which would blow the
 * memory limit on large originals.
 */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");
  const ids = asStringArray(body.ids, MAX_BULK_DOWNLOAD);
  if (ids.length === 0) return fail("No files selected");

  if (ctx.demo) {
    return fail(
      "Downloads are disabled in the demo workspace. Connect Cloudflare R2 to download originals.",
      403,
    );
  }
  if (!isR2Configured) return fail("Cloud storage is not connected yet.", 503);

  try {
    const db = await getDb();
    if (!db) return fail("Database unavailable", 503);

    const rows = await dbGetStorageRows(db, ctx.userId, ids);
    const urls = await Promise.all(
      rows.map((row) =>
        presignGet(row.storage_key, { expiresIn: 300, downloadName: row.name }),
      ),
    );

    return ok({ urls });
  } catch (error) {
    return fail(safeError("POST /api/files/download-links", error), 500);
  }
}
