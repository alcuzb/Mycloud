import { fail, isRecord, ok, asString, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { listAlbums, removeAlbum, renameAlbum } from "@/lib/library";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const { id } = await params;
  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");

  const name = asString(body.name, 80).trim();
  if (!name) return fail("Album name is required");

  try {
    const albums = await listAlbums(ctx);
    const target = albums.find((a) => a.id === id);
    if (!target) return fail("Album not found", 404);
    if (
      albums.some(
        (a) => a.id !== id && a.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      return fail("An album with that name already exists", 409);
    }
    await renameAlbum(ctx, id, name);
    return ok({ ok: true });
  } catch (error) {
    return fail(safeError("PATCH /api/albums/[id]", error), 500);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const { id } = await params;
  try {
    const albums = await listAlbums(ctx);
    if (!albums.some((a) => a.id === id)) return fail("Album not found", 404);

    // Files are never deleted with an album — the FK sets album_id to NULL.
    await removeAlbum(ctx, id);
    return ok({ ok: true });
  } catch (error) {
    return fail(safeError("DELETE /api/albums/[id]", error), 500);
  }
}
