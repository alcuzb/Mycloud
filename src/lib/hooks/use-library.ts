"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ListResult, MediaFile, SignedAsset, SortKey } from "@/lib/types";

export interface LibraryParams {
  kind?: "photo" | "video" | "all";
  favoritesOnly?: boolean;
  trash?: boolean;
  albumId?: string | null;
  query?: string;
  sort?: SortKey;
}

interface State {
  items: MediaFile[];
  assets: Record<string, SignedAsset>;
  nextCursor: string | null;
  total: number;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
}

const PAGE_SIZE = 60;

export function useLibrary(params: LibraryParams) {
  const [state, setState] = useState<State>({
    items: [],
    assets: {},
    nextCursor: null,
    total: 0,
    loading: true,
    loadingMore: false,
    error: null,
  });

  const signature = JSON.stringify(params);
  const requestRef = useRef(0);

  const loadAssets = useCallback(async (items: MediaFile[]) => {
    if (items.length === 0) return;
    try {
      const res = await fetch("/api/files/sign", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids: items.map((i) => i.id) }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { assets: Record<string, SignedAsset> };
      setState((prev) => ({
        ...prev,
        assets: { ...prev.assets, ...data.assets },
      }));
    } catch {
      // Rows still render with placeholder tiles.
    }
  }, []);

  const fetchPage = useCallback(
    async (cursor: string | null, append: boolean) => {
      const requestId = ++requestRef.current;
      const query = new URLSearchParams();
      if (params.kind && params.kind !== "all") query.set("kind", params.kind);
      if (params.favoritesOnly) query.set("favorites", "1");
      if (params.trash) query.set("trash", "1");
      if (params.albumId) query.set("album", params.albumId);
      if (params.query) query.set("q", params.query);
      if (params.sort) query.set("sort", params.sort);
      if (cursor) query.set("cursor", cursor);
      query.set("limit", String(PAGE_SIZE));

      if (append) {
        setState((prev) => ({ ...prev, loadingMore: true }));
      } else {
        setState((prev) => ({ ...prev, loading: true, error: null }));
      }

      try {
        const res = await fetch(`/api/files?${query.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as ListResult & { error?: string };
        if (!res.ok) throw new Error(data.error ?? "Could not load your library");
        if (requestId !== requestRef.current) return;

        setState((prev) => ({
          ...prev,
          items: append ? [...prev.items, ...data.items] : data.items,
          nextCursor: data.nextCursor,
          total: data.total || (append ? prev.total : data.items.length),
          loading: false,
          loadingMore: false,
          error: null,
        }));
        void loadAssets(data.items);
      } catch (error) {
        if (requestId !== requestRef.current) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          loadingMore: false,
          error:
            error instanceof Error ? error.message : "Could not load your library",
        }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signature, loadAssets],
  );

  useEffect(() => {
    void fetchPage(null, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  // Refresh when an upload finishes.
  useEffect(() => {
    const onUpdated = () => void fetchPage(null, false);
    window.addEventListener("mycloud:library-updated", onUpdated);
    return () => window.removeEventListener("mycloud:library-updated", onUpdated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const loadMore = useCallback(() => {
    if (!state.nextCursor || state.loadingMore || state.loading) return;
    void fetchPage(state.nextCursor, true);
  }, [state.nextCursor, state.loadingMore, state.loading, fetchPage]);

  const refresh = useCallback(() => {
    void fetchPage(null, false);
  }, [fetchPage]);

  /** Optimistic local patch after a mutation succeeded server-side. */
  const patchItems = useCallback(
    (ids: string[], patch: Partial<MediaFile>) => {
      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          ids.includes(item.id) ? { ...item, ...patch } : item,
        ),
      }));
    },
    [],
  );

  const removeItems = useCallback((ids: string[]) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((item) => !ids.includes(item.id)),
      total: Math.max(0, prev.total - ids.length),
    }));
  }, []);

  return {
    ...state,
    loadMore,
    refresh,
    patchItems,
    removeItems,
    setAssets: (assets: Record<string, SignedAsset>) =>
      setState((prev) => ({ ...prev, assets: { ...prev.assets, ...assets } })),
  };
}
