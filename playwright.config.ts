import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3100);
const REALTIME_PORT = Number(process.env.E2E_REALTIME_PORT ?? 4101);
/** Tests de Aura Flow: abren varios contextos (TV + celulares) dentro de un mismo test. */
const MULTI_DEVICE = /aura-flow.*\.spec\.ts/;
/** Mide fps reales: corre al final, solo, sin otros navegadores compitiendo por la CPU. */
const PERFORMANCE = /aura-flow-performance\.spec\.ts/;
/** Specs propios de una plataforma: corren solo en su proyecto. */
const TV_ONLY = /tv-.*\.spec\.ts/;
const MOBILE_ONLY = /mobile-.*\.spec\.ts/;
const DESKTOP_ONLY = /desktop-.*\.spec\.ts/;
/** User agent real de un Samsung Tizen 7: la detección lo clasifica como TV. */
const TIZEN_UA =
  "Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) 94.0.4606.31/7.0 TV Safari/537.36";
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
    // El idioma del navegador decide la primera visita (docs/I18N.md): los tests arrancan en
    // español y los de inglés lo piden con `test.use({ locale: "en-US" })`.
    locale: "es-AR",
    trace: "off",
    launchOptions: {
      executablePath,
      args: executablePath ? ["--no-sandbox"] : [],
    },
  },
  projects: [
    {
      name: "mobile",
      testIgnore: [MULTI_DEVICE, TV_ONLY, DESKTOP_ONLY],
      use: { ...devices["iPhone 14"], browserName: "chromium" },
    },
    {
      name: "desktop",
      testIgnore: [MULTI_DEVICE, TV_ONLY, MOBILE_ONLY],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      // TV: 1920×1080, sin touch ni mouse; se navega solo con teclado.
      name: "tv",
      testIgnore: [MULTI_DEVICE, MOBILE_ONLY, DESKTOP_ONLY],
      use: {
        ...devices["Desktop Chrome"],
        userAgent: TIZEN_UA,
        viewport: { width: 1920, height: 1080 },
        hasTouch: false,
        isMobile: false,
      },
    },
    {
      // Cada test crea sus propios contextos de TV y celulares.
      name: "multi-device",
      testMatch: MULTI_DEVICE,
      testIgnore: PERFORMANCE,
    },
    {
      // Después de todos los demás: con la máquina libre, los fps miden la app y no la carga.
      name: "performance",
      testMatch: PERFORMANCE,
      dependencies: ["mobile", "desktop", "tv", "multi-device"],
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
