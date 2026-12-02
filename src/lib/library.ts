import type { AuthContext } from "@/lib/auth";
import { requireDb } from "@/lib/db/client";
import {
  dbDeleteFilesPermanently,
  dbGetFile,
  dbListFiles,
  dbUpdateFiles,
} from "@/lib/db/files";
import {
  dbCreateAlbum,
  dbDeleteAlbum,
  dbListAlbums,
  dbStats,
  dbUpdateAlbum,
} from "@/lib/db/albums";
import { deleteObjects } from "@/lib/storage/r2";
import { isR2Configured, STORAGE_QUOTA_BYTES } from "@/lib/env";
import { demoAlbums, demoFiles, strip } from "@/lib/demo/store";
import { demoListFiles, demoStats } from "@/lib/demo/api";
import {
  SORT_COLUMN,
  cursorFor,
  decodeCursor,
  sortDirection,
} from "@/lib/db/map";
import type {
  Album,
  ListOptions,
  ListResult,
  MediaFile,
  UsageStats,
} from "@/lib/types";

/**
 * Single data-access surface. Every route handler calls these functions, so the
 * demo workspace and the real Cloudflare deployment share one code path.
 */

export async function listFiles(
  ctx: AuthContext,
  opts: ListOptions,
): Promise<ListResult> {
  if (ctx.demo) return demoListFiles(opts);
  return dbListFiles(await requireDb(), ctx.userId, opts);
}

export async function getFile(
  ctx: AuthContext,
  id: string,
): Promise<MediaFile | null> {
  if (ctx.demo) {
    const found = demoFiles().find((f) => f.id === id);
    return found ? strip(found) : null;
  }
  return dbGetFile(await requireDb(), ctx.userId, id);
}

export async function updateFiles(
  ctx: AuthContext,
  ids: string[],
  patch: {
    isFavorite?: boolean;
    albumId?: string | null;
    name?: string;
    deletedAt?: string | null;
  },
): Promise<MediaFile[]> {
  const dbPatch = {
    is_favorite: patch.isFavorite,
    album_id: patch.albumId,
    name: patch.name,
    deleted_at: patch.deletedAt,
  };

  if (ctx.demo) {
    const updated: MediaFile[] = [];
    for (const f of demoFiles()) {
      if (!ids.includes(f.id)) continue;
      if (patch.isFavorite !== undefined) f.isFavorite = patch.isFavorite;
      if (patch.albumId !== undefined) {
        f.albumId = patch.albumId;
        f.albumName =
          demoAlbums().find((a) => a.id === patch.albumId)?.name ?? null;
      }
      if (patch.name !== undefined) f.name = patch.name;
      if (patch.deletedAt !== undefined) f.deletedAt = patch.deletedAt;
      updated.push(strip(f));
    }
    return updated;
  }

  return dbUpdateFiles(await requireDb(), ctx.userId, ids, dbPatch);
}

/**
 * Permanent delete: removes DB rows first (so the library is immediately
 * consistent) then the R2 objects. Thumbnails are removed with the original.
 */
export async function purgeFiles(ctx: AuthContext, ids: string[]) {
  if (ctx.demo) {
    const list = demoFiles();
    const removed = list.filter((f) => ids.includes(f.id) && f.deletedAt);
    for (const f of removed) {
      const idx = list.indexOf(f);
      if (idx >= 0) list.splice(idx, 1);
    }
    return removed.length;
  }

  const rows = await dbDeleteFilesPermanently(
    await requireDb(),
    ctx.userId,
    ids,
  );
  if (rows.length && isR2Configured) {
    const keys = rows.flatMap((r) =>
      r.thumbnail_key ? [r.storage_key, r.thumbnail_key] : [r.storage_key],
    );
    try {
      await deleteObjects(keys);
    } catch (error) {
      // Rows are gone; orphaned objects are logged for a lifecycle cleanup.
      console.error("[my-cloud] orphaned R2 objects", keys, error);
    }
  }
  return rows.length;
}

export async function listAlbums(ctx: AuthContext): Promise<Album[]> {
  if (ctx.demo) return demoAlbums().map((a) => ({ ...a }));
  return dbListAlbums(await requireDb(), ctx.userId);
}

export async function createAlbum(
  ctx: AuthContext,
  name: string,
  description: string | null,
): Promise<Album> {
  if (ctx.demo) {
    const album: Album = {
      id: `album-${Date.now()}`,
      name,
      description,
      coverFileId: null,
      fileCount: 0,
      sizeBytes: 0,
      createdAt: new Date().toISOString(),
    };
    demoAlbums().push(album);
    return album;
  }
  return dbCreateAlbum(await requireDb(), ctx.userId, name, description);
}

export async function renameAlbum(
  ctx: AuthContext,
  id: string,
  name: string,
) {
  if (ctx.demo) {
    const album = demoAlbums().find((a) => a.id === id);
    if (album) {
      album.name = name;
      for (const f of demoFiles()) if (f.albumId === id) f.albumName = name;
    }
    return;
  }
  await dbUpdateAlbum(await requireDb(), ctx.userId, id, { name });
}

export async function removeAlbum(ctx: AuthContext, id: string) {
  if (ctx.demo) {
    const albums = demoAlbums();
    const idx = albums.findIndex((a) => a.id === id);
    if (idx >= 0) albums.splice(idx, 1);
    for (const f of demoFiles()) {
      if (f.albumId === id) {
        f.albumId = null;
        f.albumName = null;
      }
    }
    return;
  }
  await dbDeleteAlbum(await requireDb(), ctx.userId, id);
}

export async function stats(ctx: AuthContext): Promise<UsageStats> {
  if (ctx.demo) return demoStats();
  return dbStats(await requireDb(), ctx.userId);
}

export const DEFAULT_QUOTA_BYTES = STORAGE_QUOTA_BYTES;

/** Re-exported for the few places that need cursor maths on the client. */
export { SORT_COLUMN, cursorFor, decodeCursor, sortDirection };
