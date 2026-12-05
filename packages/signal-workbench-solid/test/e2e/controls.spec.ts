import {
  expect,
  field,
  menu,
  menuButton,
  test,
  themeSwitch,
  waveform,
  waveformList,
} from "./fixtures.js";

const outside = { position: { x: 5, y: 600 } };

test.describe("workbench menu", () => {
  test("opens from the keyboard, takes focus and gives it back", async ({ page }) => {
    await page.goto("/");
    await menuButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(menu(page)).toBeVisible();
    await expect(themeSwitch(page)).toBeFocused();

    await page.keyboard.press("Space");
    await expect(themeSwitch(page)).toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-workbench-theme", "cream");
    await expect(menu(page)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
  });

  test("closes on an outside press and on a second press", async ({ page }) => {
    await page.goto("/");
    await menuButton(page).click();
    await page.locator("body").click(outside);
    await expect(menu(page)).toBeHidden();

    await menuButton(page).click();
    await expect(menu(page)).toBeVisible();
    await menuButton(page).click();
    await expect(menu(page)).toBeHidden();
  });

  test("closes when the keyboard moves past it", async ({ page }) => {
    await page.goto("/");
    await menuButton(page).focus();
    await page.keyboard.press("Enter");
    await menu(page).getByRole("link", { name: /GitHub/ }).focus();
    await expect(menu(page)).toBeVisible();

    await field(page, "Start:").focus();
    await expect(menu(page)).toBeHidden();
    await expect(field(page, "Start:")).toBeFocused();
  });

  test("sits under the end of its button", async ({ page }) => {
    await page.goto("/");
    await menuButton(page).focus();
    await page.keyboard.press("Enter");
    const button = await menuButton(page).boundingBox();
    const surface = await menu(page).boundingBox();
    if (!button || !surface) throw new Error("Not laid out");

    expect(surface.x + surface.width).toBeCloseTo(button.x + button.width, 0);
    expect(surface.y).toBeCloseTo(button.y + button.height + 12, 0);
  });
});

test.describe("waveform select", () => {
  const active = async (page: Parameters<typeof waveform>[0]) => {
    const id = await waveform(page).getAttribute("aria-activedescendant");
    return id === null ? null : page.locator(`#${id}`).textContent();
  };

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    // A font that arrives while the list is open moves the trigger.
    await page.evaluate(() => document.fonts.ready);
    await waveform(page).focus();
  });

  for (const key of ["Enter", "Space", "ArrowDown", "ArrowUp", "Alt+ArrowDown"]) {
    test(`${key} opens the list on the current option`, async ({ page }) => {
      await page.keyboard.press(key);

      await expect(waveformList(page)).toBeVisible();
      await expect(waveform(page)).toHaveAttribute("aria-expanded", "true");
      await expect(waveform(page)).toBeFocused();
      expect(await active(page)).toBe("Sinc");
      await expect(page.getByRole("option", { selected: true })).toHaveText("Sinc");
    });
  }

  test("moves with the arrows, Home and End, and stops at the ends", async ({ page }) => {
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    expect(await active(page)).toBe("Cosine");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    expect(await active(page)).toBe("Triangle");
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowDown");
    expect(await active(page)).toBe("sign");
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowUp");
    expect(await active(page)).toBe("Square");
    await expect(waveform(page)).toHaveText("Sinc");
  });

  test("PageDown and PageUp reach the ends without scrolling the page", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 500 });
    await page.keyboard.press("Enter");
    const scrollY = () => page.evaluate(() => window.scrollY);
    const before = await scrollY();

    await page.keyboard.press("PageDown");
    expect(await active(page)).toBe("sign");
    await page.keyboard.press("PageUp");
    expect(await active(page)).toBe("Square");
    await page.waitForTimeout(300);
    expect(await scrollY()).toBe(before);
  });

  test("closes when the window is resized", async ({ page }) => {
    await page.keyboard.press("Enter");
    await page.setViewportSize({ width: 1440, height: 600 });
    await expect(waveformList(page)).toBeHidden();
  });

  test("opens at either end with Home and End", async ({ page }) => {
    await page.keyboard.press("End");
    expect(await active(page)).toBe("sign");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Home");
    expect(await active(page)).toBe("Square");
  });

  for (const key of ["Enter", "Space", "Alt+ArrowUp"]) {
    test(`${key} chooses the active option`, async ({ page }) => {
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press(key);

      await expect(waveformList(page)).toBeHidden();
      await expect(waveform(page)).toHaveText("Cosine");
      await expect(waveform(page)).toBeFocused();
      await expect(waveform(page)).toHaveAttribute("aria-expanded", "false");
      expect(await active(page)).toBeNull();
    });
  }

  test("Tab chooses the active option and moves on", async ({ page }) => {
    await page.keyboard.press("End");
    await page.keyboard.press("Tab");

    await expect(waveformList(page)).toBeHidden();
    await expect(waveform(page)).toHaveText("sign");
    await expect(waveform(page)).not.toBeFocused();
  });

  test("Escape and an outside press change nothing", async ({ page }) => {
    await page.keyboard.press("End");
    await page.keyboard.press("Escape");
    await expect(waveformList(page)).toBeHidden();
    await expect(waveform(page)).toBeFocused();

    await waveform(page).click();
    await page.locator("body").click(outside);
    await expect(waveformList(page)).toBeHidden();
    await expect(waveform(page)).toHaveText("Sinc");
    await expect(waveform(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("finds options by typing", async ({ page }) => {
    await page.keyboard.press("t");
    await expect(waveformList(page)).toBeVisible();
    expect(await active(page)).toBe("Triangle");
    await page.waitForTimeout(600);

    await page.keyboard.type("sine");
    expect(await active(page)).toBe("Sine");
    await page.waitForTimeout(600);

    await page.keyboard.type("ss");
    expect(await active(page)).toBe("Square");
  });

  test("works with the pointer and keeps focus on the trigger", async ({ page }) => {
    await waveform(page).click();
    await page.getByRole("option", { name: "Sine", exact: true }).hover();
    expect(await active(page)).toBe("Sine");
    await page.getByRole("option", { name: "Sine", exact: true }).click();

    await expect(waveform(page)).toHaveText("Sine");
    await expect(waveformList(page)).toBeHidden();
    await expect(waveform(page)).toBeFocused();
  });

  test("a second press on the trigger closes the list", async ({ page }) => {
    const { x, y } = (await waveform(page).boundingBox()) ?? { x: 0, y: 0 };
    await waveform(page).click();
    await expect(waveformList(page)).toBeVisible();
    // The list covers all but the first two pixels of the trigger.
    await page.mouse.click(x + 1, y + 16);
    await expect(waveformList(page)).toBeHidden();
  });

  test("opens with the current option over the trigger", async ({ page }) => {
    await page.keyboard.press("Enter");
    const trigger = await waveform(page).boundingBox();
    const selected = await page.getByRole("option", { selected: true }).boundingBox();
    if (!trigger || !selected) throw new Error("Not laid out");

    expect(selected.y).toBeCloseTo(trigger.y, 0);
  });

  for (const height of [250, 400, 600]) {
    for (const block of ["start", "end"] as const) {
      test(`stays inside a ${height}px window, trigger at its ${block}`, async ({ page }) => {
        await page.setViewportSize({ width: 800, height });
        await page.reload();
        await page.evaluate(() => document.fonts.ready);
        await waveform(page).focus();
        await waveform(page).evaluate((element, position) => {
          element.scrollIntoView({ block: position });
        }, block);
        await page.keyboard.press("Enter");
        await page.keyboard.press("End");
        const list = await waveformList(page).boundingBox();
        if (!list) throw new Error("Not laid out");

        expect(list.y).toBeGreaterThanOrEqual(9);
        expect(list.y + list.height).toBeLessThanOrEqual(height - 9);
      });
    }
  }
});

test.describe("parameter help", () => {
  const label = (page: Parameters<typeof waveform>[0]) =>
    page.getByRole("button", { name: "Start:" });
  const help = (page: Parameters<typeof waveform>[0]) =>
    page.getByRole("tooltip", { name: "" }).filter({ hasText: "interval begins" });

  test("waits for the pointer to rest, and lets it reach the text", async ({ page }) => {
    await page.goto("/");
    // Timed in the page, because a busy machine delays what the test sees.
    const delay = label(page).evaluate(
      (element) =>
        new Promise<number>((resolve) => {
          let entered = 0;
          element.addEventListener("pointerenter", () => {
            entered = performance.now();
          });
          document.getElementById("start-help")?.addEventListener("beforetoggle", () => {
            resolve(performance.now() - entered);
          });
        }),
    );
    await label(page).hover();
    await expect(help(page)).toBeVisible();
    expect(await delay).toBeGreaterThan(140);
    expect(await delay).toBeLessThan(600);

    await help(page).hover();
    await page.waitForTimeout(300);
    await expect(help(page)).toBeVisible();

    await page.mouse.move(700, 600);
    await expect(help(page)).toBeHidden();
  });

  test("does not open for a pointer that only passes over", async ({ page }) => {
    await page.goto("/");
    await label(page).hover();
    await page.mouse.move(700, 600);
    await page.waitForTimeout(400);
    await expect(help(page)).toBeHidden();
  });

  test("leaves an open menu or list alone", async ({ page }) => {
    await page.goto("/");
    await menuButton(page).click();
    await label(page).hover();
    await page.waitForTimeout(400);
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");

    await waveform(page).click();
    await page.getByRole("button", { name: "Amplitude (A):" }).hover();
    await page.waitForTimeout(400);
    await expect(waveformList(page)).toBeVisible();
  });

  test("opens on keyboard focus, and Escape dismisses it", async ({ page }) => {
    await page.goto("/");
    await menuButton(page).focus();
    await page.keyboard.press("Tab");
    await expect(label(page)).toBeFocused();
    await expect(help(page)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(help(page)).toBeHidden();
    await expect(label(page)).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(help(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(help(page)).toBeHidden();
  });

  test("describes the label and the field", async ({ page }) => {
    await page.goto("/");
    const text = "Sets where the sampled interval begins.";
    await expect(label(page)).toHaveAccessibleDescription(text);
    await expect(field(page, "Start:")).toHaveAccessibleDescription(text);
    await expect(waveform(page)).toHaveAccessibleDescription(
      "Chooses which function shape will be generated.",
    );
  });

  test("sits above its label, inside the window", async ({ page }) => {
    await page.goto("/");
    await label(page).hover();
    await expect(help(page)).toBeVisible();
    const trigger = await label(page).boundingBox();
    const surface = await help(page).boundingBox();
    if (!trigger || !surface) throw new Error("Not laid out");

    expect(Math.abs(surface.y + surface.height + 6 - trigger.y)).toBeLessThanOrEqual(1);
    expect(surface.x).toBeGreaterThanOrEqual(0);
  });

  test("flips below a label at the top of the window", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 400 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    // By hand, because `hover` may scroll the label away from the top.
    await expect(async () => {
      const { x, y } = await label(page).evaluate((element) => {
        element.scrollIntoView({ block: "start" });
        return element.getBoundingClientRect();
      });
      expect(y).toBeLessThan(5);
      await page.mouse.move(x + 10, y + 8);
    }).toPass();
    await expect(help(page)).toBeVisible();
    const trigger = await label(page).boundingBox();
    const surface = await help(page).boundingBox();
    if (!trigger || !surface) throw new Error("Not laid out");

    expect(surface.y).toBeGreaterThanOrEqual(trigger.y + trigger.height + 5);
  });
});

test("the output picker is a native radio group", async ({ page }) => {
  await page.goto("/");
  const group = page.getByRole("group", { name: "Transform output", exact: true });
  const radio = (name: string) => group.getByRole("radio", { name });
  await expect(group.getByRole("radio")).toHaveCount(3);
  await radio("Modulus").focus();

  await page.keyboard.press("ArrowLeft");
  await expect(radio("Imaginary")).toBeChecked();
  await expect(radio("Imaginary")).toBeFocused();
  await expect(
    page.getByRole("group", { name: "Transform output, imaginary" }),
  ).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(radio("Real")).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(radio("Imaginary")).toBeChecked();
});

test("nothing slides or turns for those who ask for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const moving = await page.evaluate(() =>
    [...document.querySelectorAll("*")].flatMap((element) => {
      const style = getComputedStyle(element);
      return style.transitionDuration.split(", ").some((time) => time !== "0s") &&
        /\b(all|transform|translate|rotate|scale|top|width)\b/.test(style.transitionProperty) &&
        !element.matches(".wb-help")
        ? [`${element.className.toString()}: ${style.transitionProperty}`]
        : [];
    }),
  );
  expect(moving).toEqual([]);
});

test("the menu button keeps its icon in forced colors", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit has no forced colors");
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  const [bar, button] = await menuButton(page).evaluate((element) => [
    getComputedStyle(element.querySelector(".wb-burger > span") ?? element).backgroundColor,
    getComputedStyle(element).backgroundColor,
  ]);
  expect(bar).not.toBe(button);
  expect(bar).not.toBe("rgba(0, 0, 0, 0)");
});
