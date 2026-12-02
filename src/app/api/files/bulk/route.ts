import { fail, isRecord, ok, asStringArray, asString, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { listAlbums, purgeFiles, updateFiles } from "@/lib/library";
import { rateLimit } from "@/lib/rate-limit";

const ACTIONS = ["favorite", "unfavorite", "trash", "restore", "purge", "album"] as const;
type Action = (typeof ACTIONS)[number];

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const limit = rateLimit(`bulk:${ctx.userId}`, 120, 60_000);
  if (!limit.allowed) return fail("Too many requests. Please wait a moment.", 429);

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");

  const action = asString(body.action, 20) as Action;
  const ids = asStringArray(body.ids, 500);

  if (!ACTIONS.includes(action)) return fail("Unknown action");
  if (ids.length === 0) return fail("No files selected");
  if (ids.length > 500) return fail("Select at most 500 files at a time");

  try {
    switch (action) {
      case "favorite":
      case "unfavorite": {
        const files = await updateFiles(ctx, ids, {
          isFavorite: action === "favorite",
        });
        return ok({ updated: files.length });
      }
      case "trash": {
        const files = await updateFiles(ctx, ids, {
          deletedAt: new Date().toISOString(),
        });
        return ok({ updated: files.length });
      }
      case "restore": {
        const files = await updateFiles(ctx, ids, { deletedAt: null });
        return ok({ updated: files.length });
      }
      case "album": {
        const albumId = body.albumId === null ? null : asString(body.albumId, 64);
        if (albumId) {
          // Ownership check: the album must belong to the caller.
          const albums = await listAlbums(ctx);
          if (!albums.some((a) => a.id === albumId)) {
            return fail("Album not found", 404);
          }
        }
        const files = await updateFiles(ctx, ids, { albumId });
        return ok({ updated: files.length });
      }
      case "purge": {
        const removed = await purgeFiles(ctx, ids);
        return ok({ deleted: removed });
      }
    }
  } catch (error) {
    return fail(safeError(`POST /api/files/bulk ${action}`, error), 500);
  }
}
