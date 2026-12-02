import { LibraryView } from "@/components/media/library-view";

export const metadata = { title: "Trash" };

export default function TrashPage() {
  return (
    <LibraryView
      params={{ trash: true }}
      heading="Trash"
      description="Soft-deleted files stay here. Nothing disappears until you delete it forever."
      emptyTitle="Trash is empty"
      emptyDescription="Deleted photos and videos land here first, so an accidental delete is always recoverable."
    />
  );
}
