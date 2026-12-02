import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE, SESSION_COOKIE } from "@/lib/env";

const PUBLIC_PATHS = [
  "/login",
  "/register",
  "/forgot-password",
  "/api/auth/login",
  "/api/auth/register",
  "/api/health",
  "/api/demo/enter",
];

function isPublic(pathname: string) {
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)))
    return true;
  // Next.js internals and static assets.
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/demo/") ||
    pathname === "/robots.txt"
  );
}

/**
 * Route gate only. Possession of a session cookie is not authorization: every
 * page and API route re-checks the session against D1 in the Worker, where the
 * database is reachable.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const hasDemo = request.cookies.get(DEMO_COOKIE)?.value === "1";

  const deny = () => {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401, headers: { "cache-control": "no-store" } },
      );
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  };

  if (isPublic(pathname)) {
    if (
      hasSession &&
      (pathname === "/login" || pathname === "/register")
    ) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (!hasSession && !hasDemo) return deny();
  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static assets. Auth/API authorization is
     * re-checked inside every route handler as well (defence in depth).
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
