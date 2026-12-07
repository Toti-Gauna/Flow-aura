import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3100);
const REALTIME_PORT = Number(process.env.E2E_REALTIME_PORT ?? 4101);
/** Tests de Aura Flow: abren varios contextos (TV + celulares) dentro de un mismo test. */
const MULTI_DEVICE = /aura-flow.*\.spec\.ts/;
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

/**
 * Los tres proyectos usan Chromium. `PW_CHROMIUM_PATH` permite apuntar a un
 * Chromium ya instalado (entornos cloud); en CI se instala con
 * `pnpm exec playwright install --with-deps chromium`.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    launchOptions: {
      executablePath,
      args: executablePath ? ["--no-sandbox"] : [],
    },
  },
  projects: [
    {
      name: "mobile",
      testIgnore: MULTI_DEVICE,
      use: { ...devices["iPhone 14"], browserName: "chromium" },
    },
    {
      name: "desktop",
      testIgnore: MULTI_DEVICE,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      // TV: 1920×1080, sin touch ni mouse; se navega solo con teclado.
      name: "tv",
      testIgnore: MULTI_DEVICE,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1920, height: 1080 },
        hasTouch: false,
        isMobile: false,
      },
    },
    {
      // Cada test crea sus propios contextos de TV y celulares.
      name: "multi-device",
      testMatch: MULTI_DEVICE,
    },
  ],
  webServer: [
    {
      command: `pnpm exec next dev --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { NEXT_PUBLIC_REALTIME_URL: `ws://localhost:${REALTIME_PORT}` },
    },
    {
      command: "pnpm exec tsx services/realtime/src/index.ts",
      url: `http://localhost:${REALTIME_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: { PORT: String(REALTIME_PORT), HOST: "127.0.0.1" },
    },
  ],
});
