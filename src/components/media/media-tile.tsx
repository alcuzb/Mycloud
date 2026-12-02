"use client";

import { Check, Heart, Play, Clock3 } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatBytes, formatDuration, relativeTime } from "@/lib/format";
import { MediaThumb } from "@/components/media/media-thumb";
import type { MediaFile } from "@/lib/types";

export function MediaTile({
  file,
  thumbUrl,
  selected,
  selectionMode,
  onOpen,
  onToggleSelect,
  onToggleFavorite,
}: {
  file: MediaFile;
  thumbUrl?: string | null;
  selected: boolean;
  selectionMode: boolean;
  onOpen: () => void;
  onToggleSelect: () => void;
  onToggleFavorite: () => void;
}) {
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl border bg-surface transition-colors",
        selected ? "border-accent/70 ring-2 ring-accent/25" : "border-line",
      )}
    >
      <button
        type="button"
        onClick={() => (selectionMode ? onToggleSelect() : onOpen())}
        className="relative block aspect-square w-full overflow-hidden"
        aria-label={`Open ${file.name}`}
      >
        <MediaThumb file={file} src={thumbUrl} className="tile-hover" />

        {/* Hover scrim */}
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-black/10 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        {file.kind === "video" ? (
          <>
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-black/45 backdrop-blur-sm ring-1 ring-white/15 transition-transform duration-300 group-hover:scale-105">
                <Play className="ml-0.5 size-4 fill-white/90 text-white/90" />
              </span>
            </span>
            {file.durationSeconds ? (
              <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white/90 backdrop-blur-sm">
                <Clock3 className="size-2.5" />
                {formatDuration(file.durationSeconds)}
              </span>
            ) : null}
          </>
        ) : null}

        <span className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-1 p-2.5 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <span className="block truncate text-left text-[11.5px] font-medium text-white">
            {file.name}
          </span>
          <span className="mt-0.5 block text-left text-[10px] text-white/65">
            {formatBytes(file.sizeBytes)} · {relativeTime(file.uploadedAt)}
          </span>
        </span>
      </button>

      {/* Selection checkbox */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleSelect();
        }}
        aria-label={selected ? "Deselect" : "Select"}
        aria-pressed={selected}
        className={cn(
          "absolute left-2 top-2 flex size-5 items-center justify-center rounded-md border transition-all",
          selected
            ? "border-accent bg-accent text-[#0a0b16] opacity-100"
            : "border-white/40 bg-black/25 text-transparent opacity-0 backdrop-blur-sm group-hover:opacity-100 focus-visible:opacity-100",
        )}
      >
        <Check className="size-3" strokeWidth={3} />
      </button>

      {/* Favorite */}
      {!selectionMode ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          aria-label={file.isFavorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={file.isFavorite}
          className={cn(
            "absolute right-2 top-2 flex size-6 items-center justify-center rounded-md backdrop-blur-sm transition-all",
            file.isFavorite
              ? "bg-black/35 text-danger opacity-100"
              : "bg-black/25 text-white/80 opacity-0 hover:text-white group-hover:opacity-100 focus-visible:opacity-100",
          )}
        >
          <Heart
            className={cn("size-3.5", file.isFavorite && "fill-current")}
          />
        </button>
      ) : null}
    </div>
  );
}

export function MediaTileSkeleton() {
  return <div className="skeleton aspect-square w-full rounded-xl" />;
}
