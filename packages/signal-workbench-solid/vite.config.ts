import { readFileSync } from "node:fs";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const themeScript = readFileSync(
  new URL("./src/workbench-theme.js", import.meta.url),
  "utf8",
);

/** Adds the scripts that both pages need before the app. */
function pageScripts(): Plugin {
  return {
    name: "page-scripts",
    transformIndexHtml: () => [
      {
        tag: "script",
        attrs: { id: "workbench-theme" },
        children: themeScript,
        injectTo: "head-prepend",
      },
      // Vercel Web Analytics. The path exists only on its deployments.
      ...(process.env.VERCEL === undefined
        ? []
        : [
            {
              tag: "script",
              attrs: { defer: true, src: "/_vercel/insights/script.js" },
              injectTo: "head" as const,
            },
          ]),
    ],
  };
}

export default defineConfig({
  appType: "mpa",
  plugins: [solid(), tailwindcss(), pageScripts()],
  build: {
    rolldownOptions: { input: ["index.html", "ntt/index.html"] },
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
        test: {
          name: "unit",
          include: ["test/unit/**/*.test.ts"],
        },
      },
    ],
  },
});
