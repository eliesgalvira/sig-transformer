import { expect, menu, menuButton, test, themeSwitch, waveform } from "./fixtures.js";

const label = (page: Parameters<typeof waveform>[0]) =>
  page.getByRole("button", { name: "Start:" });
const help = (page: Parameters<typeof waveform>[0]) =>
  page.getByRole("tooltip").filter({ hasText: "interval begins" });

test("a tap shows a field's help and a second tap hides it", async ({ page }) => {
  await page.goto("/");
  // A font that arrives between two taps moves what they hit.
  await page.evaluate(() => document.fonts.ready);
  await label(page).tap();
  await expect(help(page)).toBeVisible();
  await label(page).tap();
  await expect(help(page)).toBeHidden();
});

test("a tap elsewhere hides the help", async ({ page }) => {
  await page.goto("/");
  // A font that arrives between two taps moves what they hit.
  await page.evaluate(() => document.fonts.ready);
  await label(page).tap();
  await expect(help(page)).toBeVisible();
  await page.getByRole("heading", { name: "Function Generator" }).tap();
  await expect(help(page)).toBeHidden();
});

test("a waveform is chosen with two taps", async ({ page }) => {
  await page.goto("/");
  // A font that arrives between two taps moves what they hit.
  await page.evaluate(() => document.fonts.ready);
  await waveform(page).tap();
  await page.getByRole("option", { name: "Cosine" }).tap();
  await expect(waveform(page)).toHaveText("Cosine");
  await expect(page.getByRole("listbox")).toBeHidden();
});

test("the theme changes from the menu", async ({ page }) => {
  await page.goto("/");
  // A font that arrives between two taps moves what they hit.
  await page.evaluate(() => document.fonts.ready);
  await menuButton(page).tap();
  await themeSwitch(page).tap();
  await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "cream");
  await page.touchscreen.tap(10, 600);
  await expect(menu(page)).toBeHidden();
});
