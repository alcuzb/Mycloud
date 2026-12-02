import type { D1Database } from "@/lib/db/client";
import {
  FILE_COLUMNS,
  SORT_COLUMN,
  cursorFor,
  decodeCursor,
  mapFile,
  sortDirection,
} from "@/lib/db/map";
import type { ListOptions, ListResult, MediaFile } from "@/lib/types";

const DEFAULT_LIMIT = 60;
const MAX_LIMIT = 120;

export async function dbListFiles(
  db: D1Database,
  userId: string,
  opts: ListOptions,
): Promise<ListResult> {
  const limit = Math.min(Math.max(opts.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
  const sort = opts.sort ?? "newest";
  const dir = sortDirection(sort);
  const expression =
    sort === "name"
      ? "f.name COLLATE NOCASE"
      : `f.${SORT_COLUMN[sort]}`;

  const where: string[] = ["f.user_id = ?"];
  const params: unknown[] = [userId];

  where.push(opts.trash ? "f.deleted_at IS NOT NULL" : "f.deleted_at IS NULL");
  where.push("f.upload_status = 'ready'");

  if (opts.kind && opts.kind !== "all") {
    where.push("f.kind = ?");
    params.push(opts.kind);
  }
  if (opts.albumId) {
    where.push("f.album_id = ?");
    params.push(opts.albumId);
  }
  if (opts.favoritesOnly) where.push("f.is_favorite = 1");

  const term = (opts.query ?? "").trim().slice(0, 120).toLowerCase();
  if (term) {
    // instr() avoids LIKE metacharacter escaping entirely.
    where.push("instr(lower(f.name), ?) > 0");
    params.push(term);
  }

  const filters = where.join(" AND ");
  const cursor = decodeCursor(opts.cursor);

  const pageWhere = [...where];
  const pageParams = [...params];
  if (cursor) {
    const op = dir === "asc" ? ">" : "<";
    pageWhere.push(
      `(${expression} ${op} ? OR (${expression} = ? AND f.id ${op} ?))`,
    );
    pageParams.push(cursor.value, cursor.value, cursor.id);
  }

  const order = dir === "asc" ? "ASC" : "DESC";
  const { results } = await db
    .prepare(
      `SELECT ${FILE_COLUMNS}
         FROM files f
         LEFT JOIN albums a ON a.id = f.album_id
        WHERE ${pageWhere.join(" AND ")}
        ORDER BY ${expression} ${order}, f.id ${order}
        LIMIT ?`,
    )
    .bind(...pageParams, limit + 1)
    .all<Record<string, unknown>>();

  const rows = results ?? [];
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit).map(mapFile);

  let total = 0;
  if (!cursor) {
    const counted = await db
      .prepare(`SELECT COUNT(*) AS n FROM files f WHERE ${filters}`)
      .bind(...params)
      .first<{ n: number }>();
    total = Number(counted?.n ?? 0);
  }

  return {
    items,
    nextCursor:
      hasMore && items.length > 0
        ? cursorFor(items[items.length - 1]!, sort)
        : null,
    total,
  };
}

export async function dbGetFile(
  db: D1Database,
  userId: string,
  id: string,
): Promise<MediaFile | null> {
  const row = await db
    .prepare(
      `SELECT ${FILE_COLUMNS}
         FROM files f
         LEFT JOIN albums a ON a.id = f.album_id
        WHERE f.id = ? AND f.user_id = ?`,
    )
    .bind(id, userId)
    .first<Record<string, unknown>>();
  return row ? mapFile(row) : null;
}

export interface NewFileRow {
  id: string;
  user_id: string;
  name: string;
  original_name: string;
  kind: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  storage_key: string;
  thumbnail_key: string | null;
  has_thumbnail: boolean;
  upload_status: "pending";
  upload_id: string | null;
  part_size: number | null;
  fingerprint: string | null;
  taken_at?: string | null;
}

/** Reserves the metadata row before any bytes are uploaded. */
export async function dbInsertFile(db: D1Database, file: NewFileRow) {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO files (
         id, user_id, album_id, name, original_name, kind, mime_type,
         size_bytes, width, height, duration_seconds, storage_key,
         thumbnail_key, has_thumbnail, upload_status, upload_id, part_size,
         fingerprint, is_favorite, taken_at, uploaded_at, deleted_at,
         created_at, updated_at
       ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, NULL, NULL, ?, ?)`,
    )
    .bind(
      file.id,
      file.user_id,
      file.name,
      file.original_name,
      file.kind,
      file.mime_type,
      file.size_bytes,
      file.width,
      file.height,
      file.duration_seconds,
      file.storage_key,
      file.thumbnail_key,
      file.has_thumbnail ? 1 : 0,
      file.upload_status,
      file.upload_id,
      file.part_size,
      file.fingerprint,
      file.taken_at ?? null,
      now,
      now,
    )
    .run();
}

export async function dbFindByHash(
  db: D1Database,
  userId: string,
  fingerprint: string,
): Promise<MediaFile | null> {
  const row = await db
    .prepare(
      `SELECT ${FILE_COLUMNS}
         FROM files f
         LEFT JOIN albums a ON a.id = f.album_id
        WHERE f.user_id = ? AND f.fingerprint = ?
          AND f.deleted_at IS NULL AND f.upload_status = 'ready'
        LIMIT 1`,
    )
    .bind(userId, fingerprint)
    .first<Record<string, unknown>>();
  return row ? mapFile(row) : null;
}

export async function dbUpdateFiles(
  db: D1Database,
  userId: string,
  ids: string[],
  patch: {
    is_favorite?: boolean;
    album_id?: string | null;
    name?: string;
    deleted_at?: string | null;
  },
): Promise<MediaFile[]> {
  if (ids.length === 0) return [];

  const sets: string[] = [];
  const values: unknown[] = [];
  if (patch.is_favorite !== undefined) {
    sets.push("is_favorite = ?");
    values.push(patch.is_favorite ? 1 : 0);
  }
  if (patch.album_id !== undefined) {
    sets.push("album_id = ?");
    values.push(patch.album_id);
  }
  if (patch.name !== undefined) {
    sets.push("name = ?");
    values.push(patch.name);
  }
  if (patch.deleted_at !== undefined) {
    sets.push("deleted_at = ?");
    values.push(patch.deleted_at);
  }
  if (sets.length === 0) return [];
  sets.push("updated_at = ?");
  values.push(new Date().toISOString());

  const placeholders = ids.map(() => "?").join(", ");
  const { results } = await db
    .prepare(
      `UPDATE files SET ${sets.join(", ")}
        WHERE id IN (${placeholders}) AND user_id = ?
        RETURNING id`,
    )
    .bind(...values, ...ids, userId)
    .all<{ id: string }>();

  const updatedIds = (results ?? []).map((row) => row.id);
  if (updatedIds.length === 0) return [];

  const listed = await db
    .prepare(
      `SELECT ${FILE_COLUMNS}
         FROM files f
         LEFT JOIN albums a ON a.id = f.album_id
        WHERE f.id IN (${updatedIds.map(() => "?").join(", ")})
          AND f.user_id = ?`,
    )
    .bind(...updatedIds, userId)
    .all<Record<string, unknown>>();

  return (listed.results ?? []).map(mapFile);
}

/** Returns the R2 keys for trashed rows, then deletes those rows. */
export async function dbDeleteFilesPermanently(
  db: D1Database,
  userId: string,
  ids: string[],
) {
  if (ids.length === 0) return [];

  const placeholders = ids.map(() => "?").join(", ");
  const { results } = await db
    .prepare(
      `SELECT id, storage_key, thumbnail_key
         FROM files
        WHERE id IN (${placeholders}) AND user_id = ?
          AND deleted_at IS NOT NULL`,
    )
    .bind(...ids, userId)
    .all<{ id: string; storage_key: string; thumbnail_key: string | null }>();

  const rows = results ?? [];
  if (rows.length === 0) return [];

  await db
    .prepare(
      `DELETE FROM files
        WHERE id IN (${rows.map(() => "?").join(", ")}) AND user_id = ?`,
    )
    .bind(...rows.map((row) => row.id), userId)
    .run();

  return rows;
}

export interface StorageRow {
  id: string;
  storage_key: string;
  thumbnail_key: string | null;
  name: string;
  deleted_at: string | null;
}

/** Narrow read for signed-URL routes; scoped to the owner. */
export async function dbGetStorageRow(
  db: D1Database,
  userId: string,
  id: string,
): Promise<StorageRow | null> {
  const row = await db
    .prepare(
      `SELECT id, storage_key, thumbnail_key, name, deleted_at
         FROM files WHERE id = ? AND user_id = ?`,
    )
    .bind(id, userId)
    .first<StorageRow>();
  return row ?? null;
}

export async function dbGetStorageRows(
  db: D1Database,
  userId: string,
  ids: string[],
): Promise<StorageRow[]> {
  if (ids.length === 0) return [];
  const { results } = await db
    .prepare(
      `SELECT id, storage_key, thumbnail_key, name, deleted_at
         FROM files
        WHERE id IN (${ids.map(() => "?").join(", ")}) AND user_id = ?`,
    )
    .bind(...ids, userId)
    .all<StorageRow>();
  return results ?? [];
}

/** Flips a verified upload to `ready`. Returns false if nothing changed. */
export async function dbMarkUploadReady(
  db: D1Database,
  userId: string,
  fileId: string,
): Promise<boolean> {
  const now = new Date().toISOString();
  const { meta } = await db
    .prepare(
      `UPDATE files
          SET upload_status = 'ready', uploaded_at = ?, verified_at = ?,
              upload_id = NULL, updated_at = ?
        WHERE id = ? AND user_id = ? AND upload_status = 'pending'`,
    )
    .bind(now, now, now, fileId, userId)
    .run();
  return Number(meta?.changes ?? 0) > 0;
}

export async function dbDeletePendingUpload(
  db: D1Database,
  userId: string,
  fileId: string,
): Promise<void> {
  await db
    .prepare(
      `DELETE FROM files
        WHERE id = ? AND user_id = ? AND upload_status = 'pending'`,
    )
    .bind(fileId, userId)
    .run();
}
