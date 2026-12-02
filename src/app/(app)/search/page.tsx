"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { LibraryView } from "@/components/media/library-view";

function SearchContent() {
  const params = useSearchParams();
  const q = params.get("q") ?? "";

  return (
    <LibraryView
      key={q}
      params={{ query: q }}
      heading={q ? `Results for “${q}”` : "Search"}
      description="Searches filenames across photos and videos."
      emptyTitle="Search your library"
      emptyDescription="Type a filename in the search box above to find a photo or video."
    />
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="skeleton h-64 rounded-2xl" />}>
      <SearchContent />
    </Suspense>
  );
}
