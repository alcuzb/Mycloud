import { fail, ok, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { listFiles } from "@/lib/library";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import type { FileKind, SortKey } from "@/lib/types";

const SORTS: SortKey[] = ["newest", "oldest", "largest", "smallest", "name"];

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const limit = rateLimit(`files:${ctx.userId}:${clientIp(request)}`, 240, 60_000);
  if (!limit.allowed) {
    return fail("Slow down a little — too many requests.", 429);
  }

  const url = new URL(request.url);
  const kindParam = url.searchParams.get("kind");
  const kind: FileKind | "all" =
    kindParam === "photo" || kindParam === "video" ? kindParam : "all";
  const sortParam = url.searchParams.get("sort") as SortKey | null;
  const sort = sortParam && SORTS.includes(sortParam) ? sortParam : "newest";

  try {
    return ok(
      await listFiles(ctx, {
        kind,
        sort,
        albumId: url.searchParams.get("album"),
        query: url.searchParams.get("q")?.slice(0, 120) ?? undefined,
        favoritesOnly: url.searchParams.get("favorites") === "1",
        trash: url.searchParams.get("trash") === "1",
        cursor: url.searchParams.get("cursor"),
        limit: Number(url.searchParams.get("limit") ?? 60),
      }),
    );
  } catch (error) {
    return fail(safeError("GET /api/files", error), 500);
  }
}
