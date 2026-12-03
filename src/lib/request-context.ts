import "server-only";
import { isIP } from "node:net";
import { headers } from "next/headers";

export interface RequestInfo {
  ipAddress: string | null;
  userAgent: string | null;
  requestId: string;
}

/**
 * The client IP comes from the proxy header that Vercel sets, and is trusted only
 * in production on Vercel. In local development the header is ignored.
 */
export async function getRequestInfo(): Promise<RequestInfo> {
  const h = await headers();
  let ip: string | null = null;
  if (process.env.VERCEL === "1" && process.env.NODE_ENV === "production") {
    const raw = h.get("x-vercel-forwarded-for") ?? h.get("x-forwarded-for") ?? "";
    const first = raw.split(",")[0]?.trim() ?? "";
    ip = isIP(first) ? first : null;
  }
  return {
    ipAddress: ip,
    userAgent: h.get("user-agent"),
    requestId: h.get("x-request-id") ?? crypto.randomUUID(),
  };
}
