/**
 * Thumbnails are generated in the browser, before upload:
 *  • photos  → canvas downscale to WebP (max 640px)
 *  • videos  → seek to a representative frame, draw it to canvas
 * This keeps the original untouched, avoids server image processing, and means
 * grids never download a full-resolution original.
 */

export interface MediaMeta {
  thumb: Blob | null;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
}

const MAX_EDGE = 640;

function fit(width: number, height: number) {
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  return {
    w: Math.max(1, Math.round(width * scale)),
    h: Math.max(1, Math.round(height * scale)),
  };
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/webp", 0.82);
  });
}

async function fromImage(file: File): Promise<MediaMeta> {
  try {
    const bitmap = await createImageBitmap(file, {
      resizeWidth: undefined,
      resizeQuality: "high",
    });
    const { w, h } = fit(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { thumb: null, width: bitmap.width, height: bitmap.height, durationSeconds: null };
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, w, h);
    const thumb = await canvasToBlob(canvas);
    bitmap.close?.();
    return {
      thumb,
      width: bitmap.width,
      height: bitmap.height,
      durationSeconds: null,
    };
  } catch {
    // HEIC/HEIF and some TIFFs cannot be decoded by the browser — upload the
    // original anyway and fall back to a generated placeholder tile.
    return { thumb: null, width: null, height: null, durationSeconds: null };
  }
}

async function fromVideo(file: File): Promise<MediaMeta> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    const done = (meta: MediaMeta) => {
      URL.revokeObjectURL(url);
      video.remove();
      resolve(meta);
    };

    const timeout = window.setTimeout(
      () => done({ thumb: null, width: null, height: null, durationSeconds: null }),
      12_000,
    );

    video.onloadedmetadata = () => {
      const target = Number.isFinite(video.duration)
        ? Math.min(Math.max(0.2, video.duration * 0.15), 3)
        : 0.2;
      video.currentTime = target;
    };

    video.onseeked = async () => {
      window.clearTimeout(timeout);
      try {
        const { w, h } = fit(video.videoWidth, video.videoHeight);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d")?.drawImage(video, 0, 0, w, h);
        const thumb = await canvasToBlob(canvas);
        done({
          thumb,
          width: video.videoWidth || null,
          height: video.videoHeight || null,
          durationSeconds: Number.isFinite(video.duration) ? video.duration : null,
        });
      } catch {
        done({
          thumb: null,
          width: video.videoWidth || null,
          height: video.videoHeight || null,
          durationSeconds: Number.isFinite(video.duration) ? video.duration : null,
        });
      }
    };

    video.onerror = () => {
      window.clearTimeout(timeout);
      done({ thumb: null, width: null, height: null, durationSeconds: null });
    };
  });
}

export async function buildMediaMeta(
  file: File,
  kind: "photo" | "video" | "other",
): Promise<MediaMeta> {
  if (kind === "photo") return fromImage(file);
  if (kind === "video") return fromVideo(file);
  return { thumb: null, width: null, height: null, durationSeconds: null };
}
