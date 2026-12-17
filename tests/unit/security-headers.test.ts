import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { applySecurityHeaders, hasValidMutationOrigin } from "@/proxy";

describe("applySecurityHeaders", () => {
  it("sets standard security headers in non-production without CSP", () => {
    const res = applySecurityHeaders(NextResponse.next(), false);
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
    expect(res.headers.get("Content-Security-Policy")).toBeNull();
  });

  it("sets a nonce-based script policy and production transport protections", () => {
    const res = applySecurityHeaders(NextResponse.next(), true, "test-nonce");
    const csp = res.headers.get("Content-Security-Policy");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' 'nonce-test-nonce' 'strict-dynamic'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(res.headers.get("Strict-Transport-Security")).toBe("max-age=31536000");
  });

  it("rejects cross-origin API writes while allowing same-origin and signed webhook requests", () => {
    const previousAuthUrl = process.env.AUTH_URL;
    process.env.AUTH_URL = "https://learn.example";
    try {
      expect(
        hasValidMutationOrigin(
          new NextRequest("https://learn.example/api/v1/admin/settings", {
            method: "PUT",
            headers: { origin: "https://attacker.example" },
          }),
        ),
      ).toBe(false);
      expect(
        hasValidMutationOrigin(
          new NextRequest("https://learn.example/api/v1/admin/settings", {
            method: "PUT",
            headers: { origin: "https://learn.example" },
          }),
        ),
      ).toBe(true);
      expect(
        hasValidMutationOrigin(
          new NextRequest("https://learn.example/api/v1/payments/chapa/webhook", {
            method: "POST",
            headers: { origin: "https://attacker.example" },
          }),
        ),
      ).toBe(true);
    } finally {
      if (previousAuthUrl === undefined) delete process.env.AUTH_URL;
      else process.env.AUTH_URL = previousAuthUrl;
    }
  });

  it("allows the active local app origin when its development port differs from configured URLs", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("AUTH_URL", "http://localhost:3000");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    try {
      expect(
        hasValidMutationOrigin(
          new NextRequest("http://localhost:3002/api/v1/auth/register", {
            method: "POST",
            headers: { origin: "http://localhost:3002" },
          }),
        ),
      ).toBe(true);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("keeps production mutation origins restricted to configured URLs", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_URL", "http://localhost:3000");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    try {
      expect(
        hasValidMutationOrigin(
          new NextRequest("http://localhost:3002/api/v1/auth/register", {
            method: "POST",
            headers: { origin: "http://localhost:3002" },
          }),
        ),
      ).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("allows same-origin embedding only for inline material previews", async () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      const { proxy } = await import("@/proxy");
      const response = await proxy(
        new NextRequest("https://learn.example/api/v1/materials/material-1/download?disposition=inline"),
      );
      expect(response.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
      expect(response.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'self'");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
