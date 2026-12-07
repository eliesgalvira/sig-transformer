import { readFileSync } from "node:fs";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import katex from "katex";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { FORMULA_TEMPLATES } from "./src/formulas.js";

const themeScript = readFileSync(
  new URL("./src/workbench-theme.js", import.meta.url),
  "utf8",
);

const VIRTUAL_KATEX_ID = "virtual:katex-formulas";
const RESOLVED_KATEX_ID = `\0${VIRTUAL_KATEX_ID}`;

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

/** Pre-renders the workbench formulas at build time and keeps only woff2 KaTeX fonts. */
function katexBuild(): Plugin {
  return {
    name: "katex-build",
    enforce: "pre",
    resolveId(id) {
      if (id === VIRTUAL_KATEX_ID) return RESOLVED_KATEX_ID;
      return null;
    },
    load(id) {
      if (id !== RESOLVED_KATEX_ID) return null;
      const rendered = Object.fromEntries(
        Object.entries(FORMULA_TEMPLATES).map(([key, latex]) => [
          key,
          katex.renderToString(latex, { throwOnError: true, strict: "error" }),
        ]),
      );
      return `export const RENDERED_FORMULAS = ${JSON.stringify(rendered)};`;
    },
    transform(code, id) {
      const cleanId = id.split("?", 1)[0];
      if (
        cleanId === undefined ||
        (!cleanId.endsWith("/katex.min.css") && !cleanId.endsWith("/katex.css"))
      ) {
        return null;
      }
      return code.replaceAll(
        /,url\([^)]+\.(?:woff|ttf)\)\s*format\("[^"]+"\)/g,
        "",
      );
    },
  };
}

export default defineConfig({
  appType: "mpa",
  plugins: [katexBuild(), solid(), tailwindcss(), pageScripts()],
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
