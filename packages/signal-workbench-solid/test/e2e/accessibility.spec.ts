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

/**
 * The workbench texts whose contrast is below AA in the palette it inherited.
 * The owner decides about the palette; nothing else may join them.
 */
const INHERITED_CONTRAST = {
  dark: ".wb-text-soft",
  cream: ".wb-text-soft, .wb-accent, .wb-link",
} satisfies Record<Theme, string>;

async function findViolations(
  page: Parameters<typeof store>[0],
  inheritedContrast = ":not(*)",
) {
  // Over the drawn backdrop axe cannot tell what the text stands on.
  await page.addStyleTag({
    content: `
      .wb-backdrop, .wb-title-glow, .wb-scanlines, canvas { display: none !important; }
      .bg-workbench, .wb-menu-panel { background-image: none !important; }`,
  });
  await page.addScriptTag({ path: axePath });
  const results = await page.evaluate(
    (inherited) =>
      (
        window as unknown as {
          axe: { run: (context: object) => Promise<AxeResults> };
        }
      ).axe
        // Decoration: axe would measure the contrast of the fake hardware.
        .run({ exclude: [["[aria-hidden='true']"]] })
        .then(({ violations, passes }) => ({
          contrastChecks:
            passes.find(({ id }) => id === "color-contrast")?.nodes.length ?? 0,
          violations: violations.flatMap(({ id, nodes }) =>
            nodes
              .filter(
                ({ target }) =>
                  !id.startsWith("color-contrast") ||
                  !document
                    .querySelector(String(target[0]))
                    ?.matches(inherited),
              )
              .map(({ html }) => `${id}: ${html.slice(0, 160)}`),
          ),
        })),
    inheritedContrast,
  );
  expect(results.contrastChecks).toBeGreaterThan(20);
  return results.violations;
}

for (const theme of ["dark", "cream"] satisfies Theme[]) {
  test.describe(theme, () => {
    test.beforeEach(async ({ page }) => {
      await store(page, { theme });
      await page.emulateMedia({ reducedMotion: "reduce" });
    });

    test("the workbench has no violations", async ({ page }) => {
      await page.goto("/");
      expect(await findViolations(page, INHERITED_CONTRAST[theme])).toEqual([]);
    });

    test("nor with the menu open", async ({ page }) => {
      await page.goto("/");
      await menuButton(page).click();
      expect(await findViolations(page, INHERITED_CONTRAST[theme])).toEqual([]);
    });

    test("nor with the waveform list open", async ({ page }) => {
      await page.goto("/");
      await waveform(page).click();
      expect(await findViolations(page, INHERITED_CONTRAST[theme])).toEqual([]);
    });

    test("nor with a refused draft", async ({ page }) => {
      await page.goto("/");
      await page.locator("form").evaluate((form: HTMLFormElement) => {
        form.noValidate = true;
      });
      await field(page, "Amplitude (A):").fill("");
      await generate(page).click();
      await expect(page.getByRole("alert")).toBeVisible();
      expect(await findViolations(page, INHERITED_CONTRAST[theme])).toEqual([]);
    });

    test("the NTT page has no violations", async ({ page }) => {
      await page.goto("/ntt/");
      expect(await findViolations(page)).toEqual([]);
    });
  });
}
