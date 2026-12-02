"use client";

import { Download, Heart, X, Trash2, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { formatBytes, formatDate, formatDuration } from "@/lib/format";
import type { MediaFile, SignedAsset } from "@/lib/types";

export function VideoModal({
  file,
  asset,
  onClose,
  onFavorite,
  onDownload,
  onDelete,
}: {
  file: MediaFile;
  asset?: SignedAsset;
  onClose: () => void;
  onFavorite: () => void;
  onDownload: () => void;
  onDelete: () => void;
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#050607]/97 animate-fade-in">
      <div className="flex items-start justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-ink">{file.name}</p>
          <p className="mt-0.5 text-[11px] text-faint">
            {formatDuration(file.durationSeconds)} · {formatBytes(file.sizeBytes)} ·{" "}
            {formatDate(file.uploadedAt)}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onFavorite}
            aria-label="Favorite"
            className={cn(
              "rounded-lg p-2 transition hover:bg-surface-3",
              file.isFavorite ? "text-danger" : "text-muted hover:text-ink",
            )}
          >
            <Heart className={cn("size-4", file.isFavorite && "fill-current")} />
          </button>
          <button
            onClick={onDownload}
            aria-label="Download original"
            className="rounded-lg p-2 text-muted transition hover:bg-surface-3 hover:text-ink"
          >
            <Download className="size-4" />
          </button>
          <button
            onClick={onDelete}
            aria-label="Move to trash"
            className="rounded-lg p-2 text-muted transition hover:bg-surface-3 hover:text-ink"
          >
            <Trash2 className="size-4" />
          </button>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-muted transition hover:bg-surface-3 hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-2 pb-4 sm:px-8">
        {asset?.viewUrl ? (
          <div className="relative w-full max-w-5xl">
            {!ready ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="size-6 animate-spin text-muted" />
              </div>
            ) : null}
            <video
              key={file.id}
              src={asset.viewUrl}
              controls
              autoPlay
              playsInline
              preload="metadata"
              onLoadedData={() => setReady(true)}
              className="max-h-[78vh] w-full rounded-xl bg-black"
            />
          </div>
        ) : (
          <p className="text-[13px] text-muted">Preparing a secure stream…</p>
        )}
      </div>
    </div>
  );
}
