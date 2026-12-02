"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search, Upload, CloudOff } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { useUploads } from "@/components/upload/upload-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export function Topbar({
  demo,
  storageReady,
}: {
  demo: boolean;
  storageReady: boolean;
}) {
  const router = useRouter();
  const { openPicker } = useUploads();
  const [term, setTerm] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = term.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/80 backdrop-blur-xl">
      {demo ? (
        <div className="flex items-center justify-center gap-2 border-b border-line bg-surface-2 px-4 py-1.5 text-center text-[11px] text-muted">
          <CloudOff className="size-3 text-warning" />
          <span>
            Demo workspace — sample data. Deploy with Cloudflare D1 and R2 to
            store your real files.
          </span>
        </div>
      ) : null}

      <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <div className="lg:hidden">
          <Logo compact />
        </div>

        <form onSubmit={submit} className="relative min-w-0 flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search your library"
            aria-label="Search your library"
            className={cn(
              "h-9 w-full rounded-lg border border-line bg-surface-2 pl-9 pr-3 text-[13px] text-ink placeholder:text-faint transition",
              "hover:border-line-strong focus:border-accent/50 focus:outline-none focus:ring-4 focus:ring-accent/10",
            )}
          />
        </form>

        <div className="ml-auto flex items-center gap-2">
          <Button
            size="sm"
            onClick={openPicker}
            disabled={!storageReady}
            title={
              storageReady
                ? "Upload photos and videos"
                : "Connect Cloudflare R2 to enable uploads"
            }
            icon={<Upload className="size-3.5" />}
            className="h-9"
          >
            <span className="hidden sm:inline">Upload</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
