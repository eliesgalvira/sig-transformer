import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { renderToString } from "@solidjs/web";
import { describe, expect, it } from "vitest";
import manifest from "../../package.json" with { type: "json" };
import { NumericAreaChart } from "../../src/index.js";

const packageRoot = new URL("../../", import.meta.url);

describe("server rendering", () => {
  it("renders the host and the final point without a chart", () => {
    const html = renderToString(() => (
      <NumericAreaChart
        class="chart-host"
        aria-label="Sampled input"
        data={[
          { x: 0, y: 1 },
          { x: 1, y: 2 },
        ]}
      >
        {(activePoint) => <output>{activePoint()?.y}</output>}
      </NumericAreaChart>
    ));

    expect(html).toContain('class="chart-host"');
    expect(html).toContain('aria-label="Sampled input"');
    expect(html).toMatch(/<output[^>]*>2<\/output>/);
    expect(html).not.toContain("canvas");
  });
});

// These run against `dist`, which the package's `test` script builds first.
describe("built package", () => {
  it("imports and renders in a bare Node process that has no DOM", () => {
    const script = `
      // Any unguarded DOM access while importing is a ReferenceError here.
      const chart = await import("@sig-transformer/solid-lightweight-charts");
      const { createComponent } = await import("solid-js");
      const { renderToString } = await import("@solidjs/web");
      const globals = ["window", "document"].filter((name) => name in globalThis);
      const html = renderToString(() =>
        createComponent(chart.NumericAreaChart, {
          class: "chart-host",
          data: [{ x: 0, y: 1 }],
          children: (activePoint) => "y = " + activePoint().y,
        }),
      );
      console.log(JSON.stringify({ exports: Object.keys(chart), globals, html }));
    `;

    const output = execFileSync(
      process.execPath,
      ["--input-type=module", "--eval", script],
      { cwd: packageRoot, encoding: "utf8" },
    );

    expect(JSON.parse(output)).toEqual({
      exports: ["NumericAreaChart"],
      globals: [],
      html: expect.stringMatching(/class="chart-host".*y = 1/) as string,
    });
  });

  it.each(["index.js", "server.js"])(
    "leaves every peer external in %s",
    (file) => {
      const code = readFileSync(new URL(`dist/${file}`, packageRoot), "utf8");
      const imported = [...code.matchAll(/from\s*"([^"]+)"/g)].map(
        (match) => match[1],
      );

      expect(new Set(imported)).toEqual(
        new Set(["@solidjs/web", "lightweight-charts", "solid-js"]),
      );
    },
  );

  it("builds every file it exports", () => {
    for (const file of Object.values(manifest.exports["."])) {
      expect(existsSync(new URL(file, packageRoot)), file).toBe(true);
    }
  });

  it("ships no styles", () => {
    expect(
      readdirSync(new URL("dist/", packageRoot), { recursive: true }).filter(
        (file) => String(file).endsWith(".css"),
      ),
    ).toEqual([]);
  });
});
