import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy (Next.js 16 name for middleware). Runs before every request.
 * It does only cheap work: an Origin check for state-changing requests and an
 * optimistic "has a session cookie" redirect.
 * It is NOT the authorization layer: pages, Server Actions and Route Handlers
 * re-check the session and permissions close to the data.
 *
 * Security headers (CSP included) are set in next.config.ts `headers()` instead
 * of here. Two reasons:
 *   1. Cache Components / Partial Prerendering builds a static shell at build
 *      time, so a per-request nonce can never reach those inline scripts.
 *   2. This proxy's matcher skips prefetch requests, so headers set here would
 *      be missing on those responses. `headers()` covers every response.
 */

const PUBLIC_PREFIXES = ["/login", "/api/auth", "/api/cron", "/_next", "/favicon.ico"];
const SESSION_COOKIES = ["better-auth.session_token", "__Secure-better-auth.session_token"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const method = request.method;

  // CSRF: state-changing requests must come from our own origin.
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const origin = request.headers.get("origin");
    if (origin && origin !== request.nextUrl.origin) {
      return new NextResponse("Cross-origin request blocked", { status: 403 });
    }
  }

  // Optimistic redirect only; real checks happen in the layout and in secureAction.
  const isPublic = PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const hasSession = SESSION_COOKIES.some((c) => request.cookies.has(c));
  // API routes are never redirected to an HTML page: each handler checks the
  // session itself and answers with a proper status code.
  const isApi = pathname.startsWith("/api/");
  if (!isPublic && !isApi && !hasSession && pathname !== "/" && method === "GET") {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
