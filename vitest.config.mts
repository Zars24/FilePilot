import { defineConfig } from "vitest/config";
import path from "node:path";

// Unit tests target pure logic only (src/**/lib/*.ts + src/lib/**). No jsdom, no browser.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
});
