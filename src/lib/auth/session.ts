import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from "@/lib/env";
import { getDb, requireDb, type D1Database } from "@/lib/db/client";

/**
 * Sessions are opaque 256-bit random tokens. The cookie carries the token; the
 * database stores only its SHA-256 hash, so a leaked table cannot be replayed.
 *
 * Cookies are HttpOnly + SameSite=Lax (cross-site POSTs cannot ride a session)
 * and Secure in production.
 */

export interface SessionUser {
  userId: string;
  email: string;
  displayName: string;
  quotaBytes: number;
  sessionId: string;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function tokenHash(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return toHex(new Uint8Array(digest));
}

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export async function createSession(
  db: D1Database,
  userId: string,
  request?: Request,
): Promise<void> {
  const token = newToken();
  const id = await tokenHash(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);

  await db
    .prepare(
      `INSERT INTO sessions (id, user_id, created_at, expires_at, user_agent, ip)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      userId,
      now.toISOString(),
      expires.toISOString(),
      request?.headers.get("user-agent")?.slice(0, 300) ?? null,
      request?.headers.get("cf-connecting-ip") ??
        request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        null,
    )
    .run();

  const store = await cookies();
  store.set(SESSION_COOKIE, token, cookieOptions());
}

/** Deletes expired rows for one account; called on sign-in. */
export async function pruneSessions(
  db: D1Database,
  userId: string,
): Promise<void> {
  await db
    .prepare(`DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?`)
    .bind(userId, new Date().toISOString())
    .run();
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token || token.length < 32) return null;

  const db = await getDb();
  if (!db) return null;

  const id = await tokenHash(token);
  const row = await db
    .prepare(
      `SELECT s.id AS session_id, s.expires_at,
              u.id AS user_id, u.email, u.display_name, u.storage_quota_bytes
         FROM sessions s
         JOIN users u ON u.id = s.user_id
        WHERE s.id = ?`,
    )
    .bind(id)
    .first<{
      session_id: string;
      expires_at: string;
      user_id: string;
      email: string;
      display_name: string;
      storage_quota_bytes: number;
    }>();

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await db.prepare(`DELETE FROM sessions WHERE id = ?`).bind(id).run();
    return null;
  }

  return {
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    quotaBytes: Number(row.storage_quota_bytes),
    sessionId: row.session_id,
  };
}

/** Revokes the current session and clears the cookie. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  store.delete(SESSION_COOKIE);
  if (!token) return;

  const db = await getDb();
  if (!db) return;
  const id = await tokenHash(token);
  await db.prepare(`DELETE FROM sessions WHERE id = ?`).bind(id).run();
}

export async function revokeAllSessions(userId: string): Promise<void> {
  const db = await requireDb();
  await db.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(userId).run();
}
