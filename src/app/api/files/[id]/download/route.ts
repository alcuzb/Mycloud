import { NextResponse } from "next/server";
import { fail } from "@/lib/api";
import { getAuthContext } from "@/lib/auth";
import { presignGet } from "@/lib/storage/r2";
import { isR2Configured } from "@/lib/env";
import { getDb } from "@/lib/db/client";
import { dbGetStorageRow } from "@/lib/db/files";
import { demoAssets } from "@/lib/demo/assets";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await getAuthContext();
  if (!ctx) return fail("Not authenticated", 401);

  const { id } = await params;

  if (ctx.demo) {
    const asset = demoAssets(id);
    if (!asset.thumbUrl)
      return fail("Downloads are disabled in the demo workspace.", 403);
    return NextResponse.redirect(new URL(asset.thumbUrl, "https://demo.local"));
  }

  if (!isR2Configured) return fail("Cloud storage is not connected yet.", 503);

  try {
    const db = await getDb();
    if (!db) return fail("Database unavailable", 503);

    // Ownership is enforced by the user_id filter — a signed URL is only ever
    // minted for a row the caller owns.
    const row = await dbGetStorageRow(db, ctx.userId, id);
    if (!row) return fail("File not found", 404);

    const url = await presignGet(row.storage_key, {
      expiresIn: 300,
      downloadName: row.name,
    });
    return NextResponse.redirect(url, 302);
  } catch {
    return fail("Could not prepare the download", 500);
  }
}
