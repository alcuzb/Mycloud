"use client";

import { useState } from "react";
import { formatBytes } from "@/lib/format";
import type { UsagePoint } from "@/lib/types";

/**
 * Lightweight stacked bar chart. Pure CSS — no charting dependency, no client
 * data fetching, and it stays readable on a phone.
 */
export function UsageChart({ series }: { series: UsagePoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(
    1,
    ...series.map((p) => p.photos + p.videos),
  );

  if (series.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-[12px] text-faint">
        No usage recorded yet.
      </div>
    );
  }

  const activePoint = active !== null ? series[active] : null;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-4 text-[10.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-accent" /> Photos
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-positive/70" /> Videos
          </span>
        </div>
        <p className="text-[11px] tabular-nums text-faint">
          {activePoint
            ? `${activePoint.label} · ${formatBytes(activePoint.photos + activePoint.videos)}`
            : "Last 12 periods"}
        </p>
      </div>

      <div className="flex h-32 items-end gap-1.5">
        {series.map((point, i) => {
          const total = point.photos + point.videos;
          const height = Math.max(2, (total / max) * 100);
          const photoShare = total > 0 ? (point.photos / total) * 100 : 0;
          return (
            <button
              key={`${point.label}-${i}`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className="group relative flex h-full flex-1 flex-col justify-end"
              aria-label={`${point.label}: ${formatBytes(total)}`}
            >
              <span
                className="relative flex w-full flex-col justify-end overflow-hidden rounded-[3px] transition-opacity"
                style={{ height: `${height}%`, opacity: active === null || active === i ? 1 : 0.45 }}
              >
                <span
                  className="w-full bg-positive/60"
                  style={{ height: `${100 - photoShare}%` }}
                />
                <span
                  className="w-full bg-accent/85"
                  style={{ height: `${photoShare}%` }}
                />
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex gap-1.5">
        {series.map((point, i) => (
          <span
            key={`${point.label}-label-${i}`}
            className="flex-1 truncate text-center text-[9.5px] text-faint"
          >
            {point.label}
          </span>
        ))}
      </div>
    </div>
  );
}
