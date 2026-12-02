"use client";

import { buildMediaMeta } from "@/lib/upload/thumbnail";
import { fingerprint } from "@/lib/upload/fingerprint";
import { detectKind } from "@/lib/validation";
import type { FileKind, MediaFile } from "@/lib/types";

/**
 * Upload engine.
 *
 * Design notes
 * ────────────
 * • The browser talks straight to R2 with short-lived presigned URLs; file
 *   bytes never pass through the Next.js server (no memory pressure).
 * • Files over the multipart threshold are chunked; each part is retried with
 *   exponential backoff and can be paused between parts.
 * • A file is only marked "done" after the server has verified the object with
 *   HeadObject, so we never report success that didn't happen.
 * • Duplicates (same fingerprint) are reported, not re-uploaded.
 */

export type TaskStatus =
  | "queued"
  | "preparing"
  | "uploading"
  | "paused"
  | "verifying"
  | "done"
  | "duplicate"
  | "error"
  | "cancelled";

export interface UploadTask {
  id: string;
  file: File;
  name: string;
  kind: FileKind;
  sizeBytes: number;
  status: TaskStatus;
  progress: number;
  bytesSent: number;
  speedBps: number;
  error?: string;
  fileId?: string;
  duplicateOf?: MediaFile;
  startedAt: number | null;
  finishedAt: number | null;
}

const MULTIPART_THRESHOLD = 24 * 1024 * 1024; // 24 MB
const MAX_FILE_BYTES = 5 * 1024 ** 3;

type Json = Record<string, unknown>;

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function dayKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

export class UploadManager {
  private tasks = new Map<string, UploadTask>();
  private listeners = new Set<() => void>();
  private queue: string[] = [];
  private active = 0;
  private maxConcurrent = 3;
  private pausedAll = false;
  private aborted = new Set<string>();
  private running = new Set<string>();

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  getSnapshot(): UploadTask[] {
    return Array.from(this.tasks.values()).sort(
      (a, b) => (a.startedAt ?? Date.now()) - (b.startedAt ?? Date.now()),
    );
  }

  get isPausedAll() {
    return this.pausedAll;
  }

  get activeCount() {
    return this.getSnapshot().filter(
      (t) => !["done", "error", "duplicate", "cancelled"].includes(t.status),
    ).length;
  }

  add(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    const accepted: string[] = [];
    for (const file of files) {
      const kind = detectKind(file.type || "", file.name);
      if (kind === "other") continue;

      const id = uid();
      const task: UploadTask = {
        id,
        file,
        name: file.name,
        kind,
        sizeBytes: file.size,
        status: file.size > MAX_FILE_BYTES ? "error" : "queued",
        progress: 0,
        bytesSent: 0,
        speedBps: 0,
        error:
          file.size > MAX_FILE_BYTES
            ? `Larger than the ${MAX_FILE_BYTES / 1024 ** 3} GB per-file limit`
            : undefined,
        startedAt: Date.now(),
        finishedAt: null,
      };
      this.tasks.set(id, task);
      if (task.status === "queued") {
        accepted.push(id);
        this.queue.push(id);
      }
    }
    this.emit();
    void this.pump();
    return { accepted: accepted.length, skipped: files.length - accepted.length };
  }

  pause(id: string) {
    const task = this.tasks.get(id);
    if (!task) return;
    if (["done", "error", "duplicate", "cancelled"].includes(task.status)) return;
    task.status = "paused";
    this.aborted.add(id);
    this.queue = this.queue.filter((q) => q !== id);
    this.emit();
  }

  resume(id: string) {
    const task = this.tasks.get(id);
    if (!task || task.status !== "paused") return;
    this.aborted.delete(id);
    task.status = "queued";
    task.error = undefined;
    this.queue.push(id);
    this.emit();
    void this.pump();
  }

  pauseAll() {
    this.pausedAll = true;
    for (const t of this.tasks.values()) {
      if (t.status === "queued" || t.status === "uploading") this.pause(t.id);
    }
  }

  resumeAll() {
    this.pausedAll = false;
    for (const t of this.tasks.values()) {
      if (t.status === "paused") {
        this.aborted.delete(t.id);
        t.status = "queued";
        this.queue.push(t.id);
      }
    }
    this.emit();
    void this.pump();
  }

  retry(id: string) {
    const task = this.tasks.get(id);
    if (!task || (task.status !== "error" && task.status !== "cancelled")) return;
    task.status = "queued";
    task.progress = 0;
    task.bytesSent = 0;
    task.error = undefined;
    this.aborted.delete(id);
    this.queue.push(id);
    this.emit();
    void this.pump();
  }

