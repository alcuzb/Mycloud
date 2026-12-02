export type FileKind = "photo" | "video" | "other";
export type UploadStatus = "pending" | "uploading" | "ready" | "failed";

export interface MediaFile {
  id: string;
  name: string;
  originalName: string;
  kind: FileKind;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  albumId: string | null;
  albumName: string | null;
  isFavorite: boolean;
  hasThumbnail: boolean;
  uploadedAt: string | null;
  takenAt: string | null;
  deletedAt: string | null;
  createdAt: string;
}

export interface Album {
  id: string;
  name: string;
  description: string | null;
  coverFileId: string | null;
  fileCount: number;
  sizeBytes: number;
  createdAt: string;
}

export type SortKey =
  | "newest"
  | "oldest"
  | "largest"
  | "smallest"
  | "name";

export interface ListOptions {
  kind?: FileKind | "all";
  albumId?: string | null;
  query?: string;
  sort?: SortKey;
  favoritesOnly?: boolean;
  trash?: boolean;
  cursor?: string | null;
  limit?: number;
}

export interface ListResult {
  items: MediaFile[];
  nextCursor: string | null;
  total: number;
}

export interface UsagePoint {
  label: string;
  photos: number;
  videos: number;
}

export interface UsageStats {
  totalFiles: number;
  photoCount: number;
  videoCount: number;
  trashCount: number;
  favoriteCount: number;
  usedBytes: number;
  photoBytes: number;
  videoBytes: number;
  trashBytes: number;
  quotaBytes: number;
  albumCount: number;
  recent: MediaFile[];
  series: UsagePoint[];
  seriesGranularity: "day" | "month";
}

export interface SignedAsset {
  viewUrl: string | null;
  thumbUrl: string | null;
  downloadUrl: string | null;
}

export interface Profile {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export interface ApiError {
  error: string;
}
