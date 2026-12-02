import { cn } from "@/lib/cn";

export function CloudMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex size-8 items-center justify-center overflow-hidden rounded-[10px] bg-accent/12 ring-1 ring-inset ring-accent/30",
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-4 text-accent" fill="none">
        <path
          d="M7.2 18.2h9.1a3.6 3.6 0 0 0 .5-7.17 5.2 5.2 0 0 0-10.03-1.1A4.05 4.05 0 0 0 7.2 18.2Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <CloudMark />
      {!compact ? (
        <div className="leading-none">
          <span className="text-[13px] font-semibold tracking-[0.18em] text-ink">
            MY CLOUD
          </span>
          <span className="mt-0.5 block text-[9.5px] font-medium tracking-[0.16em] text-faint">
            PRIVATE STORAGE
          </span>
        </div>
      ) : null}
    </div>
  );
}
