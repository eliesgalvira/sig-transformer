import { fileURLToPath } from "node:url";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import manifest from "./package.json" with { type: "json" };

const external = Object.keys({
  ...manifest.dependencies,
  ...manifest.peerDependencies,
});

export default defineConfig({
  plugins: [solid(), tailwindcss()],
  build: {
    minify: false,
    lib: { entry: "src/index.ts", formats: ["es"], fileName: "index" },
    rolldownOptions: {
      external: (id) =>
        external.some((name) => id === name || id.startsWith(`${name}/`)),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "browser",
          include: ["test/browser/**/*.test.tsx"],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [
              { browser: "chromium", viewport: { width: 1440, height: 1000 } },
            ],
          },
        },
      },
      {
        extends: true,
        // The current app, which the tests use as the reference implementation.
        resolve: {
          alias: {
            "@": fileURLToPath(new URL("../../src", import.meta.url)),
          },
        },
        test: {
          name: "unit",
          include: ["test/unit/**/*.test.ts"],
        },
      },
    ],
  },
});
