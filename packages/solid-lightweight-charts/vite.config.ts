import solid from "@solidjs/vite-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// `vite build` emits DOM code and `vite build --ssr` emits server code. Both are
// needed: Solid's compiled DOM output throws as soon as a server imports it.
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [solid()],
  build: {
    minify: false,
    emptyOutDir: isSsrBuild !== true,
    lib: { entry: "src/index.ts", formats: ["es"] },
    rolldownOptions: {
      output: {
        entryFileNames: isSsrBuild === true ? "server.js" : "index.js",
      },
      external: [/^solid-js(\/|$)/, /^@solidjs\/web(\/|$)/, "lightweight-charts"],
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
              { browser: "chromium", viewport: { width: 1024, height: 768 } },
            ],
          },
        },
      },
      {
        extends: true,
        test: {
          name: "server",
          include: ["test/server/**/*.test.tsx"],
          environment: "node",
        },
      },
      {
        extends: true,
        test: {
          name: "types",
          include: [],
          typecheck: { enabled: true, only: true, include: ["test/types/**/*.test-d.tsx"] },
        },
      },
    ],
  },
}));
