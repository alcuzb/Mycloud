import { fail, isRecord, ok, asString, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { createAlbum, listAlbums } from "@/lib/library";
import { rateLimit } from "@/lib/rate-limit";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  try {
    return ok({ albums: await listAlbums(ctx) });
  } catch (error) {
    return fail(safeError("GET /api/albums", error), 500);
  }
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const limit = rateLimit(`albums:${ctx.userId}`, 30, 60_000);
  if (!limit.allowed) return fail("Too many albums created — try again shortly.", 429);

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");

  const name = asString(body.name, 80).trim();
  const description = asString(body.description, 300).trim() || null;
  if (name.length < 1) return fail("Album name is required");

  try {
    const albums = await listAlbums(ctx);
    if (albums.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
      return fail("An album with that name already exists", 409);
    }
    const album = await createAlbum(ctx, name, description);
    return ok({ album }, { status: 201 });
  } catch (error) {
    return fail(safeError("POST /api/albums", error), 500);
  }
}
