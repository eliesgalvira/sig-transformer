import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;

// Runs against the production build: `pnpm build` first.
export default defineConfig({
  testDir: "test/e2e",
  fullyParallel: true,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  timeout: 60_000,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1440, height: 1000 },
  },
  webServer: {
    command: `pnpm exec vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: false,
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" }, testIgnore: "touch.spec.ts" },
    { name: "firefox", use: { browserName: "firefox" }, testIgnore: "touch.spec.ts" },
    { name: "webkit", use: { browserName: "webkit" }, testIgnore: "touch.spec.ts" },
    {
      name: "touch-chromium",
      use: { ...devices["Pixel 7"], browserName: "chromium" },
      testMatch: "touch.spec.ts",
    },
    {
      name: "touch-webkit",
      use: { ...devices["iPhone 14"], browserName: "webkit" },
      testMatch: "touch.spec.ts",
    },
  ],
});
