import { newId, type D1Database } from "@/lib/db/client";
import { mapAlbum, mapFile, FILE_COLUMNS } from "@/lib/db/map";
import { STORAGE_QUOTA_BYTES } from "@/lib/env";
import type { Album, UsagePoint, UsageStats } from "@/lib/types";

const ALBUM_COLUMNS = `
  a.id, a.name, a.description, a.cover_file_id, a.created_at,
  (SELECT COUNT(*) FROM files f
    WHERE f.album_id = a.id AND f.deleted_at IS NULL
      AND f.upload_status = 'ready') AS file_count,
  (SELECT COALESCE(SUM(f.size_bytes), 0) FROM files f
    WHERE f.album_id = a.id AND f.deleted_at IS NULL
      AND f.upload_status = 'ready') AS size_bytes
`;

export async function dbListAlbums(
  db: D1Database,
  userId: string,
): Promise<Album[]> {
  const { results } = await db
    .prepare(
      `SELECT ${ALBUM_COLUMNS} FROM albums a
        WHERE a.user_id = ? ORDER BY a.created_at ASC`,
    )
    .bind(userId)
    .all<Record<string, unknown>>();
  return (results ?? []).map(mapAlbum);
}

export async function dbCreateAlbum(
  db: D1Database,
  userId: string,
  name: string,
  description: string | null,
): Promise<Album> {
  const id = newId();
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO albums (id, user_id, name, description, cover_file_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, NULL, ?, ?)`,
    )
    .bind(id, userId, name, description, now, now)
    .run();

  return {
    id,
    name,
    description,
    coverFileId: null,
    fileCount: 0,
    sizeBytes: 0,
    createdAt: now,
  };
}

export async function dbUpdateAlbum(
  db: D1Database,
  userId: string,
  albumId: string,
  patch: { name?: string; description?: string | null; coverFileId?: string | null },
) {
  const sets: string[] = [];
  const values: unknown[] = [];
  if (patch.name !== undefined) {
    sets.push("name = ?");
    values.push(patch.name);
  }
  if (patch.description !== undefined) {
    sets.push("description = ?");
    values.push(patch.description);
  }
  if (patch.coverFileId !== undefined) {
    sets.push("cover_file_id = ?");
    values.push(patch.coverFileId);
  }
  if (sets.length === 0) return;
  sets.push("updated_at = ?");
  values.push(new Date().toISOString());

  await db
    .prepare(
      `UPDATE albums SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`,
    )
    .bind(...values, albumId, userId)
    .run();
}

/** Files are kept: detach them first, then remove the album. */
export async function dbDeleteAlbum(
  db: D1Database,
  userId: string,
  albumId: string,
) {
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE files SET album_id = NULL, updated_at = ?
        WHERE album_id = ? AND user_id = ?`,
    )
    .bind(now, albumId, userId)
    .run();
  await db
    .prepare(`DELETE FROM albums WHERE id = ? AND user_id = ?`)
    .bind(albumId, userId)
    .run();
}

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function dbStats(
  db: D1Database,
  userId: string,
): Promise<UsageStats> {
  const totals = await db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN deleted_at IS NULL AND upload_status = 'ready' THEN 1 ELSE 0 END), 0) AS total_files,
         COALESCE(SUM(CASE WHEN deleted_at IS NULL AND upload_status = 'ready' AND kind = 'photo' THEN 1 ELSE 0 END), 0) AS photo_count,
         COALESCE(SUM(CASE WHEN deleted_at IS NULL AND upload_status = 'ready' AND kind = 'video' THEN 1 ELSE 0 END), 0) AS video_count,
         COALESCE(SUM(CASE WHEN deleted_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS trash_count,
         COALESCE(SUM(CASE WHEN deleted_at IS NULL AND upload_status = 'ready' AND is_favorite = 1 THEN 1 ELSE 0 END), 0) AS favorite_count,
         COALESCE(SUM(CASE WHEN deleted_at IS NULL AND upload_status = 'ready' THEN size_bytes ELSE 0 END), 0) AS used_bytes,
         COALESCE(SUM(CASE WHEN deleted_at IS NULL AND upload_status = 'ready' AND kind = 'photo' THEN size_bytes ELSE 0 END), 0) AS photo_bytes,
         COALESCE(SUM(CASE WHEN deleted_at IS NULL AND upload_status = 'ready' AND kind = 'video' THEN size_bytes ELSE 0 END), 0) AS video_bytes,
         COALESCE(SUM(CASE WHEN deleted_at IS NOT NULL THEN size_bytes ELSE 0 END), 0) AS trash_bytes
       FROM files WHERE user_id = ?`,
    )
    .bind(userId)
    .first<Record<string, unknown>>();

  const albumCount = await db
    .prepare(`SELECT COUNT(*) AS n FROM albums WHERE user_id = ?`)
    .bind(userId)
    .first<{ n: number }>();

  const quota = await db
    .prepare(`SELECT storage_quota_bytes AS q FROM users WHERE id = ?`)
    .bind(userId)
    .first<{ q: number }>();

  // Activity series: the last 14 days, bucketed in SQL then labelled in JS so
  // the chart always renders exactly 14 points (even with no uploads).
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 13);

  const { results: buckets } = await db
    .prepare(
      `SELECT substr(uploaded_at, 1, 10) AS day, kind,
              COALESCE(SUM(size_bytes), 0) AS bytes
         FROM files
        WHERE user_id = ? AND deleted_at IS NULL AND upload_status = 'ready'
          AND uploaded_at >= ?
        GROUP BY day, kind`,
    )
    .bind(userId, start.toISOString())
    .all<{ day: string; kind: string; bytes: number }>();

  const byDay = new Map<string, { photos: number; videos: number }>();
  for (const row of buckets ?? []) {
    const entry = byDay.get(row.day) ?? { photos: 0, videos: 0 };
    if (row.kind === "photo") entry.photos += Number(row.bytes);
    if (row.kind === "video") entry.videos += Number(row.bytes);
    byDay.set(row.day, entry);
  }

  const series: UsagePoint[] = [];
  for (let i = 0; i < 14; i += 1) {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + i);
    const key = dayKey(day);
    const bucket = byDay.get(key) ?? { photos: 0, videos: 0 };
    series.push({
      label: `${MONTHS[day.getUTCMonth()]} ${String(day.getUTCDate()).padStart(2, "0")}`,
      photos: bucket.photos,
      videos: bucket.videos,
    });
  }

  const { results: recentRows } = await db
    .prepare(
      `SELECT ${FILE_COLUMNS}
         FROM files f
         LEFT JOIN albums a ON a.id = f.album_id
        WHERE f.user_id = ? AND f.deleted_at IS NULL
          AND f.upload_status = 'ready'
        ORDER BY f.uploaded_at DESC
        LIMIT 8`,
    )
    .bind(userId)
    .all<Record<string, unknown>>();

  return {
    totalFiles: Number(totals?.total_files ?? 0),
    photoCount: Number(totals?.photo_count ?? 0),
    videoCount: Number(totals?.video_count ?? 0),
    trashCount: Number(totals?.trash_count ?? 0),
    favoriteCount: Number(totals?.favorite_count ?? 0),
    usedBytes: Number(totals?.used_bytes ?? 0),
    photoBytes: Number(totals?.photo_bytes ?? 0),
    videoBytes: Number(totals?.video_bytes ?? 0),
    trashBytes: Number(totals?.trash_bytes ?? 0),
    quotaBytes: Number(quota?.q ?? STORAGE_QUOTA_BYTES),
    albumCount: Number(albumCount?.n ?? 0),
    recent: (recentRows ?? []).map(mapFile),
    series,
    seriesGranularity: "day",
  };
}
