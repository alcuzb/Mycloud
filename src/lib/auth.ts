import { cookies } from "next/headers";
import { DEMO_COOKIE } from "@/lib/env";
import { getDb } from "@/lib/db/client";
import { getSessionUser } from "@/lib/auth/session";

export interface AuthContext {
  userId: string;
  email: string;
  displayName: string;
  demo: boolean;
}

export const DEMO_USER_ID = "00000000-0000-4000-8000-000000000001";

/**
 * Resolves the caller for pages and API routes.
 *
 * Identity comes only from the server-side session lookup in D1. Demo mode is
 * reachable only when the database binding is entirely absent (no D1 bound),
 * so it can never act as a bypass on a deployed instance.
 */
export async function getAuthContext(): Promise<AuthContext | null> {
  const user = await getSessionUser();
  if (user) {
    return {
      userId: user.userId,
      email: user.email,
      displayName: user.displayName,
      demo: false,
    };
  }

  const db = await getDb();
  if (db) return null;

  const store = await cookies();
  if (store.get(DEMO_COOKIE)?.value === "1") {
    return {
      userId: DEMO_USER_ID,
      email: "demo@mycloud.local",
      displayName: "Alex Rivera",
      demo: true,
    };
  }
  return null;
}

/** Alias used by route handlers that require an authenticated owner. */
export const requireUser = getAuthContext;
