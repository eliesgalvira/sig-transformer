import manifest from "../../../../experiments/bend2-ntt/ntt8-mod17.manifest.json" with { type: "json" };
import { expect, test } from "./fixtures.js";

const results = (page: Parameters<Parameters<typeof test>[2]>[0]["page"]) =>
  page.getByRole("table", { name: "The two transforms of the input" });

test("runs both compiled transforms on every example", async ({ page }) => {
  await page.goto("/ntt/");

  for (const example of manifest.examples) {
    await page.getByRole("combobox", { name: "Example:" }).selectOption(example.name);
    await expect(results(page).getByRole("row")).toHaveText([
      "kInputDirect DFTRadix-2",
      ...example.input.map(
        (value, k) =>
          `${k}${value}${example.direct_dft[k]}${example.radix2_ntt[k]}`,
      ),
    ]);
    await expect(
      page.getByRole("list", { name: "Wires after size 8" }).getByRole("listitem"),
    ).toHaveText(example.radix2_ntt.map(String));
  }
});

test("connects a butterfly to its values, its laws and its proof step", async ({ page }) => {
  await page.goto("/ntt/");
  await page.getByRole("combobox", { name: "Example:" }).selectOption("arbitrary-a");
  const selected = page.getByRole("radio", { checked: true });
  await expect(selected).toHaveCount(1);
  await selected.focus();
  for (let step = 0; step < 5; step++) await page.keyboard.press("ArrowDown");

  await expect(selected).toHaveAccessibleName(
    "Size 4 of x0, x2, x4, x6, k = 1, twiddle 4",
  );
  await expect(page.getByRole("heading", { name: "Size 4, k = 1" })).toBeVisible();
  await expect(page.getByRole("definition")).toHaveText([
    "15, 2",
    "41 = 4",
    "4 · 2 = 8",
    "6",
    "7",
  ]);
  await expect(page.getByText("butterfly4_upper", { exact: true })).toBeVisible();
  const step = page.locator("[aria-current=true]");
  await expect(step).toHaveCount(1);
  await expect(step.locator("summary").first()).toHaveText(
    "dft4w_eq_ntt4w for x0, x2, x4, x6",
  );
});

test("folds the proof down to the theorem", async ({ page }) => {
  await page.goto("/ntt/");
  const theorem = page.locator("summary", { hasText: "dft8w_eq_ntt8w" });
  const proof = page.locator("details").first();
  await expect(proof).toHaveAttribute("open");
  const unfolded = (await proof.boundingBox())?.height ?? 0;

  await theorem.focus();
  await page.keyboard.press("Enter");
  await expect(theorem).toBeVisible();
  await expect(proof).not.toHaveAttribute("open");
  expect((await proof.boundingBox())?.height).toBeLessThan(unfolded / 4);
});

test("shows where the invalid root goes wrong", async ({ page }) => {
  await page.goto("/ntt/");
  const table = page.getByRole("table", { name: /invalid root 4/ });

  await expect(table.getByRole("row").filter({ hasText: "differs" })).toHaveCount(4);
  await expect(page.getByText("4^4 is 1 and has to be 16")).toBeVisible();
  await expect(page.getByText("bend PROOF.bend --verdict", { exact: true })).toBeVisible();
});

test("the two pages link to each other", async ({ page }) => {
  const pages = page.getByRole("navigation", { name: "Pages" });
  await page.goto("/");
  await expect(pages.getByRole("link", { name: "Workbench" })).toHaveAttribute("aria-current", "page");

  await pages.getByRole("link", { name: "Exact NTT" }).click();
  await expect(page).toHaveURL(/\/ntt\/$/);
  await expect(page).toHaveTitle(/^Exact NTT/);
  await expect(pages.getByRole("link", { name: "Exact NTT" })).toHaveAttribute("aria-current", "page");

  await pages.getByRole("link", { name: "Workbench" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Signal Workbench");
});
