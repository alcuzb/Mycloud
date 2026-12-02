"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LibraryView } from "@/components/media/library-view";
import { formatCount } from "@/lib/format";
import type { Album } from "@/lib/types";

export default function AlbumPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [album, setAlbum] = useState<Album | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/albums", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { albums: Album[] };
        if (cancelled) return;
        const found = data.albums.find((a) => a.id === id) ?? null;
        setAlbum(found);
        setMissing(!found);
      } catch {
        if (!cancelled) setMissing(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!id) return null;

  return (
    <div>
      <Link
        href="/albums"
        className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] text-muted transition hover:text-ink"
      >
        <ArrowLeft className="size-3.5" />
        All albums
      </Link>

      <LibraryView
        params={{ albumId: id }}
        heading={album?.name ?? "Album"}
        description={
          album
            ? `${formatCount(album.fileCount)} file${album.fileCount === 1 ? "" : "s"} in this album`
            : missing
              ? "This album no longer exists."
              : "Loading album…"
        }
        emptyTitle="This album is empty"
        emptyDescription="Select photos or videos in your library and use the Album action to add them here."
        albumId={id}
      />
    </div>
  );
}
