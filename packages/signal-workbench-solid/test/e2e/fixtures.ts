import { test as base, expect, type Page } from "@playwright/test";

const STORAGE_KEY = "signal-workbench";

/** Fails a test whose page logs an error or leaves the site's own origin. */
export const test = base.extend<{ cleanPage: undefined }>({
  cleanPage: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") problems.push(message.text());
      });
      page.on("pageerror", (error) => problems.push(String(error)));
      page.on("request", (request) => {
        const url = request.url();
        if (!url.startsWith("data:") && !url.startsWith(String(baseURL))) {
          problems.push(`Request to ${url}`);
        }
      });
      await use(undefined);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export type Theme = "dark" | "cream";

/** Stores a document before the page's first script runs, once. */
export async function store(page: Page, document: unknown): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    },
    [STORAGE_KEY, JSON.stringify(document)] as const,
  );
}

export function readStored(page: Page): Promise<unknown> {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null") as unknown,
    STORAGE_KEY,
  );
}

export const menuButton = (page: Page) =>
  page.getByRole("button", { name: "Workbench menu" });
export const menu = (page: Page) =>
  page.getByRole("dialog", { name: "Surface Controls" });
export const themeSwitch = (page: Page) =>
  page.getByRole("switch", { name: "Cream theme" });
export const waveform = (page: Page) =>
  page.getByRole("combobox", { name: "Waveform:" });
export const waveformList = (page: Page) =>
  page.getByRole("listbox", { name: "Waveform:" });
export const field = (page: Page, name: string) =>
  page.getByRole("spinbutton", { name });
export const generate = (page: Page) =>
  page.getByRole("button", { name: "Generate function" });
