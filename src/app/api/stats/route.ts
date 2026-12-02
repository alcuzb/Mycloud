import { fail, ok, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { stats } from "@/lib/library";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const limit = rateLimit(`stats:${ctx.userId}`, 120, 60_000);
  if (!limit.allowed) return fail("Too many requests", 429);

  try {
    return ok(await stats(ctx));
  } catch (error) {
    return fail(safeError("GET /api/stats", error), 500);
  }
}
