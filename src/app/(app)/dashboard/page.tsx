import Link from "next/link";
import {
  Images,
  Film,
  Files,
  HardDrive,
  ArrowUpRight,
  ShieldCheck,
  Clock3,
  Sparkles,
} from "lucide-react";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { stats } from "@/lib/library";
import { signThumbsFor } from "@/lib/server-assets";
import { formatBytes, formatCount, relativeTime } from "@/lib/format";
import { StatCard } from "@/components/dashboard/stat-card";
import { UsageChart } from "@/components/dashboard/usage-chart";
import { UploadButton, UploadDropCard } from "@/components/dashboard/upload-cta";
import { MediaThumb } from "@/components/media/media-thumb";
import { Card, SectionTitle } from "@/components/ui/card";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const usage = await stats(ctx);
  const assets = await signThumbsFor(ctx, usage.recent);

  const pct = usage.quotaBytes
    ? Math.min(100, (usage.usedBytes / usage.quotaBytes) * 100)
    : 0;
  const free = Math.max(0, usage.quotaBytes - usage.usedBytes);

  const hour = new Date().getHours();
  const greeting =
    hour < 5 ? "Good night" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-faint">
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.025em] text-ink sm:text-[30px]">
            {greeting}, {ctx.displayName.split(" ")[0]}
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            {usage.totalFiles > 0
              ? `Your library holds ${formatCount(usage.totalFiles)} verified files.`
              : "Your private library is ready for its first upload."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/photos"
            className="hidden h-10 items-center rounded-xl border border-line px-4 text-[13px] text-ink-soft transition hover:border-line-strong hover:text-ink sm:flex"
          >
            Browse library
          </Link>
          <UploadButton />
        </div>
      </header>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total files"
          value={formatCount(usage.totalFiles)}
          hint={`${formatCount(usage.favoriteCount)} favorites`}
          icon={<Files className="size-3.5" />}
        />
        <StatCard
          label="Photos"
          value={formatCount(usage.photoCount)}
          hint={formatBytes(usage.photoBytes)}
          icon={<Images className="size-3.5" />}
        />
        <StatCard
          label="Videos"
          value={formatCount(usage.videoCount)}
          hint={formatBytes(usage.videoBytes)}
          icon={<Film className="size-3.5" />}
        />
        <StatCard
          label="Storage used"
          value={formatBytes(usage.usedBytes)}
          hint={`${formatBytes(free)} free of ${formatBytes(usage.quotaBytes)}`}
          icon={<HardDrive className="size-3.5" />}
          accent
        >
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-3">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-500",
                pct > 90 ? "bg-danger" : pct > 70 ? "bg-warning" : "bg-accent",
              )}
              style={{ width: `${Math.max(1.5, pct)}%` }}
            />
          </div>
        </StatCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        {/* Recent uploads */}
        <Card className="p-4 sm:p-5">
          <SectionTitle
            title="Recent uploads"
            subtitle="Verified and safely stored"
            action={
              <Link
                href="/photos"
                className="flex items-center gap-1 text-[12px] text-muted transition hover:text-ink"
              >
                View all <ArrowUpRight className="size-3.5" />
              </Link>
            }
          />
          {usage.recent.length === 0 ? (
            <UploadDropCard />
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {usage.recent.map((file) => (
                <Link
                  key={file.id}
                  href={file.kind === "video" ? "/videos" : "/photos"}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-line"
                >
                  <MediaThumb
                    file={file}
                    src={assets[file.id]?.thumbUrl ?? null}
                    className="tile-hover"
                  />
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100">
                    <span className="block truncate text-[10.5px] text-white">
                      {file.name}
                    </span>
                    <span className="text-[9.5px] text-white/60">
                      {relativeTime(file.uploadedAt)}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>

        {/* Right column */}
        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <SectionTitle
              title="Storage"
              subtitle="Cloudflare R2 · private bucket"
              action={
                <Link
                  href="/storage"
                  className="text-[12px] text-muted transition hover:text-ink"
                >
                  Manage
                </Link>
              }
            />
            <div className="mb-4">
              <div className="flex items-baseline justify-between">
                <p className="text-[22px] font-medium tabular-nums text-ink">
                  {formatBytes(usage.usedBytes)}
                </p>
                <p className="text-[11px] text-faint">
                  of {formatBytes(usage.quotaBytes)}
                </p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
                <div
                  className={cn(
                    "h-full rounded-full",
                    pct > 90 ? "bg-danger" : pct > 70 ? "bg-warning" : "bg-accent",
                  )}
                  style={{ width: `${Math.max(1.5, pct)}%` }}
                />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                <span className="flex items-center gap-1.5 text-muted">
                  <span className="size-1.5 rounded-full bg-accent" />
                  Photos {formatBytes(usage.photoBytes)}
                </span>
                <span className="flex items-center gap-1.5 text-muted">
                  <span className="size-1.5 rounded-full bg-positive/70" />
                  Videos {formatBytes(usage.videoBytes)}
                </span>
              </div>
            </div>
            <UsageChart series={usage.series} />
          </Card>

          <Card className="flex items-start gap-3 p-4">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-positive/20 bg-positive/8 text-positive">
              <ShieldCheck className="size-4" />
            </span>
            <div>
              <p className="text-[12.5px] font-medium text-ink-soft">
                Safe to clear your phone
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                Delete originals only after an upload shows{" "}
                <span className="text-ink-soft">verified</span> — that means the
                bytes were confirmed in cloud storage.
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <QuickCard
          href="/trash"
          icon={<Clock3 className="size-4" />}
          title="Trash"
          value={`${formatCount(usage.trashCount)} item${usage.trashCount === 1 ? "" : "s"}`}
          note="Recoverable until you delete forever"
        />
        <QuickCard
          href="/albums"
          icon={<Sparkles className="size-4" />}
          title="Albums"
          value={`${formatCount(usage.albumCount)} album${usage.albumCount === 1 ? "" : "s"}`}
          note="Organise without duplicating files"
        />
        <QuickCard
          href="/storage"
          icon={<HardDrive className="size-4" />}
          title="Free space"
          value={formatBytes(free)}
          note="Remaining in your current allowance"
        />
      </div>
    </div>
  );
}

function QuickCard({
  href,
  icon,
  title,
  value,
  note,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  value: string;
  note: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-line bg-surface/60 p-4 transition hover:border-line-strong hover:bg-surface"
    >
      <div className="flex items-center justify-between">
        <span className="text-faint">{icon}</span>
        <ArrowUpRight className="size-3.5 text-faint transition group-hover:text-ink" />
      </div>
      <p className="mt-3 text-[12px] text-muted">{title}</p>
      <p className="mt-0.5 text-[17px] font-medium tabular-nums text-ink">{value}</p>
      <p className="mt-1 text-[10.5px] text-faint">{note}</p>
    </Link>
  );
}
