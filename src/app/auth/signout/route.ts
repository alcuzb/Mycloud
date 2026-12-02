import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { DEMO_COOKIE } from "@/lib/env";
import { destroySession } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  await destroySession();

  const store = await cookies();
  store.delete(DEMO_COOKIE);

  return NextResponse.redirect(new URL("/login", request.url), {
    status: 303,
  });
}
