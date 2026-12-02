import { cookies } from "next/headers";
import { fail, ok } from "@/lib/api";
import { DEMO_COOKIE } from "@/lib/env";
import { getDb } from "@/lib/db/client";

/**
 * Demo access is only available while no D1 database is bound, so this can
 * never become a bypass on a live deployment.
 */
export async function POST() {
  const db = await getDb();
  if (db) {
    return fail("Demo mode is disabled because the database is configured.", 403);
  }
  const store = await cookies();
  store.set(DEMO_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return ok({ ok: true });
}

export async function DELETE() {
  const store = await cookies();
  store.delete(DEMO_COOKIE);
  return ok({ ok: true });
}
