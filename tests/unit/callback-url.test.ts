import { describe, expect, it } from "vitest";
import { safeCallbackUrl } from "@/modules/auth/domain/callback-url";

describe("login callback URL safety", () => {
  it("defaults to the student dashboard when missing or pointing at auth/public pages", () => {
    for (const value of [
      undefined,
      "",
      "/",
      "/login",
      "/login?callbackUrl=%2Fadmin",
      "/register",
      "/verify",
      "/verify?token=abc",
    ]) {
      expect(safeCallbackUrl(value)).toBe("/dashboard");
    }
  });

  it("rejects absolute, protocol-relative, and script callback URLs", () => {
    for (const value of [
      "https://evil.example/steal",
      "http://evil.example",
      "//evil.example/steal",
      "/\\evil.example/steal",
      "javascript:alert(1)",
      "data:text/html,hi",
      "https://ethiolearn.invalid.evil.example/admin",
    ]) {
      expect(safeCallbackUrl(value)).toBe("/dashboard");
    }
  });

  it("preserves safe relative destinations including query strings and fragments", () => {
    expect(safeCallbackUrl("/admin")).toBe("/admin");
    expect(safeCallbackUrl("/materials/abc?search=CS401#top")).toBe(
      "/materials/abc?search=CS401#top",
    );
    expect(safeCallbackUrl("/dashboard")).toBe("/dashboard");
    expect(safeCallbackUrl("/pricing")).toBe("/pricing");
  });
});
