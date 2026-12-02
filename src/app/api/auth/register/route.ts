import { asString, fail, isRecord, ok, safeError } from "@/lib/api";
import { getDb, newId } from "@/lib/db/client";
import { createSession } from "@/lib/auth/session";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { STORAGE_QUOTA_BYTES } from "@/lib/env";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Creates an account.
 *
 * The first account can always be created (initial owner). Further sign-ups are
 * only allowed when ALLOW_REGISTRATION=true, which keeps a personal vault from
 * being open to strangers by default.
 */
export async function POST(request: Request) {
  const limit = rateLimit(`register:${clientIp(request)}`, 5, 10 * 60_000);
  if (!limit.allowed) {
    return fail("Too many attempts. Please try again in a few minutes.", 429);
  }

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");

  const email = asString(body.email, 254).trim().toLowerCase();
  const password = asString(body.password, 200);
  const name =
    asString(body.name, 60).trim() || email.split("@")[0] || "You";

  if (!EMAIL_RE.test(email)) return fail("Enter a valid email address.");
  const problem = passwordProblem(password);
  if (problem) return fail(problem);

  try {
    const db = await getDb();
    if (!db) return fail("Database unavailable", 503);

    const count = await db
      .prepare(`SELECT COUNT(*) AS n FROM users`)
      .first<{ n: number }>();
    const registrationOpen = process.env.ALLOW_REGISTRATION === "true";
    if (Number(count?.n ?? 0) > 0 && !registrationOpen) {
      return fail(
        "Registration is closed on this vault. Ask the owner for an account.",
        403,
      );
    }

    const hash = await hashPassword(password);
    const id = newId();
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO users (
           id, email, display_name, password_hash, password_salt,
           password_iterations, storage_quota_bytes, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        email,
        name,
        hash.hash,
        hash.salt,
        hash.iterations,
        STORAGE_QUOTA_BYTES,
        now,
        now,
      )
      .run();

    await createSession(db, id, request);
    return ok(
      { user: { id, email, displayName: name } },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("UNIQUE")) {
      return fail("An account with that email already exists.", 409);
    }
    return fail(safeError("POST /api/auth/register", error), 500);
  }
}
