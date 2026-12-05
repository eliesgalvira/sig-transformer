import {
  expect,
  field,
  generate,
  menuButton,
  readStored,
  store,
  test,
  themeSwitch,
  waveform,
} from "./fixtures.js";

test("generates a signal from the form", async ({ page }) => {
  await page.goto("/");
  const input = page.getByRole("group", { name: "Sampled input signal" });
  await expect(input.locator("annotation")).toContainText("sinc");

  await waveform(page).click();
  await page.getByRole("option", { name: "Cosine" }).click();
  await field(page, "Frequency (f₀):").fill("2");
  await field(page, "Interval (T):").fill("0.1");
  await expect(input.locator("annotation")).toContainText("sinc");

  await page.getByText("Real", { exact: true }).click();
  await field(page, "Interval (T):").press("Enter");

  await expect(input.locator("annotation")).toContainText("\\cos");
  await expect(input).toHaveAttribute("aria-description", /^401 points/);
  await expect(page.getByRole("radio", { name: "Modulus" })).toBeChecked();
});

test("relabels the fields for the drafted waveform", async ({ page }) => {
  await page.goto("/");
  await waveform(page).click();
  await page.getByRole("option", { name: "Square" }).click();

  await expect(field(page, "Duration (P):")).toHaveValue("1");
  await expect(field(page, "Translate (X):")).toHaveAccessibleDescription(
    "Shifts the waveform left or right on the x-axis.",
  );
  await field(page, "Interval (T):").fill("0.1");
  await expect(field(page, "BW (<= 5 Hz):")).toHaveAttribute("max", "5");
});

test("keeps what is typed in a number field", async ({ page }) => {
  await page.goto("/");
  const typed = async (name: string, text: string) => {
    const input = field(page, name);
    await input.fill("");
    await input.pressSequentially(text);
    return input;
  };

  await expect(await typed("Interval (T):", "0.05")).toHaveValue("0.05");
  await expect(await typed("Amplitude (A):", "-2.50")).toHaveValue("-2.50");
  await expect(await typed("Amplitude (A):", "1e1")).toHaveValue("1e1");
  await expect(await typed("BW (<= 10 Hz):", "0.5")).toHaveValue("0.5");
  // Clamped, and clamped again although the draft does not change.
  await expect(await typed("BW (<= 10 Hz):", "50")).toHaveValue("10");
  await field(page, "BW (<= 10 Hz):").press("End");
  await expect(await typed("BW (<= 10 Hz):", "500")).toHaveValue("10");
});

test("explains a refused draft next to the field at fault", async ({ page }) => {
  await page.goto("/");
  const amplitude = field(page, "Amplitude (A):");
  await amplitude.fill("");
  await generate(page).click();

  const message = "amplitude must be a finite number.";
  await expect(page.getByRole("alert")).toContainText(message);
  await expect(amplitude).toBeFocused();
  await expect(amplitude).toHaveAttribute("aria-invalid", "true");
  await expect(amplitude).toHaveAccessibleDescription(new RegExp(message));
  await expect(field(page, "Start:")).toHaveAttribute("aria-invalid", "false");

  await amplitude.pressSequentially("3");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(amplitude).toHaveAttribute("aria-invalid", "false");
});

test("leaves ordinary limits to the browser's own validation", async ({ page }) => {
  await page.goto("/");
  await field(page, "End:").fill("51");
  await generate(page).click();

  await expect(field(page, "End:")).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(await readStored(page)).toMatchObject({
    draft: { end: "51" },
    committed: { end: 20 },
  });
});

test("remembers the draft, the signal and the theme in one document", async ({ page }) => {
  await page.goto("/");
  await waveform(page).click();
  await page.getByRole("option", { name: "Triangle" }).click();
  await generate(page).click();
  await field(page, "Amplitude (A):").fill("7");
  await menuButton(page).click();
  await themeSwitch(page).click();

  await page.reload();

  await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "cream");
  await expect(waveform(page)).toHaveText("Triangle");
  await expect(field(page, "Amplitude (A):")).toHaveValue("7");
  await expect(
    page.getByRole("group", { name: "Sampled input signal" }).locator("annotation"),
  ).toContainText("\\Lambda");
  expect(await readStored(page)).toMatchObject({
    committed: { waveform: "triangle", amplitude: 1 },
    draft: { waveform: "triangle", amplitude: "7" },
    theme: "cream",
  });
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([
    "signal-workbench",
  ]);
  expect(await page.evaluate(() => indexedDB.databases())).toEqual([]);
});

test("starts from the defaults when the stored document is unusable", async ({ page }) => {
  await store(page, { draft: 1, committed: { interval: 0 }, theme: "blue" });
  await page.goto("/");

  await expect(waveform(page)).toHaveText("Sinc");
  await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "dark");
});

test("applies the stored theme before the app runs", async ({ page }) => {
  await store(page, { theme: "cream" });
  await page.route("**/assets/*.js", () => {
    // Never answered: only what is in the HTML has run.
  });
  await page.goto("/", { waitUntil: "commit" });

  await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "cream");
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
    .toBe("rgb(243, 235, 221)");
  await expect(page.locator("#app")).toBeEmpty();
});

test("follows a theme change in another tab without losing its draft", async ({ page, context }) => {
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/ntt/");

  await field(page, "Amplitude (A):").fill("7");
  await menuButton(other).click();
  await themeSwitch(other).click();

  await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "cream");
  await expect(field(page, "Amplitude (A):")).toHaveValue("7");
  expect(await readStored(page)).toMatchObject({
    draft: { amplitude: "7" },
    theme: "cream",
  });
});

for (const width of [320, 390, 768, 1440]) {
  for (const path of ["/", "/ntt/"]) {
    test(`${path} fits ${width}px without sideways scrolling`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    });
  }
}
