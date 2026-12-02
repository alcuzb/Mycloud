"use client";

import { useState } from "react";
import Link from "next/link";
import { FolderOpen, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { MediaThumb } from "@/components/media/media-thumb";
import { ConfirmDialog } from "@/components/media/confirm-dialog";
import { AlbumFormDialog } from "@/components/albums/album-dialogs";
import { formatBytes, formatCount } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Album, SignedAsset } from "@/lib/types";
import type { MediaFile } from "@/lib/types";

export function AlbumGrid({
  albums,
  covers,
  coverFiles,
  onChanged,
}: {
  albums: Album[];
  covers: Record<string, SignedAsset>;
  coverFiles: Record<string, MediaFile>;
  onChanged: () => void;
}) {
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<Album | null>(null);
  const [deleting, setDeleting] = useState<Album | null>(null);
  const [busy, setBusy] = useState(false);

  async function rename(name: string) {
    if (!renaming) return;
    const res = await fetch(`/api/albums/${renaming.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new Error(data.error ?? "Could not rename the album");
    onChanged();
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/albums/${deleting.id}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not delete the album");
      setDeleting(null);
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  if (albums.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center">
        <FolderOpen className="mx-auto size-6 text-faint" />
        <p className="mt-3 text-[14px] font-medium text-ink">No albums yet</p>
        <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted">
          Create albums like Travel, Family or Important. Albums organise files
          without copying or deleting the originals.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {albums.map((album) => {
          const coverFile = album.coverFileId
            ? coverFiles[album.coverFileId]
            : undefined;
          const coverAsset = album.coverFileId
            ? covers[album.coverFileId]
            : undefined;

          return (
            <div
              key={album.id}
              className="group relative overflow-hidden rounded-2xl border border-line bg-surface transition hover:border-line-strong"
            >
              <Link href={`/albums/${album.id}`} className="block">
                <div className="relative aspect-[4/3] overflow-hidden">
                  {coverFile ? (
                    <MediaThumb
                      file={coverFile}
                      src={coverAsset?.thumbUrl ?? null}
                      showIcon={false}
                      className="tile-hover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-surface-2">
                      <FolderOpen className="size-6 text-faint" />
                    </div>
                  )}
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3">
                    <p className="truncate text-[13px] font-medium text-white">
                      {album.name}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-white/65">
                      {formatCount(album.fileCount)} file
                      {album.fileCount === 1 ? "" : "s"} ·{" "}
                      {formatBytes(album.sizeBytes)}
                    </p>
                  </div>
                </div>
              </Link>

              <div className="absolute right-2 top-2">
                <button
                  onClick={() => setMenuFor(menuFor === album.id ? null : album.id)}
                  aria-label="Album options"
                  className={cn(
                    "rounded-md bg-black/35 p-1.5 text-white/85 backdrop-blur-sm transition hover:bg-black/55",
                    menuFor === album.id ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
                  )}
                >
                  <MoreHorizontal className="size-4" />
                </button>
                {menuFor === album.id ? (
                  <>
                    <button
                      className="fixed inset-0 z-10 cursor-default"
                      onClick={() => setMenuFor(null)}
                      aria-label="Close menu"
                      tabIndex={-1}
                    />
                    <div className="absolute right-0 top-9 z-20 w-40 animate-scale-in overflow-hidden rounded-xl border border-line bg-surface-2 py-1 shadow-2xl">
                      <button
                        onClick={() => {
                          setMenuFor(null);
                          setRenaming(album);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] text-ink-soft transition hover:bg-surface-3"
                      >
                        <Pencil className="size-3.5" /> Rename
                      </button>
                      <button
                        onClick={() => {
                          setMenuFor(null);
                          setDeleting(album);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] text-danger transition hover:bg-danger/10"
                      >
                        <Trash2 className="size-3.5" /> Delete album
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <AlbumFormDialog
        open={renaming !== null}
        onClose={() => setRenaming(null)}
        onSubmit={rename}
        initialName={renaming?.name ?? ""}
        title="Rename album"
        submitLabel="Save name"
      />

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        busy={busy}
        title={`Delete “${deleting?.name ?? ""}”?`}
        description="Only the album is removed. Every photo and video inside stays in your library as Unsorted."
        confirmLabel="Delete album"
      />
    </>
  );
}
