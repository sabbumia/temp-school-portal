import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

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

/**
 * Cache Components / Partial Prerendering emits a static shell at build time,
 * so a per-request nonce can never reach those inline bootstrap scripts.
 * Next.js documents 'unsafe-inline' as the supported policy in that case.
 * The inline scripts here are framework-generated, never user content, and
 * every other injection surface stays locked down.
 */
function buildCsp(): string {
  const storage = storageOrigin();
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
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

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  experimental: {
    // Photo (4 MB) and CSV (1 MB) uploads travel inside Server Action requests.
    serverActions: { bodySizeLimit: "6mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      {
        source: "/",
        destination: "/login",
        permanent: false,
      },
    ];
  },
  async headers() {
    const securityHeaders = [
      { key: "Content-Security-Policy", value: buildCsp() },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    ];
    if (isProd) {
      securityHeaders.push({
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      });
    }

    return [
      // Security headers on every response.
      { source: "/:path*", headers: securityHeaders },
      // Pages that show personal data must never be stored by shared caches.
      // /login and the Next.js asset routes are deliberately left cacheable.
      {
        source: "/((?!login|_next/static|_next/image|favicon.ico).*)",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};

export default nextConfig;
