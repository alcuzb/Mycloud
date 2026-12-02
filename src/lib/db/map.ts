import type { Album, MediaFile, SortKey } from "@/lib/types";

/** Columns selected for the public file shape (aliases resolved in SQL). */
export const FILE_COLUMNS = [
  "f.id",
  "f.name",
  "f.original_name",
  "f.kind",
  "f.mime_type",
  "f.size_bytes",
  "f.width",
  "f.height",
  "f.duration_seconds",
  "f.album_id",
  "f.is_favorite",
  "f.has_thumbnail",
  "f.uploaded_at",
  "f.taken_at",
  "f.deleted_at",
  "f.created_at",
  "a.name AS album_name",
].join(", ");

type Row = Record<string, unknown>;

export function mapFile(row: Row): MediaFile {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    originalName: String(row.original_name ?? row.name ?? ""),
    kind: (row.kind as MediaFile["kind"]) ?? "other",
    mimeType: String(row.mime_type ?? "application/octet-stream"),
    sizeBytes: Number(row.size_bytes ?? 0),
    width: row.width == null ? null : Number(row.width),
    height: row.height == null ? null : Number(row.height),
    durationSeconds:
      row.duration_seconds == null ? null : Number(row.duration_seconds),
    albumId: row.album_id ? String(row.album_id) : null,
    albumName: row.album_name ? String(row.album_name) : null,
    isFavorite: Boolean(row.is_favorite),
    hasThumbnail: Boolean(row.has_thumbnail),
    uploadedAt: (row.uploaded_at as string | null) ?? null,
    takenAt: (row.taken_at as string | null) ?? null,
    deletedAt: (row.deleted_at as string | null) ?? null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapAlbum(row: Row): Album {
  return {
    id: String(row.id),
    name: String(row.name),
    description: (row.description as string | null) ?? null,
    coverFileId: row.cover_file_id ? String(row.cover_file_id) : null,
    fileCount: Number(row.file_count ?? 0),
    sizeBytes: Number(row.size_bytes ?? 0),
    createdAt: String(row.created_at),
  };
}

export const SORT_COLUMN: Record<SortKey, string> = {
  newest: "uploaded_at",
  oldest: "uploaded_at",
  largest: "size_bytes",
  smallest: "size_bytes",
  name: "name",
};

export function sortDirection(sort: SortKey): "asc" | "desc" {
  return sort === "oldest" || sort === "smallest" || sort === "name"
    ? "asc"
    : "desc";
}

export interface CursorValue {
  value: string | number;
  id: string;
}

/** base64url without Node's Buffer — runs in Workers and in Node. */
function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeCursor(value: string | number, id: string): string {
  return toBase64Url(JSON.stringify({ v: value, i: id }));
}

export function decodeCursor(
  cursor: string | null | undefined,
): CursorValue | null {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(cursor)) as {
      v?: unknown;
      i?: unknown;
    };
    if (parsed.v === undefined || typeof parsed.i !== "string") return null;
    return { value: parsed.v as string | number, id: parsed.i };
  } catch {
    return null;
  }
}

export function cursorFor(file: MediaFile, sort: SortKey): string | null {
  if (sort === "name") return encodeCursor(file.name, file.id);
  if (sort === "largest" || sort === "smallest")
    return encodeCursor(file.sizeBytes, file.id);
  const stamp = file.uploadedAt ?? file.createdAt;
  return encodeCursor(stamp, file.id);
}
