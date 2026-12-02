"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  FileWarning,
  ImageOff,
  Pause,
  Play,
  RotateCcw,
  X,
  ShieldCheck,
} from "lucide-react";
import { useUploads } from "@/components/upload/upload-provider";
import { Progress } from "@/components/ui/progress";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/cn";

export function UploadQueue() {
  const {
    tasks,
    panelOpen,
    setPanelOpen,
    isPausedAll,
    pauseAll,
    resumeAll,
    pause,
    resume,
    retry,
    remove,
    clearFinished,
  } = useUploads();

  const [collapsed, setCollapsed] = useState(false);

  if (tasks.length === 0) return null;

  const active = tasks.filter(
    (t) => !["done", "error", "duplicate", "cancelled"].includes(t.status),
  );
  const finished = tasks.length - active.length;
  const totalBytes = tasks.reduce((s, t) => s + t.sizeBytes, 0);
  const sentBytes = tasks.reduce((s, t) => s + t.bytesSent, 0);

  if (!panelOpen) {
    return (
      <button
        onClick={() => setPanelOpen(true)}
        className="fixed bottom-20 right-4 z-40 flex items-center gap-2.5 rounded-full border border-line bg-surface-2 px-4 py-2.5 text-[12.5px] text-ink shadow-2xl transition hover:border-line-strong md:bottom-6"
      >
        {active.length > 0 ? (
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-2 animate-ping rounded-full bg-accent/70" />
            <span className="relative inline-flex size-2 rounded-full bg-accent" />
          </span>
        ) : (
          <Check className="size-3.5 text-positive" />
        )}
        {active.length > 0
          ? `Uploading ${active.length} · ${Math.round((sentBytes / Math.max(totalBytes, 1)) * 100)}%`
          : `${finished} upload${finished === 1 ? "" : "s"} finished`}
      </button>
    );
  }

  return (
    <div className="fixed inset-x-3 bottom-3 z-40 animate-fade-up sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[400px]">
      <div className="overflow-hidden rounded-2xl border border-line bg-surface/95 shadow-[0_30px_80px_-30px_rgba(0,0,0,1)] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-ink">
              {active.length > 0 ? "Uploading" : "Uploads complete"}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-muted">
              {formatBytes(sentBytes)} of {formatBytes(totalBytes)} ·{" "}
              {tasks.length} file{tasks.length === 1 ? "" : "s"}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {active.length > 0 ? (
              <button
                onClick={isPausedAll ? resumeAll : pauseAll}
                className="rounded-md p-1.5 text-muted transition hover:bg-surface-3 hover:text-ink"
                aria-label={isPausedAll ? "Resume all" : "Pause all"}
              >
                {isPausedAll ? (
                  <Play className="size-3.5" />
                ) : (
                  <Pause className="size-3.5" />
                )}
              </button>
            ) : null}
            <button
              onClick={() => setCollapsed((v) => !v)}
              className="rounded-md p-1.5 text-muted transition hover:bg-surface-3 hover:text-ink"
              aria-label="Collapse"
            >
              <ChevronDown
                className={cn("size-3.5 transition-transform", collapsed && "rotate-180")}
              />
            </button>
            <button
              onClick={() => setPanelOpen(false)}
              className="rounded-md p-1.5 text-muted transition hover:bg-surface-3 hover:text-ink"
              aria-label="Hide upload panel"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>

        {!collapsed ? (
          <>
            <div className="max-h-[46vh] overflow-y-auto thin-scrollbar">
              {tasks.map((task) => {
                const isError = task.status === "error";
                const isDone = task.status === "done";
                const isDuplicate = task.status === "duplicate";
                const isPaused = task.status === "paused";

                return (
                  <div
                    key={task.id}
                    className="flex items-start gap-3 border-b border-line/60 px-4 py-3 last:border-0"
                  >
                    <div
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border text-[10px] uppercase",
                        isDone
                          ? "border-positive/25 bg-positive/10 text-positive"
                          : isError
                            ? "border-danger/25 bg-danger/10 text-danger"
                            : isDuplicate
                              ? "border-line bg-surface-3 text-muted"
                              : "border-line bg-surface-2 text-accent",
                      )}
                    >
                      {isDone ? (
                        <ShieldCheck className="size-4" />
                      ) : isError ? (
                        <FileWarning className="size-4" />
                      ) : isDuplicate ? (
                        <ImageOff className="size-4" />
                      ) : (
                        task.kind === "photo" ? "IMG" : "VID"
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-[12.5px] text-ink-soft">
                          {task.name}
                        </p>
                        <span className="shrink-0 text-[10.5px] tabular-nums text-faint">
                          {isDone
                            ? "verified"
                            : isDuplicate
                              ? "duplicate"
                              : isPaused
                                ? "paused"
                                : task.status === "verifying"
                                  ? "verifying"
                                  : task.status === "preparing"
                                    ? "preparing"
                                    : `${Math.round(task.progress)}%`}
                        </span>
                      </div>
                      <Progress
                        value={isDone || isDuplicate ? 100 : task.progress}
                        className="mt-2 h-1"
                        tone={
                          isError
                            ? "warning"
                            : isDone
                              ? "positive"
                              : "accent"
                        }
                      />
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="truncate text-[10.5px] text-faint">
                          {isError
                            ? task.error
                            : isDuplicate
                              ? "Already in your library — skipped"
                              : isDone
                                ? `${formatBytes(task.sizeBytes)} · original stored`
                                : `${formatBytes(task.bytesSent)} / ${formatBytes(task.sizeBytes)}`}
                        </p>
                        <div className="flex shrink-0 items-center gap-0.5">
                          {isError || task.status === "cancelled" ? (
                            <button
                              onClick={() => retry(task.id)}
                              className="rounded p-1 text-muted hover:bg-surface-3 hover:text-ink"
                              aria-label="Retry"
                            >
                              <RotateCcw className="size-3" />
                            </button>
                          ) : isPaused ? (
                            <button
                              onClick={() => resume(task.id)}
                              className="rounded p-1 text-muted hover:bg-surface-3 hover:text-ink"
                              aria-label="Resume"
                            >
                              <Play className="size-3" />
                            </button>
                          ) : !isDone && !isDuplicate ? (
                            <button
                              onClick={() => pause(task.id)}
                              className="rounded p-1 text-muted hover:bg-surface-3 hover:text-ink"
                              aria-label="Pause"
                            >
                              <Pause className="size-3" />
                            </button>
                          ) : null}
                          <button
                            onClick={() => remove(task.id)}
                            className="rounded p-1 text-muted hover:bg-surface-3 hover:text-ink"
                            aria-label="Remove from list"
                          >
                            <X className="size-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5">
              <p className="text-[10.5px] leading-tight text-faint">
                Files are verified before you delete your originals.
              </p>
              <button
                onClick={clearFinished}
                className="shrink-0 text-[11px] text-muted transition hover:text-ink"
              >
                Clear finished
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
