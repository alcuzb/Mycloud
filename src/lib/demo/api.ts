import type { Album, ListOptions, ListResult, SortKey, UsageStats } from "@/lib/types";
import {
  demoAlbums,
  demoFiles,
  demoQuota,
  strip,
} from "@/lib/demo/store";
import { cursorFor, decodeCursor } from "@/lib/db/map";

const DEFAULT_LIMIT = 60;
const MAX_LIMIT = 120;

export function demoListFiles(opts: ListOptions): ListResult {
  const limit = Math.min(Math.max(opts.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
  const sort: SortKey = opts.sort ?? "newest";
  const cursor = decodeCursor(opts.cursor);

  let rows = demoFiles().filter((f) =>
    opts.trash ? f.deletedAt !== null : f.deletedAt === null,
  );

  if (opts.kind && opts.kind !== "all") rows = rows.filter((f) => f.kind === opts.kind);
  if (opts.albumId) rows = rows.filter((f) => f.albumId === opts.albumId);
  if (opts.favoritesOnly) rows = rows.filter((f) => f.isFavorite);
  if (opts.query) {
    const term = opts.query.toLowerCase();
    rows = rows.filter((f) => f.name.toLowerCase().includes(term));
  }

  const valueOf = (f: (typeof rows)[number]) => {
    if (sort === "name") return f.name.toLowerCase();
    if (sort === "largest" || sort === "smallest") return f.sizeBytes;
    return new Date(f.uploadedAt ?? f.createdAt).getTime();
  };
  const dir = sort === "oldest" || sort === "smallest" || sort === "name" ? 1 : -1;

  rows.sort((a, b) => {
    const av = valueOf(a);
    const bv = valueOf(b);
    if (av === bv) return a.id.localeCompare(b.id) * dir;
    return (av > bv ? 1 : -1) * dir;
  });

  const total = rows.length;

  if (cursor) {
    const idx = rows.findIndex((f) => f.id === cursor.id);
    if (idx >= 0) rows = rows.slice(idx + 1);
    else {
      const threshold = cursor.value;
      rows = rows.filter((f) => {
        const v = valueOf(f);
        return dir === 1 ? v > threshold : v < threshold;
      });
    }
  }

  const page = rows.slice(0, limit);
  const nextCursor =
    rows.length > limit && page.length > 0
      ? cursorFor(strip(page[page.length - 1]!), sort)
      : null;

  return { items: page.map(strip), nextCursor, total };
}

export function demoStats(): UsageStats {
  const rows = demoFiles();
  const active = rows.filter((f) => !f.deletedAt);
  const photos = active.filter((f) => f.kind === "photo");
  const videos = active.filter((f) => f.kind === "video");

  const series: { label: string; photos: number; videos: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const label = d.toLocaleDateString("en-US", { month: "short" });
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const inMonth = active.filter((f) => {
      const u = new Date(f.uploadedAt ?? f.createdAt);
      return `${u.getFullYear()}-${u.getMonth()}` === key;
    });
    series.push({
      label,
      photos: inMonth.filter((f) => f.kind === "photo").reduce((s, f) => s + f.sizeBytes, 0),
      videos: inMonth.filter((f) => f.kind === "video").reduce((s, f) => s + f.sizeBytes, 0),
    });
  }

  return {
    totalFiles: active.length,
    photoCount: photos.length,
    videoCount: videos.length,
    trashCount: rows.filter((f) => f.deletedAt).length,
    favoriteCount: active.filter((f) => f.isFavorite).length,
    usedBytes: active.reduce((s, f) => s + f.sizeBytes, 0),
    photoBytes: photos.reduce((s, f) => s + f.sizeBytes, 0),
    videoBytes: videos.reduce((s, f) => s + f.sizeBytes, 0),
    trashBytes: rows
      .filter((f) => f.deletedAt)
      .reduce((s, f) => s + f.sizeBytes, 0),
    quotaBytes: demoQuota(),
    albumCount: demoAlbums().length,
    recent: [...active]
      .sort(
        (a, b) =>
          new Date(b.uploadedAt ?? b.createdAt).getTime() -
          new Date(a.uploadedAt ?? a.createdAt).getTime(),
      )
      .slice(0, 8)
      .map(strip),
    series,
    seriesGranularity: "month",
  };
}

export function demoAlbumList(): Album[] {
  return demoAlbums();
}
