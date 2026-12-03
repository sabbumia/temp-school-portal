import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy (Next.js 16 name for middleware). Runs before every request.
 * It does only cheap work: security headers, a CSP nonce, an Origin check for
 * state-changing requests, and an optimistic "has a session cookie" redirect.
 * It is NOT the authorization layer: pages, Server Actions and Route Handlers
 * re-check the session and permissions close to the data.
 */

const isProd = process.env.NODE_ENV === "production";
const PUBLIC_PREFIXES = ["/login", "/api/auth", "/api/cron", "/_next", "/favicon.ico"];
const SESSION_COOKIES = ["better-auth.session_token", "__Secure-better-auth.session_token"];

/**
 * Photos are served through /api/files/{id}, which redirects to a short-lived
 * signed link on the storage endpoint. The browser checks that redirect target
 * against img-src, so the storage origin (and only that origin) is allowed.
 */
function storageOrigin(): string | null {
  const raw = process.env.STORAGE_ENDPOINT ?? process.env.AWS_ENDPOINT_URL_S3;
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function buildCsp(nonce: string): string {
  const storage = storageOrigin();
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isProd ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${storage ? ` ${storage}` : ""}`,
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (isProd) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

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

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  if (isProd) {
    response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  }
  // Pages that show personal data must never be stored by shared caches.
  if (!isPublic) response.headers.set("Cache-Control", "private, no-store");
  return response;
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
