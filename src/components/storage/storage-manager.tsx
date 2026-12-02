"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Database,
  Film,
  HardDrive,
  Images,
  Layers,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { UsageChart } from "@/components/dashboard/usage-chart";
import { UpgradeDialog } from "@/components/storage/upgrade-dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatBytes, formatCount } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { UsageStats } from "@/lib/types";

export function StorageManager({ usage }: { usage: UsageStats }) {
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const used = usage.usedBytes;
  const quota = usage.quotaBytes || 1;
  const pct = Math.min(100, (used / quota) * 100);
  const free = Math.max(0, quota - used);

  const slices = [
    {
      label: "Photos",
      bytes: usage.photoBytes,
      icon: Images,
      color: "bg-accent",
      text: "text-accent",
    },
    {
      label: "Videos",
      bytes: usage.videoBytes,
      icon: Film,
      color: "bg-positive/70",
      text: "text-positive",
    },
    {
      label: "Trash",
      bytes: usage.trashBytes,
      icon: Trash2,
      color: "bg-warning/70",
      text: "text-warning",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Hero */}
      <Card className="overflow-hidden">
        <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg border border-accent/25 bg-accent/10 text-accent">
                <HardDrive className="size-4" />
              </span>
              <p className="text-[11.5px] font-medium uppercase tracking-[0.14em] text-faint">
                Current storage
              </p>
            </div>
            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-[34px] font-medium leading-none tracking-[-0.02em] tabular-nums text-ink">
                {formatBytes(used)}
              </p>
              <p className="text-[13px] text-faint">
                of {formatBytes(quota)} allowance
              </p>
            </div>

            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-surface-3">
              <div
                className={cn(
                  "h-full rounded-full transition-[width] duration-500",
                  pct > 90 ? "bg-danger" : pct > 70 ? "bg-warning" : "bg-accent",
                )}
                style={{ width: `${Math.max(1.5, pct)}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-faint">
              <span>{pct.toFixed(1)}% used</span>
              <span>{formatBytes(free)} free</span>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric label="Total files" value={formatCount(usage.totalFiles)} icon={Database} />
              <Metric label="Photos" value={formatCount(usage.photoCount)} icon={Images} />
              <Metric label="Videos" value={formatCount(usage.videoCount)} icon={Film} />
              <Metric label="Albums" value={formatCount(usage.albumCount)} icon={Layers} />
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-surface-2/60 p-4">
            <div>
              <p className="text-[12px] font-medium text-ink-soft">Storage plan</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                Cloudflare R2 free tier — 10 GB-month of private object storage,
                no egress fees.
              </p>
            </div>
            <div className="space-y-2">
              {slices.map((slice) => (
                <div key={slice.label} className="flex items-center justify-between text-[11.5px]">
                  <span className="flex items-center gap-1.5 text-muted">
                    <span className={cn("size-1.5 rounded-full", slice.color)} />
                    {slice.label}
                  </span>
                  <span className="tabular-nums text-ink-soft">
                    {formatBytes(slice.bytes)}
                  </span>
                </div>
              ))}
            </div>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setUpgradeOpen(true)}
              icon={<ArrowUpRight className="size-4" />}
            >
              Expand storage
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-[14px] font-medium text-ink">Usage over time</h2>
              <p className="mt-0.5 text-[11.5px] text-muted">
                {usage.seriesGranularity === "month"
                  ? "Monthly stored bytes, last 12 months"
                  : "Daily stored bytes, last 14 days"}
              </p>
            </div>
          </div>
          <UsageChart series={usage.series} />
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-[14px] font-medium text-ink">Breakdown</h2>
            <div className="mt-4 space-y-3">
              {slices.map((slice) => {
                const Icon = slice.icon;
                const share = used > 0 ? (slice.bytes / used) * 100 : 0;
                return (
                  <div key={slice.label}>
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="flex items-center gap-2 text-ink-soft">
                        <Icon className={cn("size-3.5", slice.text)} />
                        {slice.label}
                      </span>
                      <span className="tabular-nums text-muted">
                        {formatBytes(slice.bytes)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className={cn("h-full rounded-full", slice.color)}
                        style={{ width: `${Math.max(1, share)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="flex items-start gap-3 p-4">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-positive">
              <ShieldCheck className="size-4" />
            </span>
            <div>
              <p className="text-[12.5px] font-medium text-ink-soft">
                Private bucket architecture
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                Objects are never public. Additional capacity can be attached as a
                second bucket without changing the library.
              </p>
            </div>
          </Card>
        </div>
      </div>

      <UpgradeDialog open={upgradeOpen} onClose={() => setUpgradeOpen(false)} />
    </div>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2/50 p-3">
      <Icon className="size-3.5 text-faint" />
      <p className="mt-2 text-[16px] font-medium tabular-nums leading-none text-ink">
        {value}
      </p>
      <p className="mt-1 text-[10.5px] text-faint">{label}</p>
    </div>
  );
}
