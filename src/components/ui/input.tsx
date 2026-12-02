"use client";

import { cn } from "@/lib/cn";
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

export function Input({
  className,
  icon,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode }) {
  return (
    <div className="relative">
      {icon ? (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint">
          {icon}
        </span>
      ) : null}
      <input
        className={cn(
          "h-11 w-full rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-ink placeholder:text-faint transition",
          "hover:border-line-strong focus:border-accent/60 focus:outline-none focus:ring-4 focus:ring-accent/10",
          icon ? "pl-10" : undefined,
          className,
        )}
        {...props}
      />
    </div>
  );
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-sm text-ink placeholder:text-faint transition",
        "hover:border-line-strong focus:border-accent/60 focus:outline-none focus:ring-4 focus:ring-accent/10",
        className,
      )}
      {...props}
    />
  );
}

export function Label({
  children,
  htmlFor,
  hint,
}: {
  children: ReactNode;
  htmlFor?: string;
  hint?: string;
}) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between">
      <label
        htmlFor={htmlFor}
        className="text-[13px] font-medium text-ink-soft"
      >
        {children}
      </label>
      {hint ? <span className="text-[11px] text-faint">{hint}</span> : null}
    </div>
  );
}
