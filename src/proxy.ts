import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const SIGNED_WEBHOOK_PATHS = new Set(["/api/v1/payments/chapa/webhook"]);

function contentSecurityPolicy(nonce?: string) {
  return [
    "default-src 'self'",
    `script-src 'self'${nonce ? ` 'nonce-${nonce}' 'strict-dynamic'` : ""}`,
    `style-src 'self'${nonce ? ` 'nonce-${nonce}'` : ""} 'unsafe-inline'`,
    "style-src-attr 'unsafe-inline'",
    `style-src-elem 'self'${nonce ? ` 'nonce-${nonce}'` : ""}`,
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-src 'self' blob:",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
  ].join("; ");
}

function configuredOrigins(request: NextRequest) {
  const configured = [process.env.AUTH_URL, process.env.NEXT_PUBLIC_APP_URL].filter(
    (value): value is string => Boolean(value),
  );
  const origins = new Set(
    configured.map((value) => {
      try {
        return new URL(value).origin;
      } catch {
        return "";
      }
    }),
  );
  if (process.env.NODE_ENV !== "production") origins.add(request.nextUrl.origin);
  return origins;
}

export function hasValidMutationOrigin(request: NextRequest) {
  if (SAFE_METHODS.has(request.method) || !request.nextUrl.pathname.startsWith("/api/v1/")) return true;
  if (SIGNED_WEBHOOK_PATHS.has(request.nextUrl.pathname)) return true;

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return configuredOrigins(request).has(new URL(origin).origin);
    } catch {
      return false;
    }
  }
  return request.headers.get("sec-fetch-site") !== "cross-site";
}

export function applySecurityHeaders(
  response: NextResponse,
  isProduction = process.env.NODE_ENV === "production",
  nonce?: string,
) {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (isProduction) {
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
    response.headers.set("Content-Security-Policy", contentSecurityPolicy(nonce));
  }
  return response;
}

export function proxy(request: NextRequest) {
  const isProduction = process.env.NODE_ENV === "production";
  if (!hasValidMutationOrigin(request)) {
    return applySecurityHeaders(
      NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Request origin is not allowed" } },
        { status: 403 },
      ),
      isProduction,
    );
  }

  const isApi = request.nextUrl.pathname.startsWith("/api/");
  const nonce = isProduction && !isApi ? randomBytes(16).toString("base64") : undefined;
  const requestHeaders = new Headers(request.headers);
  if (nonce) {
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", contentSecurityPolicy(nonce));
  }

  const response = applySecurityHeaders(
    NextResponse.next({ request: { headers: requestHeaders } }),
    isProduction,
    nonce,
  );
  const isInlineMaterialPreview =
    request.method === "GET" &&
    /^\/api\/v1\/materials\/[^/]+\/download$/.test(request.nextUrl.pathname) &&
    request.nextUrl.searchParams.get("disposition") === "inline";
  if (isInlineMaterialPreview) {
    response.headers.set("X-Frame-Options", "SAMEORIGIN");
    if (isProduction) {
      response.headers.set(
        "Content-Security-Policy",
        "default-src 'none'; script-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'",
      );
    }
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
