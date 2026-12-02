"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import { primaryNav, secondaryNav, utilityNav, type NavItem } from "@/components/shell/nav-items";
import { HardDrive, LogOut } from "lucide-react";
import { formatBytes } from "@/lib/format";
import { useUploads } from "@/components/upload/upload-provider";

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-colors",
        active
          ? "bg-surface-3 text-ink"
          : "text-muted hover:bg-surface-2 hover:text-ink-soft",
      )}
    >
      {active ? (
        <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-accent" />
      ) : null}
      <Icon
        className={cn(
          "size-4 transition-colors",
          active ? "text-accent" : "text-faint group-hover:text-muted",
        )}
      />
      <span className={active ? "font-medium" : undefined}>{item.label}</span>
    </Link>
  );
}

export function Sidebar({
  usedBytes,
  quotaBytes,
  displayName,
  email,
}: {
  usedBytes: number;
  quotaBytes: number;
  displayName: string;
  email: string;
}) {
  const pathname = usePathname();
  const { openPicker } = useUploads();
  const pct = quotaBytes > 0 ? (usedBytes / quotaBytes) * 100 : 0;

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line bg-surface/60 lg:flex">
      <div className="px-5 pb-5 pt-6">
        <Link href="/dashboard" aria-label="MY CLOUD dashboard">
          <Logo />
        </Link>
      </div>

      <button
        onClick={openPicker}
        className="mx-4 mb-6 h-9 rounded-lg bg-accent text-[12.5px] font-medium text-[#0a0b16] transition hover:bg-accent/90 active:scale-[0.99]"
      >
        Upload files
      </button>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-4 thin-scrollbar">
        <div className="space-y-0.5">
          {primaryNav.map((item) => (
            <NavLink key={item.href} item={item} active={isActive(item.href)} />
          ))}
        </div>
        <div className="space-y-0.5">
          <p className="px-3 pb-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-faint">
            Library
          </p>
          {secondaryNav.map((item) => (
            <NavLink key={item.href} item={item} active={isActive(item.href)} />
          ))}
        </div>
        <div className="space-y-0.5">
          {utilityNav.map((item) => (
            <NavLink key={item.href} item={item} active={isActive(item.href)} />
          ))}
        </div>
      </nav>

      <div className="border-t border-line p-3">
        <Link
          href="/storage"
          className="block rounded-xl border border-line bg-surface-2/60 p-3 transition hover:border-line-strong"
        >
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="flex items-center gap-1.5 text-ink-soft">
              <HardDrive className="size-3.5 text-faint" />
              Storage
            </span>
            <span className="tabular-nums text-faint">
              {Math.round(pct)}%
            </span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-3">
            <div
              className={cn(
                "h-full rounded-full",
                pct > 90 ? "bg-danger" : pct > 70 ? "bg-warning" : "bg-accent",
              )}
              style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
            />
          </div>
          <p className="mt-1.5 text-[10.5px] tabular-nums text-faint">
            {formatBytes(usedBytes)} of {formatBytes(quotaBytes)}
          </p>
        </Link>

        <div className="mt-3 flex items-center gap-2.5 rounded-lg px-1 py-1.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[11px] font-medium uppercase text-ink-soft">
            {displayName.slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-medium text-ink-soft">
              {displayName}
            </p>
            <p className="truncate text-[10.5px] text-faint">{email}</p>
          </div>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              aria-label="Sign out"
              className="rounded-md p-1.5 text-faint transition hover:bg-surface-3 hover:text-ink"
            >
              <LogOut className="size-3.5" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
