import { expect as baseExpect, type Page, test } from "@playwright/test";

/**
 * Juegos 3D con el sensor de movimiento (docs/GAMES.md): Vuelo y Autos, jugados con el
 * teclado de respaldo (sin cámara). Chromium sin GPU dibuja con SwiftShader, a pocos cuadros
 * por segundo: la simulación avanza igual en tiempo real (pasos cortos por cuadro).
 */

const expect = baseExpect.configure({ timeout: 30_000 });
test.setTimeout(180_000);

const executablePath = process.env.PW_CHROMIUM_PATH || undefined;
test.use({
  launchOptions: {
    executablePath,
    args: [
      ...(executablePath ? ["--no-sandbox"] : []),
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  },
});

const stage = (page: Page) => page.locator("[data-motion-stage]");
const score = async (page: Page) =>
  Number((await page.locator("[data-hud-score]").textContent())?.replace(/\D/g, "") ?? 0);

async function open(page: Page, slug: string, lang = ""): Promise<void> {
  await page.addInitScript(() => sessionStorage.setItem("flow-aura:intro", "1"));
  // `?tier=high` fuerza la capacidad: sin eso, un Chromium sin GPU queda en `lite` (sin 3D).
  await page.goto(`${lang}/games/${slug}?tier=high`);
  await expect(stage(page)).toHaveAttribute("data-phase", "intro");
}

async function play(page: Page, start: RegExp): Promise<void> {
  await expect(page.locator("[data-scene-ready]")).toBeVisible({ timeout: 90_000 });
  await page.getByRole("button", { name: start }).click();
  await expect(stage(page)).toHaveAttribute("data-phase", "countdown");
  await expect(stage(page)).toHaveAttribute("data-phase", "playing");
}

async function pauseAndResume(page: Page): Promise<void> {
  await page.keyboard.press("p");
  await expect(stage(page)).toHaveAttribute("data-phase", "paused");
  await expect(page.getByRole("button", { name: "Salir a Aura" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(stage(page)).toHaveAttribute("data-phase", "playing");
}

test("Vuelo: se juega con el teclado, suma puntos, pausa y termina con récord", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page, "vuelo");
  await expect(page).toHaveTitle(/Vuelo/);
  await expect(page.getByRole("heading", { level: 1, name: "Vuelo" })).toBeAttached();
  await expect(page.getByRole("button", { name: "Jugar con la cámara" })).toBeVisible();
  await play(page, /Jugar sin cámara/);

  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(700);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(500);
  await page.keyboard.up("ArrowRight");
  await expect.poll(() => score(page)).toBeGreaterThan(5);
  await expect(page.locator("[data-hud-lives]")).toHaveAttribute("data-hud-lives", "3");

  await pauseAndResume(page);

  // En picada: tres golpes contra el mar y se termina la partida.
  await page.keyboard.down("ArrowDown");
  await expect(stage(page)).toHaveAttribute("data-phase", "over", { timeout: 90_000 });
  await page.keyboard.up("ArrowDown");
  const final = Number(
    (await page.locator("[data-final-score]").textContent())?.replace(/\D/g, ""),
  );
  expect(final).toBeGreaterThan(0);
  expect(await page.evaluate(() => localStorage.getItem("flow-aura:games:vuelo:best"))).toBe(
    String(final),
  );

  await page.getByRole("button", { name: "Jugar de nuevo" }).click();
  await expect(stage(page)).toHaveAttribute("data-phase", "countdown");
  expect(errors).toEqual([]);
});

test("Autos: se maneja con el teclado, suma distancia, usa el nitro y pausa", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page, "autos");
  await expect(page).toHaveTitle(/Autos/);
  await play(page, /Jugar sin cámara/);

  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(300);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.down(" ");
  await page.waitForTimeout(1500);
  await page.keyboard.up(" ");
  await expect.poll(() => score(page)).toBeGreaterThan(20);
  const before = await score(page);
  await pauseAndResume(page);
  await expect.poll(() => score(page)).toBeGreaterThan(before);
  expect(errors).toEqual([]);
});

test("en inglés, con los mismos controles", async ({ page }) => {
  await open(page, "autos", "/en");
  await expect(page).toHaveTitle(/Racing/);
  await expect(page.getByRole("button", { name: "Play with the camera" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play without camera" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Back to Aura" })).toBeVisible();
});
