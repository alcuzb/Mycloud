import { asString, fail, isRecord, ok, safeError } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  createSession,
  revokeAllSessions,
} from "@/lib/auth/session";
import {
  hashPassword,
  passwordProblem,
  verifyPassword,
} from "@/lib/auth/password";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Changes the password for the signed-in owner.
 *
 * The current password is required, every other session is revoked, and a fresh
 * session is issued so the browser that made the change stays signed in.
 */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);
  if (ctx.demo) return fail("This is the demo workspace.", 403);

  const limit = rateLimit(`password:${ctx.userId}`, 5, 15 * 60_000);
  if (!limit.allowed) return fail("Too many attempts. Try again shortly.", 429);

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");

  const currentPassword = asString(body.currentPassword, 200);
  const newPassword = asString(body.newPassword, 200);
  const problem = passwordProblem(newPassword);
  if (!currentPassword) return fail("Enter your current password.");
  if (problem) return fail(problem);

  try {
    const db = await getDb();
    if (!db) return fail("Database unavailable", 503);

    const row = await db
      .prepare(
        `SELECT password_hash, password_salt, password_iterations
           FROM users WHERE id = ?`,
      )
      .bind(ctx.userId)
      .first<{
        password_hash: string;
        password_salt: string;
        password_iterations: number;
      }>();

    if (!row) return fail("Account not found", 404);

    const valid = await verifyPassword(currentPassword, {
      hash: row.password_hash,
      salt: row.password_salt,
      iterations: Number(row.password_iterations),
    });
    if (!valid) return fail("Your current password is incorrect.", 401);

    const next = await hashPassword(newPassword);
    await db
      .prepare(
        `UPDATE users
            SET password_hash = ?, password_salt = ?, password_iterations = ?,
                updated_at = ?
          WHERE id = ?`,
      )
      .bind(
        next.hash,
        next.salt,
        next.iterations,
        new Date().toISOString(),
        ctx.userId,
      )
      .run();

    await revokeAllSessions(ctx.userId);
    await createSession(db, ctx.userId, request);

    return ok({ ok: true });
  } catch (error) {
    return fail(safeError("POST /api/auth/password", error), 500);
  }
}
