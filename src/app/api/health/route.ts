import { ok } from "@/lib/api";
import { isR2Configured } from "@/lib/env";
import { getDb } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  let database = false;
  try {
    if (db) {
      const row = await db.prepare("SELECT 1 AS ok").first<{ ok: number }>();
      database = row?.ok === 1;
    }
  } catch (error) {
    console.error("[my-cloud] health: D1 check failed", error);
  }

  return ok({
    status: "ok",
    time: new Date().toISOString(),
    services: {
      database,
      auth: database, // sessions and password hashes live in D1
      storage: isR2Configured,
    },
  });
}
