import { LibraryView } from "@/components/media/library-view";

export const metadata = { title: "Photos" };

export default function PhotosPage() {
  return (
    <LibraryView
      params={{ kind: "photo" }}
      heading="Photos"
      description="Every original preserved at full quality, with EXIF intact."
      emptyTitle="No photos yet"
      emptyDescription="Upload from your phone or computer. Full-resolution originals are stored untouched, with thumbnails generated on your device."
    />
  );
}
