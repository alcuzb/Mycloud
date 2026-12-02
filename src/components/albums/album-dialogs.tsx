"use client";

import { useEffect, useState } from "react";
import { FolderPlus, ImageOff } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import type { Album } from "@/lib/types";

export function AlbumFormDialog({
  open,
  onClose,
  onSubmit,
  initialName = "",
  title,
  submitLabel,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
  initialName?: string;
  title: string;
  submitLabel: string;
}) {
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setError(null);
    }
  }, [open, initialName]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = name.trim();
    if (!value) {
      setError("Give the album a name.");
      return;
    }
    setBusy(true);
    try {
      await onSubmit(value);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the album");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description="Albums organise files without moving or copying the originals."
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="album-name">Album name</Label>
          <Input
            id="album-name"
            autoFocus
            maxLength={80}
            placeholder="e.g. Travel 2026"
            value={name}
            onChange={(e) => setName(e.target.value)}
            icon={<FolderPlus className="size-4" />}
          />
        </div>
        {error ? (
          <p className="text-[12px] text-danger">{error}</p>
        ) : null}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function MoveToAlbumDialog({
  open,
  onClose,
  albums,
  count,
  currentAlbumId,
  onMove,
}: {
  open: boolean;
  onClose: () => void;
  albums: Album[];
  count: number;
  currentAlbumId?: string | null;
  onMove: (albumId: string | null) => Promise<void>;
}) {
  const [busyId, setBusyId] = useState<string | "none" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function move(id: string | null) {
    setBusyId(id ?? "none");
    setError(null);
    try {
      await onMove(id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not move these files");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Move ${count} file${count === 1 ? "" : "s"}`}
      description="Choose an album. The original file is never deleted or duplicated."
    >
      <div className="max-h-[52vh] space-y-1 overflow-y-auto thin-scrollbar">
        <button
          onClick={() => move(null)}
          disabled={busyId !== null}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-left text-[13px] transition hover:bg-surface-2",
            currentAlbumId === null && "border-line bg-surface-2",
          )}
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-surface-3 text-muted">
            <ImageOff className="size-4" />
          </span>
          <span className="flex-1 text-ink-soft">Unsorted</span>
          {busyId === "none" ? (
            <span className="text-[11px] text-muted">Moving…</span>
          ) : null}
        </button>

        {albums.map((album) => (
          <button
            key={album.id}
            onClick={() => move(album.id)}
            disabled={busyId !== null || album.id === currentAlbumId}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-left transition hover:bg-surface-2 disabled:opacity-50",
              album.id === currentAlbumId && "border-line bg-surface-2",
            )}
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-surface-3 text-[11px] font-medium uppercase text-accent">
              {album.name.slice(0, 1)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] text-ink-soft">
                {album.name}
              </span>
              <span className="text-[10.5px] text-faint">
                {album.fileCount} file{album.fileCount === 1 ? "" : "s"}
              </span>
            </span>
            {busyId === album.id ? (
              <span className="text-[11px] text-muted">Moving…</span>
            ) : null}
          </button>
        ))}

        {albums.length === 0 ? (
          <p className="px-3 py-6 text-center text-[12.5px] text-muted">
            No albums yet — create one from the Albums page.
          </p>
        ) : null}
      </div>
      {error ? <p className="mt-3 text-[12px] text-danger">{error}</p> : null}
    </Dialog>
  );
}
