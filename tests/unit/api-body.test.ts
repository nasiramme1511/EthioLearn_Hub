import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseBody } from "@/lib/validation/api";

describe("bounded JSON request parsing", () => {
  const schema = z.object({ name: z.string() });

  it("parses valid JSON within the body limit", async () => {
    await expect(
      parseBody(new Request("http://localhost/api", { method: "POST", body: JSON.stringify({ name: "Ada" }) }), schema),
    ).resolves.toEqual({ name: "Ada" });
  });

  it("rejects bodies exceeding the one-megabyte limit", async () => {
    const request = new Request("http://localhost/api", {
      method: "POST",
      body: JSON.stringify({ name: "x".repeat(1024 * 1024) }),
    });
    await expect(parseBody(request, schema)).rejects.toMatchObject({
      status: 413,
      code: "PAYLOAD_TOO_LARGE",
    });
  });
});
