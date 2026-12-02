import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent,
  children,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: ReactNode;
  accent?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "hairline group relative overflow-hidden rounded-2xl border border-line bg-surface/70 p-4 transition-colors hover:border-line-strong sm:p-5",
        accent && "border-accent/25 bg-accent/[0.04]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11.5px] font-medium uppercase tracking-[0.1em] text-faint">
          {label}
        </p>
        <span
          className={cn(
            "flex size-7 items-center justify-center rounded-lg border border-line bg-surface-2 text-faint",
            accent && "border-accent/25 bg-accent/10 text-accent",
          )}
        >
          {icon}
        </span>
      </div>
      <p className="mt-3 text-[26px] font-medium leading-none tracking-[-0.02em] text-ink tabular-nums">
        {value}
      </p>
      {hint ? <p className="mt-1.5 text-[11.5px] text-muted">{hint}</p> : null}
      {children}
    </div>
  );
}
