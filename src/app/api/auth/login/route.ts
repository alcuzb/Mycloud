import { asString, fail, isRecord, ok, safeError } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { createSession, pruneSessions } from "@/lib/auth/session";
import { hashPassword, needsRehash, verifyPassword } from "@/lib/auth/password";
import { rateLimit, clientIp } from "@/lib/rate-limit";

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  password_hash: string;
  password_salt: string;
  password_iterations: number;
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limit = rateLimit(`login:${ip}`, 10, 15 * 60_000);
  if (!limit.allowed) {
    return fail("Too many sign-in attempts. Please wait a few minutes.", 429);
  }

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return fail("Invalid request body");

  const email = asString(body.email, 254).trim().toLowerCase();
  const password = asString(body.password, 200);
  if (!email || !password) return fail("Email and password are required.");

  try {
    const db = await getDb();
    if (!db) return fail("Database unavailable", 503);

    const user = await db
      .prepare(
        `SELECT id, email, display_name, password_hash, password_salt, password_iterations
           FROM users WHERE lower(email) = ?`,
      )
      .bind(email)
      .first<UserRow>();

    const valid = user
      ? await verifyPassword(password, {
          hash: user.password_hash,
          salt: user.password_salt,
          iterations: Number(user.password_iterations),
        })
      : false;

    if (!user || !valid) {
      // Same message for unknown email and wrong password: no account probing.
      return fail(
        "That email and password combination doesn't match an account.",
        401,
      );
    }

    // Transparently upgrade hashes created with older/weaker parameters.
    if (needsRehash({
      hash: user.password_hash,
      salt: user.password_salt,
      iterations: Number(user.password_iterations),
    })) {
      try {
        const upgraded = await hashPassword(password);
        await db
          .prepare(
            `UPDATE users
                SET password_hash = ?, password_salt = ?, password_iterations = ?,
                    updated_at = ?
              WHERE id = ?`,
          )
          .bind(
            upgraded.hash,
            upgraded.salt,
            upgraded.iterations,
            new Date().toISOString(),
            user.id,
          )
          .run();
      } catch (error) {
        // Never block a valid sign-in on the upgrade.
        console.error("[my-cloud] password rehash failed", error);
      }
    }

    await pruneSessions(db, user.id);
    await createSession(db, user.id, request);

    return ok({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
      },
    });
  } catch (error) {
    return fail(safeError("POST /api/auth/login", error), 500);
  }
}
