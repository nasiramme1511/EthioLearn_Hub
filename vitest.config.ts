import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Next 16 ships `next/server` without a package export map, so Node's ESM
      // resolver cannot locate it when Vitest externalizes next-auth. Resolve the
      // CommonJS entry explicitly for the test environment.
      "next/server": path.resolve(__dirname, "./node_modules/next/server.js"),
    },
  },
  test: {
    environment: "jsdom",
    server: { deps: { inline: ["next-auth"] } },
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/unit/**/*.test.{ts,tsx}", "tests/integration/**/*.test.{ts,tsx}"],
    globals: true,
  },
});
