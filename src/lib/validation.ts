import { MAX_FILE_BYTES } from "@/lib/env";
import type { FileKind } from "@/lib/types";

const PHOTO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/gif",
  "image/avif",
  "image/tiff",
]);

const VIDEO_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-matroska",
  "video/3gpp",
  "video/x-msvideo",
  "video/mpeg",
]);

const PHOTO_EXT = new Set([
  "jpg", "jpeg", "png", "webp", "heic", "heif", "gif", "avif", "tif", "tiff",
]);
const VIDEO_EXT = new Set([
  "mp4", "mov", "webm", "mkv", "3gp", "avi", "m4v", "mpeg", "mpg",
]);

export function extensionOf(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx === -1 ? "" : name.slice(idx + 1).toLowerCase();
}

export function detectKind(mimeType: string, name: string): FileKind {
  if (PHOTO_TYPES.has(mimeType)) return "photo";
  if (VIDEO_TYPES.has(mimeType)) return "video";
  const ext = extensionOf(name);
  if (PHOTO_EXT.has(ext)) return "photo";
  if (VIDEO_EXT.has(ext)) return "video";
  return "other";
}

/**
 * Server-side gate. The client is never trusted about size or type — this runs
 * again in /api/upload/init and again on verification after the upload.
 */
export function assertUploadAllowed(
  name: string,
  mimeType: string,
  sizeBytes: number,
): { kind: FileKind; error?: string } {
  const kind = detectKind(mimeType, name);
  if (kind === "other") {
    return {
      kind,
      error: "Unsupported file type. Only photos and videos can be uploaded.",
    };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { kind, error: "File size is invalid." };
  }
  if (sizeBytes > MAX_FILE_BYTES) {
    return {
      kind,
      error: `This file is larger than the ${(MAX_FILE_BYTES / 1024 ** 3).toFixed(0)} GB per-file limit.`,
    };
  }
  return { kind };
}

/** Strip anything that could escape the storage prefix or break a key. */
export function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "file";
  const cleaned = base
    .replace(/[^\w.\-() ]+/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
  return cleaned || "file";
}