  cancel(id: string) {
    const task = this.tasks.get(id);
    if (!task) return;
    this.aborted.add(id);
    this.queue = this.queue.filter((q) => q !== id);
    task.status = "cancelled";
    task.finishedAt = Date.now();
    if (task.fileId) {
      void fetch("/api/upload/abort", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fileId: task.fileId }),
      }).catch(() => undefined);
    }
    this.emit();
  }

  remove(id: string) {
    const task = this.tasks.get(id);
    if (!task) return;
    if (!["done", "duplicate", "cancelled", "error"].includes(task.status)) {
      this.cancel(id);
    }
    this.tasks.delete(id);
    this.emit();
  }

  clearFinished() {
    for (const [id, t] of this.tasks) {
      if (["done", "duplicate", "cancelled", "error"].includes(t.status)) {
        this.tasks.delete(id);
      }
    }
    this.emit();
  }

  private update(id: string, patch: Partial<UploadTask>) {
    const task = this.tasks.get(id);
    if (!task) return;
    Object.assign(task, patch);
    this.emit();
  }

  private async pump() {
    if (this.pausedAll) return;
    while (this.active < this.maxConcurrent && this.queue.length > 0) {
      const id = this.queue.shift()!;
      const task = this.tasks.get(id);
      if (!task || task.status !== "queued") continue;
      this.active += 1;
      this.running.add(id);
      void this.run(id)
        .catch((error: unknown) => {
          this.update(id, {
            status: "error",
            error: error instanceof Error ? error.message : "Upload failed",
            finishedAt: Date.now(),
          });
        })
        .finally(() => {
          this.active -= 1;
          this.running.delete(id);
          void this.pump();
        });
    }
  }

  private async run(id: string) {
    const task = this.tasks.get(id);
    if (!task) return;

    this.update(id, { status: "preparing", error: undefined, progress: 0 });

    const kind = task.kind === "video" ? "video" : "photo";
    const meta = await buildMediaMeta(task.file, kind);
    const fp = await fingerprint(task.file);

    if (this.aborted.has(id)) return;

    // 1 ─ register the upload and ask for a destination
    const initRes = await fetch("/api/upload/init", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: task.name,
        size: task.sizeBytes,
        mimeType: task.file.type || (kind === "photo" ? "image/jpeg" : "video/mp4"),
        fingerprint: fp,
        width: meta.width,
        height: meta.height,
        durationSeconds: meta.durationSeconds,
        hasThumbnail: Boolean(meta.thumb),
      }),
    });

    const init = (await initRes.json().catch(() => ({}))) as Json;
    if (!initRes.ok) {
      throw new Error(
        typeof init.error === "string" ? init.error : "The server rejected this upload",
      );
    }

    if (init.duplicate) {
      this.update(id, {
        status: "duplicate",
        progress: 100,
        duplicateOf: init.file as MediaFile,
        finishedAt: Date.now(),
      });
      return;
    }

    const fileId = String(init.fileId);
    const mode = init.mode === "multipart" ? "multipart" : "single";
    const partSize = Number(init.partSize ?? 0);
    this.update(id, { fileId });

    // 2 ─ thumbnail (best effort, tiny)
    if (meta.thumb) {
      try {
        const thumbRes = await fetch("/api/upload/thumb-url", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ fileId }),
        });
        const thumb = (await thumbRes.json()) as Json;
        if (thumbRes.ok && typeof thumb.url === "string") {
          await fetch(thumb.url, {
            method: "PUT",
            headers: { "content-type": "image/webp" },
            body: meta.thumb,
          });
        }
      } catch {
        // A missing thumbnail degrades to a placeholder tile — not fatal.
      }
    }

    // 3 ─ upload the original
    this.update(id, { status: "uploading" });

    if (mode === "multipart") {
      await this.uploadMultipart(id, fileId, partSize);
    } else {
      await this.uploadSingle(id, fileId);
    }

    if (this.aborted.has(id)) return;

    // 4 ─ server verifies the object, then marks the row ready
    this.update(id, { status: "verifying", progress: 100 });
    const completeRes = await fetch("/api/upload/complete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fileId }),
    });
    const complete = (await completeRes.json().catch(() => ({}))) as Json;
    if (!completeRes.ok) {
      throw new Error(
        typeof complete.error === "string"
          ? complete.error
          : "The upload could not be verified",
      );
    }

    this.update(id, {
      status: "done",
      progress: 100,
      bytesSent: task.sizeBytes,
      finishedAt: Date.now(),
    });
    window.dispatchEvent(new CustomEvent("mycloud:library-updated"));
  }

  private uploadSingle(id: string, fileId: string) {
    return new Promise<void>((resolve, reject) => {
      void (async () => {
        try {
          const res = await fetch("/api/upload/sign", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ fileId }),
          });
          const data = (await res.json()) as Json;
          if (!res.ok || typeof data.url !== "string") {
            reject(new Error("Could not authorise the upload"));
            return;
          }

          const task = this.tasks.get(id);
          if (!task) return resolve();
          const started = performance.now();

          const xhr = new XMLHttpRequest();
          xhr.open("PUT", data.url, true);
          xhr.setRequestHeader(
            "content-type",
            String(data.contentType ?? task.file.type ?? "application/octet-stream"),
          );
          xhr.upload.onprogress = (event) => {
            if (!event.lengthComputable) return;
            const elapsed = (performance.now() - started) / 1000;
            this.update(id, {
              bytesSent: event.loaded,
              progress: Math.min(99, (event.loaded / task.sizeBytes) * 100),
              speedBps: elapsed > 0 ? event.loaded / elapsed : 0,
            });
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) resolve();
            else reject(new Error(`Storage rejected the file (${xhr.status})`));
          };
          xhr.onerror = () => reject(new Error("Network error during upload"));
          xhr.onabort = () => resolve();

          const watch = window.setInterval(() => {
            if (this.aborted.has(id)) {
              window.clearInterval(watch);
              xhr.abort();
            }
          }, 250);
          xhr.onloadend = () => window.clearInterval(watch);
          xhr.send(task.file);
        } catch (error) {
          reject(error instanceof Error ? error : new Error("Upload failed"));
        }
      })();
    });
  }

  private async uploadMultipart(id: string, fileId: string, partSize: number) {
    const task = this.tasks.get(id);
    if (!task) return;

    const totalParts = Math.ceil(task.sizeBytes / partSize);
    const completed = new Map<number, string>();
    let inFlightLoaded = 0;
    const baseLoaded = { bytes: 0 };

    const flush = () => {
      this.update(id, {
        bytesSent: Math.min(task.sizeBytes, baseLoaded.bytes + inFlightLoaded),
        progress: Math.min(
          99,
          ((baseLoaded.bytes + inFlightLoaded) / task.sizeBytes) * 100,
        ),
      });
    };

    const worker = async (partNumber: number) => {
      const start = (partNumber - 1) * partSize;
      const end = Math.min(task.sizeBytes, start + partSize);

      for (let attempt = 0; attempt < 4; attempt++) {
        if (this.aborted.has(id)) return;
        try {
          const signRes = await fetch("/api/upload/parts", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ fileId, partNumbers: [partNumber] }),
          });
          const signed = (await signRes.json()) as Json;
          const url = Array.isArray(signed.urls)
            ? (signed.urls[0] as { url?: string })?.url
            : undefined;
          if (!signRes.ok || !url) throw new Error("Could not sign part");

          const etag = await this.putPart(id, url, start, end, (loaded) => {
            inFlightLoaded = loaded;
            flush();
          });
          baseLoaded.bytes += end - start;
          inFlightLoaded = 0;
          completed.set(partNumber, etag);
          flush();
          return;
        } catch (error) {
          if (this.aborted.has(id)) return;
          if (attempt === 3) throw error;
          await new Promise((r) => setTimeout(r, 600 * 2 ** attempt));
        }
      }
    };

    const firstRes = await fetch("/api/upload/parts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fileId, partNumbers: [1, Math.min(2, totalParts)] }),
    });
    if (!firstRes.ok) throw new Error("Could not authorise upload parts");
    const firstUrls = (await firstRes.json()) as { urls?: { partNumber: number; url: string }[] };
    void firstUrls;

    // Upload with a small pool; "paused" takes effect between parts.
    const numbers = Array.from({ length: totalParts }, (_, i) => i + 1);
    const poolSize = 3;
    let cursor = 0;
    const runners = Array.from({ length: Math.min(poolSize, totalParts) }, async () => {
      while (cursor < numbers.length) {
        const index = cursor++;
        const partNumber = numbers[index]!;
        if (this.aborted.has(id)) return;
        await worker(partNumber);
      }
    });
    await Promise.all(runners);

    if (this.aborted.has(id)) return;
    if (completed.size !== totalParts) {
      throw new Error("Some parts did not finish — resume to continue");
    }

    const completeParts = await fetch("/api/upload/parts-complete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        fileId,
        parts: Array.from(completed.entries()).map(([partNumber, etag]) => ({
          partNumber,
          etag,
        })),
      }),
    });
    if (!completeParts.ok) {
      const data = (await completeParts.json().catch(() => ({}))) as Json;
      throw new Error(
        typeof data.error === "string" ? data.error : "Could not finalise the video",
      );
    }
  }

  private putPart(
    id: string,
    url: string,
    start: number,
    end: number,
    onProgress: (loaded: number) => void,
  ): Promise<string> {
    const task = this.tasks.get(id);
    if (!task) return Promise.reject(new Error("Task vanished"));

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url, true);
      xhr.upload.onprogress = (e) => onProgress(e.loaded);
      xhr.onload = () => {
        const etag = xhr.getResponseHeader("etag") ?? xhr.getResponseHeader("ETag");
        if (xhr.status >= 200 && xhr.status < 300 && etag) resolve(etag);
        else reject(new Error(`Part rejected (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error("Network error on part"));
      xhr.onabort = () => reject(new Error("Part aborted"));

      const watch = window.setInterval(() => {
        if (this.aborted.has(id)) {
          window.clearInterval(watch);
          xhr.abort();
        }
      }, 250);
      xhr.onloadend = () => window.clearInterval(watch);

      xhr.send(task.file.slice(start, end));
    });
  }
}

export { MULTIPART_THRESHOLD, dayKey };
