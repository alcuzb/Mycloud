import { LibraryView } from "@/components/media/library-view";

export const metadata = { title: "Videos" };

export default function VideosPage() {
  return (
    <LibraryView
      params={{ kind: "video" }}
      heading="Videos"
      description="Stream, download and organise clips — no re-encoding, no quality loss."
      emptyTitle="No videos yet"
      emptyDescription="Large videos upload in parts, so a dropped connection never loses a whole file. Playback streams straight from private storage."
    />
  );
}
