import { createRequire } from "node:module";
import type { AxeResults } from "axe-core";
import {
  expect,
  field,
  generate,
  menuButton,
  store,
  test,
  waveform,
  type Theme,
} from "./fixtures.js";

const axePath = createRequire(import.meta.url).resolve("axe-core");

async function findViolations(page: Parameters<typeof store>[0]) {
  await page.addScriptTag({ path: axePath });
  const results = await page.evaluate(
    () =>
      (
        window as unknown as {
          axe: { run: (context: object) => Promise<AxeResults> };
        }
      ).axe.run({
        // Decoration: axe would measure the contrast of the fake hardware.
        exclude: [["[aria-hidden='true']"]],
      }),
  );
  return results.violations.map(({ id, nodes }) => ({
    id,
    nodes: nodes.map(({ html }) => html.slice(0, 160)),
  }));
}

for (const theme of ["dark", "cream"] satisfies Theme[]) {
  test.describe(theme, () => {
    test.beforeEach(async ({ page }) => {
      await store(page, { theme });
      await page.emulateMedia({ reducedMotion: "reduce" });
    });

    test("the workbench has no violations", async ({ page }) => {
      await page.goto("/");
      expect(await findViolations(page)).toEqual([]);
    });

    test("nor with the menu open", async ({ page }) => {
      await page.goto("/");
      await menuButton(page).click();
      expect(await findViolations(page)).toEqual([]);
    });

    test("nor with the waveform list open", async ({ page }) => {
      await page.goto("/");
      await waveform(page).click();
      expect(await findViolations(page)).toEqual([]);
    });

    test("nor with a refused draft", async ({ page }) => {
      await page.goto("/");
      await field(page, "Amplitude (A):").fill("");
      await generate(page).click();
      await expect(page.getByRole("alert")).toBeVisible();
      expect(await findViolations(page)).toEqual([]);
    });

    test("the NTT page has no violations", async ({ page }) => {
      await page.goto("/ntt/");
      expect(await findViolations(page)).toEqual([]);
    });
  });
}
