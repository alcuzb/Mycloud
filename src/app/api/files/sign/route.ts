import { fail, isRecord, ok, asStringArray, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { presignGet } from "@/lib/storage/r2";
import { isR2Configured } from "@/lib/env";
import { demoAssets } from "@/lib/demo/assets";
import { getDb } from "@/lib/db/client";
import { dbGetStorageRows } from "@/lib/db/files";
import type { SignedAsset } from "@/lib/types";

/**
 * Signs a page of thumbnails/previews in one request.
 * Short lifetimes mean a URL copied out of the page dies quickly, and the
 * browser never receives long-lived access to a private bucket.
 */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");

  const ids = asStringArray(body.ids, 80);
  if (ids.length === 0) return ok({ assets: {} });

  if (ctx.demo) {
    const assets: Record<string, SignedAsset> = {};
    for (const id of ids) assets[id] = demoAssets(id);
    return ok({ assets });
  }

  try {
    const empty: SignedAsset = {
      viewUrl: null,
      thumbUrl: null,
      downloadUrl: null,
    };
    if (!isR2Configured) {
      return ok({
        assets: Object.fromEntries(ids.map((id) => [id, empty])),
      });
    }

    const db = await getDb();
    if (!db) return fail("Database unavailable", 503);

    // Ownership is part of the query: keys for other users' files never leak.
    const rows = await dbGetStorageRows(db, ctx.userId, ids);

    const assets: Record<string, SignedAsset> = {};
    await Promise.all(
      rows.map(async (row) => {
        const [viewUrl, thumbUrl] = await Promise.all([
          presignGet(row.storage_key, { expiresIn: 3600 }),
          row.thumbnail_key
            ? presignGet(row.thumbnail_key, { expiresIn: 3600 })
            : Promise.resolve(null),
        ]);
        assets[row.id] = { viewUrl, thumbUrl, downloadUrl: null };
      }),
    );

    return ok({ assets });
  } catch (error) {
    return fail(safeError("POST /api/files/sign", error), 500);
  }
}
