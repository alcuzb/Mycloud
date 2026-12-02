"use client";

import { Upload, Plus } from "lucide-react";
import { useUploads } from "@/components/upload/upload-provider";
import { Button } from "@/components/ui/button";

export function UploadButton({
  label = "Upload files",
  variant = "primary",
  size = "md",
}: {
  label?: string;
  variant?: "primary" | "secondary";
  size?: "sm" | "md" | "lg";
}) {
  const { openPicker } = useUploads();
  return (
    <Button
      onClick={openPicker}
      variant={variant}
      size={size}
      icon={<Upload className="size-4" />}
    >
      {label}
    </Button>
  );
}

export function UploadDropCard() {
  const { openPicker, addFiles } = useUploads();
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
      }}
      className="group relative flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface/40 px-6 py-10 text-center transition hover:border-accent/40 hover:bg-accent/[0.03]"
    >
      <button
        onClick={openPicker}
        className="absolute inset-0"
        aria-label="Choose files to upload"
      />
      <span className="mb-3 flex size-11 items-center justify-center rounded-xl border border-line bg-surface-2 text-muted transition group-hover:border-accent/30 group-hover:text-accent">
        <Plus className="size-5" />
      </span>
      <p className="text-[13.5px] font-medium text-ink">Drag &amp; drop to upload</p>
      <p className="mt-1 max-w-xs text-[11.5px] leading-relaxed text-muted">
        Or tap to choose from your phone. Originals are stored untouched.
      </p>
    </div>
  );
}
