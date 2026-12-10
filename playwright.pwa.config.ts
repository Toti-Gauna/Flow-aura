import { defineConfig, devices } from "@playwright/test";

/**
 * PWA sobre el sitio que se publica (docs/PWA.md): sirve `out/` (de `pnpm build:pages`) con
 * el mismo base path que GitHub Pages y prueba el service worker de producción, el modo sin
 * conexión y los avisos de actualizar e instalar. `pnpm e2e:pwa`.
 */
const PORT = Number(process.env.PWA_PORT ?? 6300);
const BASE_PATH = (process.env.PWA_BASE_PATH ?? "/Flow-aura").replace(/\/$/, "");
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: "./tests/pwa",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://localhost:${PORT}${BASE_PATH}/`,
    locale: "es-AR",
    trace: "off",
    serviceWorkers: "allow",
    launchOptions: { executablePath, args: executablePath ? ["--no-sandbox"] : [] },
  },
  webServer: {
    command: "node scripts/serve-out.mjs",
    url: `http://localhost:${PORT}/health`,
    reuseExistingServer: !process.env.CI,
    env: { PORT: String(PORT), BASE_PATH },
  },
});
