"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  Trash2,
  X,
  Info,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { formatBytes, formatDate, formatDuration } from "@/lib/format";
import type { MediaFile, SignedAsset } from "@/lib/types";

export function PhotoViewer({
  file,
  asset,
  onClose,
  onPrev,
  onNext,
  onFavorite,
  onDelete,
  onDownload,
  hasPrev,
  hasNext,
}: {
  file: MediaFile;
  asset?: SignedAsset;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onFavorite: () => void;
  onDelete: () => void;
  onDownload: () => void;
  hasPrev: boolean;
  hasNext: boolean;
}) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [loaded, setLoaded] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const reset = useCallback(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setLoaded(false);
  }, []);

  useEffect(() => {
    reset();
  }, [file.id, reset]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && hasPrev) onPrev();
      if (e.key === "ArrowRight" && hasNext) onNext();
      if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(4, z + 0.25));
      if (e.key === "-") setZoom((z) => Math.max(1, z - 0.25));
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose, onPrev, onNext, hasPrev, hasNext]);

  function onWheel(e: React.WheelEvent) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    setZoom((z) => Math.min(4, Math.max(1, z - e.deltaY * 0.002)));
  }

  function onPointerDown(e: React.PointerEvent) {
    if (zoom <= 1) return;
    dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!dragRef.current) return;
    setOffset({
      x: dragRef.current.ox + (e.clientX - dragRef.current.x),
      y: dragRef.current.oy + (e.clientY - dragRef.current.y),
    });
  }

  function onPointerUp() {
    dragRef.current = null;
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#050607]/97 animate-fade-in">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-ink">{file.name}</p>
          <p className="mt-0.5 text-[11px] text-faint">
            {formatDate(file.takenAt ?? file.uploadedAt, true)}
            {file.width && file.height
              ? ` · ${file.width}×${file.height}`
              : ""}
            {file.durationSeconds ? ` · ${formatDuration(file.durationSeconds)}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <IconButton
            label="Zoom out"
            onClick={() => setZoom((z) => Math.max(1, z - 0.25))}
            disabled={zoom <= 1}
          >
            <Minus className="size-4" />
          </IconButton>
          <span className="w-11 text-center text-[11px] tabular-nums text-muted">
            {Math.round(zoom * 100)}%
          </span>
          <IconButton
            label="Zoom in"
            onClick={() => setZoom((z) => Math.min(4, z + 0.25))}
            disabled={zoom >= 4}
          >
            <Plus className="size-4" />
          </IconButton>
          <IconButton
            label="Reset zoom"
            onClick={reset}
            disabled={zoom === 1 && offset.x === 0 && offset.y === 0}
          >
            <Maximize2 className="size-4" />
          </IconButton>
          <span className="mx-1 h-5 w-px bg-line" />
          <IconButton
            label={file.isFavorite ? "Unfavorite" : "Favorite"}
            onClick={onFavorite}
            active={file.isFavorite}
          >
            <Heart className={cn("size-4", file.isFavorite && "fill-current")} />
          </IconButton>
          <IconButton label="Download original" onClick={onDownload}>
            <Download className="size-4" />
          </IconButton>
          <IconButton
            label="Show details"
            onClick={() => setShowInfo((v) => !v)}
            active={showInfo}
          >
            <Info className="size-4" />
          </IconButton>
          <IconButton label="Move to trash" onClick={onDelete}>
            <Trash2 className="size-4" />
          </IconButton>
          <span className="mx-1 h-5 w-px bg-line" />
          <IconButton label="Close viewer" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
      </div>

      {/* Stage */}
      <div
        ref={containerRef}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        className={cn(
          "relative flex flex-1 items-center justify-center overflow-hidden px-2",
          zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-default",
        )}
      >
        {!loaded && asset?.viewUrl ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="size-6 animate-spin text-muted" />
          </div>
        ) : null}

        {asset?.viewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={asset.viewUrl}
            alt={file.name}
            onLoad={() => setLoaded(true)}
            draggable={false}
            className={cn(
              "max-h-full max-w-full select-none object-contain transition-opacity duration-300",
              loaded ? "opacity-100" : "opacity-0",
            )}
            style={{
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            }}
          />
        ) : (
          <p className="text-[13px] text-muted">Preparing a secure preview…</p>
        )}

        {hasPrev ? (
          <button
            onClick={onPrev}
            aria-label="Previous"
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/10 bg-black/40 p-2.5 text-white/80 backdrop-blur-sm transition hover:bg-black/60 hover:text-white"
          >
            <ChevronLeft className="size-5" />
          </button>
        ) : null}
        {hasNext ? (
          <button
            onClick={onNext}
            aria-label="Next"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/10 bg-black/40 p-2.5 text-white/80 backdrop-blur-sm transition hover:bg-black/60 hover:text-white"
          >
            <ChevronRight className="size-5" />
          </button>
        ) : null}
      </div>

      {/* Info drawer */}
      {showInfo ? (
        <div className="absolute bottom-0 left-0 right-0 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur-xl sm:left-auto sm:w-80 sm:rounded-tl-2xl sm:border-l">
          <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-faint">
            File details
          </p>
          <dl className="space-y-2 text-[12px]">
            <Row label="Name" value={file.name} />
            <Row label="Type" value={file.mimeType} />
            <Row label="Size" value={formatBytes(file.sizeBytes)} />
            <Row
              label="Dimensions"
              value={
                file.width && file.height ? `${file.width} × ${file.height}` : "—"
              }
            />
            {file.durationSeconds ? (
              <Row label="Duration" value={formatDuration(file.durationSeconds)} />
            ) : null}
            <Row label="Album" value={file.albumName ?? "Unsorted"} />
            <Row label="Uploaded" value={formatDate(file.uploadedAt, true)} />
          </dl>
        </div>
      ) : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-faint">{label}</dt>
      <dd className="truncate text-right text-ink-soft">{value}</dd>
    </div>
  );
}

function IconButton({
  children,
  label,
  onClick,
  disabled,
  active,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "rounded-lg p-2 transition disabled:opacity-30",
        active
          ? "bg-surface-3 text-ink"
          : "text-muted hover:bg-surface-3 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
