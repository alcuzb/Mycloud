import type { Album, FileKind, MediaFile } from "@/lib/types";
import { STORAGE_QUOTA_BYTES } from "@/lib/env";

/**
 * Demo workspace.
 *
 * This exists so the interface can be reviewed before a D1 database is bound.
 * It is an in-memory sample library — it explicitly does NOT accept uploads
 * and never claims that a file was stored.
 */

interface DemoFile extends MediaFile {
  storageKey: string;
  thumbKey: string | null;
  fingerprint: string;
}

interface DemoState {
  files: DemoFile[];
  albums: Album[];
}

const globalKey = Symbol.for("mycloud.demo.state");

function makeState(): DemoState {
  const now = Date.now();
  const albums: Album[] = [
    "Personal",
    "Family",
    "Travel",
    "Memories",
    "Gaming",
    "Important",
  ].map((name, i) => ({
    id: `album-${i + 1}`,
    name,
    description: null,
    coverFileId: null,
    fileCount: 0,
    sizeBytes: 0,
    createdAt: new Date(now - (40 - i) * 864e5).toISOString(),
  }));

  const photoTitles = [
    "Coastal drive", "Alpine morning", "City lights", "Rooftop dusk",
    "Harbour walk", "Desert road", "Quiet forest", "Blue hour",
    "Sunday market", "Old town", "Long exposure", "Golden field",
    "Misty lake", "Studio light", "Street portrait", "Sunset ridge",
  ];
  const videoTitles = [
    "Family dinner", "Road trip", "Waves at dawn", "Birthday clip",
    "Mountain hike", "Concert night", "Skate session", "Rain on glass",
  ];

  const files: DemoFile[] = [];
  let seed = 7;

  const push = (
    kind: FileKind,
    title: string,
    index: number,
    ageDays: number,
    albumIdx: number | null,
  ) => {
    seed = (seed * 9301 + 49297) % 233280;
    const jitter = seed / 233280;
    const isPhoto = kind === "photo";
    const size = isPhoto
      ? Math.round(2.4e6 + jitter * 5.2e6)
      : Math.round(48e6 + jitter * 340e6);
    const id = `${kind === "photo" ? "p" : "v"}${String(index).padStart(5, "0")}`;
    const uploaded = new Date(now - ageDays * 864e5 - Math.round(jitter * 6e7));
    files.push({
      id,
      name: `${title.toLowerCase().replace(/\s+/g, "-")}-${String(index).padStart(2, "0")}.${isPhoto ? "jpg" : "mp4"}`,
      originalName: `${title}.${isPhoto ? "JPG" : "MP4"}`,
      kind,
      mimeType: isPhoto ? "image/jpeg" : "video/mp4",
      sizeBytes: size,
      width: isPhoto ? 4032 : 1920,
      height: isPhoto ? 3024 : 1080,
      durationSeconds: isPhoto ? null : Math.round(18 + jitter * 260),
      albumId: albumIdx == null ? null : albums[albumIdx]!.id,
      albumName: albumIdx == null ? null : albums[albumIdx]!.name,
      isFavorite: jitter > 0.82,
      hasThumbnail: true,
      uploadedAt: uploaded.toISOString(),
      takenAt: uploaded.toISOString(),
      deletedAt: null,
      createdAt: uploaded.toISOString(),
      storageKey: `originals/demo/${id}`,
      thumbKey: `thumbs/demo/${id}`,
      fingerprint: `demo-${id}`,
    });
  };

  for (let i = 0; i < 68; i++) {
    push(
      "photo",
      photoTitles[i % photoTitles.length]!,
      i + 1,
      Math.floor(i * 1.7),
      i % 7 === 0 ? null : i % albums.length,
    );
  }
  for (let i = 0; i < 22; i++) {
    push(
      "video",
      videoTitles[i % videoTitles.length]!,
      i + 1,
      Math.floor(i * 3.4),
      i % 5 === 0 ? null : i % albums.length,
    );
  }

  // A few soft-deleted items so Trash is meaningful.
  for (const f of files.slice(0, 4)) {
    f.deletedAt = new Date(now - 3 * 864e5).toISOString();
  }

  for (const album of albums) {
    const members = files.filter((f) => f.albumId === album.id && !f.deletedAt);
    album.fileCount = members.length;
    album.sizeBytes = members.reduce((s, f) => s + f.sizeBytes, 0);
    album.coverFileId = members[0]?.id ?? null;
  }

  return { files, albums };
}

function state(): DemoState {
  const holder = globalThis as unknown as Record<symbol, DemoState | undefined>;
  if (!holder[globalKey]) holder[globalKey] = makeState();
  return holder[globalKey]!;
}

export function demoFiles(): DemoFile[] {
  return state().files;
}

export function demoAlbums(): Album[] {
  return state().albums;
}

export function demoAllFiles(): MediaFile[] {
  return state().files.map(strip);
}

export function demoQuota(): number {
  return STORAGE_QUOTA_BYTES;
}

export function strip(f: DemoFile): MediaFile {
  const { storageKey, thumbKey, fingerprint, ...rest } = f;
  void storageKey;
  void thumbKey;
  void fingerprint;
  return rest;
}

export function demoReset() {
  const holder = globalThis as unknown as Record<symbol, DemoState | undefined>;
  holder[globalKey] = makeState();
}
