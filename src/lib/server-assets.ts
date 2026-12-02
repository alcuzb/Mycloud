import type { AuthContext } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { dbGetStorageRows } from "@/lib/db/files";
import { presignGet } from "@/lib/storage/r2";
import { isR2Configured } from "@/lib/env";
import { demoAssets } from "@/lib/demo/assets";
import type { MediaFile, SignedAsset } from "@/lib/types";

/** Signs thumbnails for a small set of files during server rendering. */
export async function signThumbsFor(
  ctx: AuthContext,
  files: MediaFile[],
): Promise<Record<string, SignedAsset>> {
  const out: Record<string, SignedAsset> = {};
  if (files.length === 0) return out;

  if (ctx.demo) {
    for (const f of files) out[f.id] = demoAssets(f.id);
    return out;
  }
  if (!isR2Configured) return out;

  const db = await getDb();
  if (!db) return out;

  const rows = await dbGetStorageRows(
    db,
    ctx.userId,
    files.map((f) => f.id),
  );

  await Promise.all(
    rows.map(async (row) => {
      try {
        const thumbUrl = row.thumbnail_key
          ? await presignGet(row.thumbnail_key, { expiresIn: 3600 })
          : null;
        const viewUrl = await presignGet(row.storage_key, { expiresIn: 3600 });
        out[row.id] = { thumbUrl, viewUrl, downloadUrl: null };
      } catch {
        // Leave the placeholder tile.
      }
    }),
  );

  return out;
}
