"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowDownWideNarrow,
  CheckSquare,
  Download,
  FolderInput,
  Grid2x2,
  Grid3x3,
  Heart,
  ImageOff,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
  RefreshCw,
} from "lucide-react";
import { useLibrary, type LibraryParams } from "@/lib/hooks/use-library";
import { MediaTile, MediaTileSkeleton } from "@/components/media/media-tile";
import { PhotoViewer } from "@/components/media/photo-viewer";
import { VideoModal } from "@/components/media/video-modal";
import { ConfirmDialog } from "@/components/media/confirm-dialog";
import { MoveToAlbumDialog } from "@/components/albums/album-dialogs";
import { EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import { useUploads } from "@/components/upload/upload-provider";
import type { Album, SortKey } from "@/lib/types";

interface LibraryViewProps {
  params: LibraryParams;
  heading?: string;
  description?: string;
  emptyTitle: string;
  emptyDescription: string;
  showKindFilter?: boolean;
  albumId?: string | null;
  lockSort?: boolean;
}

const SORTS: { value: SortKey; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "largest", label: "Largest first" },
  { value: "smallest", label: "Smallest first" },
  { value: "name", label: "Name A–Z" },
];

export function LibraryView({
  params,
  heading,
  description,
  emptyTitle,
  emptyDescription,
  albumId = null,
}: LibraryViewProps) {
  const { openPicker } = useUploads();
  const [query, setQuery] = useState(params.query ?? "");
  const [debounced, setDebounced] = useState(params.query ?? "");
  const [sort, setSort] = useState<SortKey>(params.sort ?? "newest");
  const [compact, setCompact] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [moveOpen, setMoveOpen] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [confirmTrash, setConfirmTrash] = useState(false);
  const [busy, setBusy] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const trash = Boolean(params.trash);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query.trim()), 320);
    return () => window.clearTimeout(t);
  }, [query]);

  const activeParams = useMemo<LibraryParams>(
    () => ({
      ...params,
      query: debounced || undefined,
      sort,
    }),
    [params, debounced, sort],
  );

  const library = useLibrary(activeParams);
  const { items, assets, loading, loadingMore, error, nextCursor, total } = library;

  // Infinite scroll — never render 30k tiles at once.
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !nextCursor) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) library.loadMore();
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [nextCursor, library]);

  const loadAlbums = useCallback(async () => {
    try {
      const res = await fetch("/api/albums", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { albums: Album[] };
      setAlbums(data.albums);
    } catch {
      // Non-fatal: the move dialog will explain there are no albums.
    }
  }, []);

  useEffect(() => {
    void loadAlbums();
  }, [loadAlbums]);

  const selectedIds = useMemo(() => Array.from(selected), [selected]);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setSelectionMode(true);
  }

  function clearSelection() {
    setSelected(new Set());
    setSelectionMode(false);
  }

  async function mutate(ids: string[], action: string, album?: string | null) {
    const res = await fetch("/api/files/bulk", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids, action, albumId: album ?? null }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new Error(data.error ?? "The action could not be completed");
  }

  async function toggleFavorite(id: string, value: boolean) {
    library.patchItems([id], { isFavorite: value });
    try {
      await mutate([id], value ? "favorite" : "unfavorite");
    } catch {
      library.patchItems([id], { isFavorite: !value });
      toast.error("Could not update favorites");
    }
  }

  async function bulkFavorite() {
    setBusy(true);
    try {
      await mutate(selectedIds, "favorite");
      library.patchItems(selectedIds, { isFavorite: true });
      toast.success(`Added ${selectedIds.length} to favorites`);
      clearSelection();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function moveSelected(albumIdValue: string | null) {
    if (!albumIdValue) throw new Error("Choose an album to move these files into.");
    await mutate(selectedIds, "album", albumIdValue);
    const name = albums.find((a) => a.id === albumIdValue)?.name ?? "album";
    library.patchItems(selectedIds, { albumId: albumIdValue, albumName: name });
    toast.success(`Moved ${selectedIds.length} to ${name}`);
    clearSelection();
  }

  async function trashSelected() {
    setBusy(true);
    try {
      await mutate(selectedIds, "trash");
      library.removeItems(selectedIds);
      toast.success(`Moved ${selectedIds.length} to Trash`, {
        description: "Nothing is permanently deleted — restore it any time.",
      });
      setConfirmTrash(false);
      clearSelection();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function restoreSelected() {
    setBusy(true);
    try {
      await mutate(selectedIds, "restore");
      library.removeItems(selectedIds);
      toast.success(`Restored ${selectedIds.length} file${selectedIds.length === 1 ? "" : "s"}`);
      clearSelection();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function purgeSelected() {
    setBusy(true);
    try {
      await mutate(selectedIds, "purge");
      library.removeItems(selectedIds);
      toast.success(`Permanently deleted ${selectedIds.length} file${selectedIds.length === 1 ? "" : "s"}`);
      setConfirmPurge(false);
      clearSelection();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function download(ids: string[]) {
    if (ids.length === 1) {
      window.location.href = `/api/files/${ids[0]}/download`;
      return;
    }
    try {
      const res = await fetch("/api/files/download-links", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const data = (await res.json()) as { urls?: string[]; error?: string };
      if (!res.ok || !data.urls) throw new Error(data.error ?? "Download failed");
      data.urls.forEach((url, i) => {
        window.setTimeout(() => window.open(url, "_blank", "noopener"), i * 700);
      });
      toast.message(`Opening ${data.urls.length} downloads`, {
        description: "Your browser will ask where to save each file.",
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Download failed");
    }
  }

  const viewerFile = viewerIndex !== null ? items[viewerIndex] : null;
  const gridClass = compact
    ? "grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8"
    : "grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6";

  return (
    <div>
      {(heading || description) && (
        <header className="mb-5">
          {heading ? (
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink sm:text-[26px]">
              {heading}
            </h1>
          ) : null}
          {description ? (
            <p className="mt-1 text-[13px] text-muted">{description}</p>
          ) : null}
        </header>
      )}

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by filename"
            aria-label="Search by filename"
            className="h-9 w-full rounded-lg border border-line bg-surface-2 pl-9 pr-3 text-[13px] text-ink placeholder:text-faint transition hover:border-line-strong focus:border-accent/50 focus:outline-none focus:ring-4 focus:ring-accent/10"
          />
          {query ? (
            <button
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-faint hover:text-ink"
            >
              <X className="size-3" />
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="Sort files"
            className="w-[150px]"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>

          <button
            onClick={() => setCompact((v) => !v)}
            aria-label={compact ? "Comfortable grid" : "Compact grid"}
            title={compact ? "Comfortable grid" : "Compact grid"}
            className="hidden h-9 items-center justify-center rounded-lg border border-line bg-surface-2 px-2.5 text-muted transition hover:border-line-strong hover:text-ink sm:flex"
          >
            {compact ? <Grid2x2 className="size-4" /> : <Grid3x3 className="size-4" />}
          </button>

          <button
            onClick={() => {
              if (selectionMode) clearSelection();
              else setSelectionMode(true);
            }}
            className={cn(
              "flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] transition",
              selectionMode
                ? "border-accent/40 bg-accent/10 text-accent"
                : "border-line bg-surface-2 text-muted hover:border-line-strong hover:text-ink",
            )}
          >
            <CheckSquare className="size-3.5" />
            <span className="hidden sm:inline">
              {selectionMode ? "Done" : "Select"}
            </span>
          </button>
        </div>

        <div className="ml-auto hidden items-center gap-2 text-[11.5px] tabular-nums text-faint sm:flex">
          {loading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <>
              <ArrowDownWideNarrow className="size-3.5" />
              {formatCount(total)} file{total === 1 ? "" : "s"}
            </>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className={cn("grid", gridClass)}>
          {Array.from({ length: 18 }).map((_, i) => (
            <MediaTileSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          icon={<RefreshCw className="size-5" />}
          title="Couldn't load your library"
          description={error}
          action={
            <Button variant="secondary" onClick={library.refresh}>
              Try again
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={trash ? <Trash2 className="size-5" /> : <ImageOff className="size-5" />}
          title={debounced ? "No matches" : emptyTitle}
          description={
            debounced
              ? `Nothing matched “${debounced}”. Try a shorter or different term.`
              : emptyDescription
          }
          action={
            debounced ? (
              <Button variant="secondary" onClick={() => setQuery("")}>
                Clear search
              </Button>
            ) : trash ? undefined : (
              <Button onClick={openPicker} icon={<Upload className="size-4" />}>
                Upload files
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className={cn("grid", gridClass)}>
            {items.map((file, index) => (
              <MediaTile
                key={file.id}
                file={file}
                thumbUrl={assets[file.id]?.thumbUrl ?? null}
                selected={selected.has(file.id)}
                selectionMode={selectionMode}
                onOpen={() => setViewerIndex(index)}
                onToggleSelect={() => toggleSelect(file.id)}
                onToggleFavorite={() =>
                  void toggleFavorite(file.id, !file.isFavorite)
                }
              />
            ))}
          </div>

          <div ref={sentinelRef} className="h-16" />
          {loadingMore ? (
            <div className="flex justify-center py-4">
              <Loader2 className="size-4 animate-spin text-muted" />
            </div>
          ) : null}
          {!nextCursor && items.length > 24 ? (
            <p className="py-6 text-center text-[11.5px] text-faint">
              End of {albumId ? "album" : "library"} · {formatCount(items.length)} shown
            </p>
          ) : null}
        </>
      )}

      {/* Selection bar */}
      {selectedIds.length > 0 ? (
        <div className="fixed inset-x-3 bottom-[76px] z-30 animate-fade-up sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:-translate-x-1/2 lg:bottom-6">
          <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-line bg-surface/95 p-1.5 shadow-2xl backdrop-blur-xl">
            <span className="px-3 text-[12px] tabular-nums text-ink-soft">
              {selectedIds.length} selected
            </span>
            <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
            {trash ? (
              <>
                <BarButton onClick={restoreSelected} disabled={busy} icon={<RotateCcw className="size-3.5" />}>
                  Restore
                </BarButton>
                <BarButton
                  onClick={() => setConfirmPurge(true)}
                  disabled={busy}
                  danger
                  icon={<Trash2 className="size-3.5" />}
                >
                  Delete forever
                </BarButton>
              </>
            ) : (
              <>
                <BarButton onClick={bulkFavorite} disabled={busy} icon={<Heart className="size-3.5" />}>
                  Favorite
                </BarButton>
                <BarButton
                  onClick={() => setMoveOpen(true)}
                  disabled={busy}
                  icon={<FolderInput className="size-3.5" />}
                >
                  Album
                </BarButton>
                <BarButton
                  onClick={() => void download(selectedIds)}
                  disabled={busy}
                  icon={<Download className="size-3.5" />}
                >
                  Download
                </BarButton>
                <BarButton
                  onClick={() => setConfirmTrash(true)}
                  disabled={busy}
                  danger
                  icon={<Trash2 className="size-3.5" />}
                >
                  Trash
                </BarButton>
              </>
            )}
            <button
              onClick={clearSelection}
              aria-label="Clear selection"
              className="ml-1 rounded-lg p-2 text-muted transition hover:bg-surface-3 hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Viewer */}
      {viewerFile && viewerFile.kind === "video" ? (
        <VideoModal
          file={viewerFile}
          asset={assets[viewerFile.id]}
          onClose={() => setViewerIndex(null)}
          onFavorite={() => void toggleFavorite(viewerFile.id, !viewerFile.isFavorite)}
          onDownload={() => void download([viewerFile.id])}
          onDelete={() => {
            setSelected(new Set([viewerFile.id]));
            setViewerIndex(null);
            setConfirmTrash(true);
          }}
        />
      ) : viewerFile ? (
        <PhotoViewer
          file={viewerFile}
          asset={assets[viewerFile.id]}
          onClose={() => setViewerIndex(null)}
          onPrev={() => setViewerIndex((i) => (i === null ? null : Math.max(0, i - 1)))}
          onNext={() =>
            setViewerIndex((i) =>
              i === null ? null : Math.min(items.length - 1, i + 1),
            )
          }
          hasPrev={(viewerIndex ?? 0) > 0}
          hasNext={(viewerIndex ?? 0) < items.length - 1}
          onFavorite={() => void toggleFavorite(viewerFile.id, !viewerFile.isFavorite)}
          onDownload={() => void download([viewerFile.id])}
          onDelete={() => {
            setSelected(new Set([viewerFile.id]));
            setViewerIndex(null);
            setConfirmTrash(true);
          }}
        />
      ) : null}

      <MoveToAlbumDialog
        open={moveOpen}
        onClose={() => setMoveOpen(false)}
        albums={albums}
        count={selectedIds.length}
        currentAlbumId={null}
        onMove={moveSelected}
      />

      <ConfirmDialog
        open={confirmTrash}
        onClose={() => setConfirmTrash(false)}
        onConfirm={trashSelected}
        busy={busy}
        title={`Move ${selectedIds.length} file${selectedIds.length === 1 ? "" : "s"} to Trash?`}
        description="They stay recoverable in Trash until you permanently delete them."
        confirmLabel="Move to Trash"
        destructive={false}
      />

      <ConfirmDialog
        open={confirmPurge}
        onClose={() => setConfirmPurge(false)}
        onConfirm={purgeSelected}
        busy={busy}
        title={`Permanently delete ${selectedIds.length} file${selectedIds.length === 1 ? "" : "s"}?`}
        description="This erases the originals from storage and cannot be undone. Download anything you want to keep first."
        confirmLabel="Delete forever"
      />

      {items.length > 0 && !trash && !selectionMode ? (
        <div className="mt-6 flex items-center justify-between rounded-xl border border-line bg-surface/60 px-4 py-3">
          <p className="text-[11.5px] text-faint">
            Originals are kept untouched. Verify an upload, then free space on your
            phone.
          </p>
          <Link
            href="/storage"
            className="shrink-0 text-[11.5px] text-muted transition hover:text-ink"
          >
            Storage →
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function BarButton({
  children,
  onClick,
  icon,
  disabled,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  icon: React.ReactNode;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[12px] transition disabled:opacity-40",
        danger
          ? "text-danger hover:bg-danger/10"
          : "text-ink-soft hover:bg-surface-3 hover:text-ink",
      )}
    >
      {icon}
      <span className="hidden sm:inline">{children}</span>
    </button>
  );
}
