"use client";

import { useCallback, useEffect, useState } from "react";
import { FolderPlus, RefreshCw } from "lucide-react";
import { AlbumGrid } from "@/components/albums/album-grid";
import { AlbumFormDialog } from "@/components/albums/album-dialogs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/card";
import type { Album, MediaFile, SignedAsset } from "@/lib/types";

export default function AlbumsPage() {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [covers, setCovers] = useState<Record<string, SignedAsset>>({});
  const [coverFiles, setCoverFiles] = useState<Record<string, MediaFile>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/albums", { cache: "no-store" });
      const data = (await res.json()) as { albums?: Album[]; error?: string };
      if (!res.ok || !data.albums) throw new Error(data.error ?? "Could not load albums");
      setAlbums(data.albums);

      const coverIds = data.albums
        .map((a) => a.coverFileId)
        .filter((id): id is string => Boolean(id));

      if (coverIds.length > 0) {
        const [signRes, filesRes] = await Promise.all([
          fetch("/api/files/sign", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ids: coverIds }),
          }),
          Promise.resolve(null),
        ]);
        if (signRes.ok) {
          const signed = (await signRes.json()) as {
            assets: Record<string, SignedAsset>;
          };
          setCovers(signed.assets);
        }
        // Cover file records come from the album's own first page.
        const nextCoverFiles: Record<string, MediaFile> = {};
        await Promise.all(
          data.albums
            .filter((a) => a.coverFileId)
            .map(async (album) => {
              const r = await fetch(
                `/api/files?album=${album.id}&limit=1&sort=newest`,
                { cache: "no-store" },
              );
              if (!r.ok) return;
              const page = (await r.json()) as { items: MediaFile[] };
              const file = page.items[0];
              if (file) nextCoverFiles[file.id] = file;
            }),
        );
        void filesRes;
        setCoverFiles(nextCoverFiles);
      } else {
        setCovers({});
        setCoverFiles({});
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load albums");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(name: string) {
    const res = await fetch("/api/albums", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new Error(data.error ?? "Could not create the album");
    await load();
  }

  return (
    <div>
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink sm:text-[26px]">
            Albums
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Curated collections — files stay in one place, never duplicated.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} icon={<FolderPlus className="size-4" />}>
          New album
        </Button>
      </header>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/3] rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          icon={<RefreshCw className="size-5" />}
          title="Couldn't load albums"
          description={error}
          action={
            <Button variant="secondary" onClick={() => void load()}>
              Try again
            </Button>
          }
        />
      ) : (
        <AlbumGrid
          albums={albums}
          covers={covers}
          coverFiles={coverFiles}
          onChanged={() => void load()}
        />
      )}

      <AlbumFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={create}
        title="Create album"
        submitLabel="Create album"
      />
    </div>
  );
}
