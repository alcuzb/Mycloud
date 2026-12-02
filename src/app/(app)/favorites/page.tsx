import { LibraryView } from "@/components/media/library-view";

export const metadata = { title: "Favorites" };

export default function FavoritesPage() {
  return (
    <LibraryView
      params={{ favoritesOnly: true }}
      heading="Favorites"
      description="The photos and videos you keep coming back to."
      emptyTitle="No favorites yet"
      emptyDescription="Tap the heart on any photo or video, or select several and use the Favorite action."
    />
  );
}
