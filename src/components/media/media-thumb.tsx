"use client";

import { useState } from "react";
import { ImageIcon, Film } from "lucide-react";
import { cn } from "@/lib/cn";
import { hashHue } from "@/lib/format";
import type { MediaFile } from "@/lib/types";

/**
 * Renders a signed thumbnail URL with lazy loading. If no thumbnail exists
 * (HEIC without browser decoding, video with no extractable frame) we show a
 * deterministic, tasteful placeholder instead of a broken image.
 */
export function MediaThumb({
  file,
  src,
  className,
  priority = false,
  showIcon = true,
}: {
  file: MediaFile;
  src?: string | null;
  className?: string;
  priority?: boolean;
  showIcon?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const hue = hashHue(file.id);
  const showPlaceholder = !src || failed;

  return (
    <div className={cn("relative h-full w-full overflow-hidden bg-surface-2", className)}>
      {showPlaceholder ? (
        <div
          className="flex h-full w-full items-center justify-center"
          style={{
            background: `linear-gradient(145deg, hsl(${hue} 26% 16%), hsl(${(hue + 40) % 360} 22% 10%))`,
          }}
        >
          {showIcon ? (
            file.kind === "video" ? (
              <Film className="size-6 text-white/25" />
            ) : (
              <ImageIcon className="size-6 text-white/25" />
            )
          ) : null}
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={file.name}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 will-change-transform"
        />
      )}
    </div>
  );
}
