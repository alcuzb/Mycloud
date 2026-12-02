"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { UploadManager, type UploadTask } from "@/lib/upload/manager";
import { UploadQueue } from "@/components/upload/upload-queue";
import { UploadCloud } from "lucide-react";

interface UploadContextValue {
  tasks: UploadTask[];
  activeCount: number;
  isPausedAll: boolean;
  openPicker: () => void;
  addFiles: (files: FileList | File[]) => void;
  pause: (id: string) => void;
  resume: (id: string) => void;
  retry: (id: string) => void;
  cancel: (id: string) => void;
  remove: (id: string) => void;
  clearFinished: () => void;
  pauseAll: () => void;
  resumeAll: () => void;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
}

const UploadContext = createContext<UploadContextValue | null>(null);

export function useUploads() {
  const ctx = useContext(UploadContext);
  if (!ctx) throw new Error("useUploads must be used inside UploadProvider");
  return ctx;
}

export function UploadProvider({ children }: { children: ReactNode }) {
  const managerRef = useRef<UploadManager | null>(null);
  if (!managerRef.current) managerRef.current = new UploadManager();
  const manager = managerRef.current;

  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  useEffect(() => {
    const unsubscribe = manager.subscribe(() => setTasks(manager.getSnapshot()));
    return () => {
      unsubscribe();
    };
  }, [manager]);

  const addFiles = useCallback(
    (files: FileList | File[]) => {
      const { accepted, skipped } = manager.add(files);
      if (accepted > 0) {
        setPanelOpen(true);
        toast.success(
          `${accepted} file${accepted === 1 ? "" : "s"} added to the upload queue`,
        );
      }
      if (skipped > 0) {
        toast.error(
          `${skipped} file${skipped === 1 ? " was" : "s were"} skipped — only photos and videos are supported`,
        );
      }
    },
    [manager],
  );

  const openPicker = useCallback(() => {
    setPanelOpen(true);
    inputRef.current?.click();
  }, []);

  // Global drag & drop (desktop) — ignores drags that carry no files.
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes("Files");

    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current += 1;
      setDragging(true);
    };
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
    };

    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragover", onOver);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [addFiles]);

  const value = useMemo<UploadContextValue>(
    () => ({
      tasks,
      activeCount: manager.activeCount,
      isPausedAll: manager.isPausedAll,
      openPicker,
      addFiles,
      pause: (id) => manager.pause(id),
      resume: (id) => manager.resume(id),
      retry: (id) => manager.retry(id),
      cancel: (id) => manager.cancel(id),
      remove: (id) => manager.remove(id),
      clearFinished: () => manager.clearFinished(),
      pauseAll: () => manager.pauseAll(),
      resumeAll: () => manager.resumeAll(),
      panelOpen,
      setPanelOpen,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, panelOpen, manager, addFiles, openPicker],
  );

  return (
    <UploadContext.Provider value={value}>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      {children}
      <UploadQueue />

      {dragging ? (
        <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-canvas/80 backdrop-blur-sm animate-fade-in">
          <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-accent/50 bg-surface/90 px-16 py-14">
            <UploadCloud className="size-9 text-accent" />
            <p className="mt-4 text-[15px] font-medium text-ink">
              Drop to upload
            </p>
            <p className="mt-1 text-[12.5px] text-muted">
              Photos and videos · originals preserved
            </p>
          </div>
        </div>
      ) : null}
    </UploadContext.Provider>
  );
}
