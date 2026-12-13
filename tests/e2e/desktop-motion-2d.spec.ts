import { expect as baseExpect, type Page, test } from "@playwright/test";

/**
 * Juegos 2D con el sensor de movimiento (docs/GAMES.md): Sable, Arquero, Ritmo, Esquive,
 * Guantes y Globos, jugados con el respaldo (mouse y teclado, sin cámara). Cada uno tiene que
 * arrancar, sumar puntos jugando y no tirar errores en la consola.
 */

const expect = baseExpect.configure({ timeout: 20_000 });
test.setTimeout(90_000);

const stage = (page: Page) => page.locator("[data-motion-stage]");
const canvas = (page: Page) => page.locator("[data-game-canvas]");
const score = async (page: Page) =>
  Number((await page.locator("[data-hud-score]").textContent())?.replace(/\D/g, "") ?? 0);

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function start(page: Page, slug: string, lang = ""): Promise<void> {
  await page.addInitScript(() => sessionStorage.setItem("flow-aura:intro", "1"));
  await page.goto(`${lang}/games/${slug}`);
  await expect(stage(page)).toHaveAttribute("data-phase", "intro");
  await expect(canvas(page)).toBeVisible();
  await page.getByRole("button", { name: /Jugar sin cámara|Play without camera/ }).click();
  await expect(stage(page)).toHaveAttribute("data-phase", "playing");
}

/** Repite `step` hasta que el puntaje llegue a `goal` (o se acabe el tiempo). */
async function playUntil(
  page: Page,
  goal: number,
  step: (seconds: number) => Promise<void>,
  limit = 30_000,
): Promise<number> {
  const began = Date.now();
  let points = 0;
  while (Date.now() - began < limit) {
    if ((await stage(page).getAttribute("data-phase")) !== "playing") break;
    await step((Date.now() - began) / 1000);
    points = await score(page);
    if (points >= goal) break;
  }
  return points;
}

/** El mouse va adonde el juego dice que está el blanco (`data-target="x,y"`, de 0 a 1). */
async function chaseTarget(page: Page): Promise<void> {
  const target = await canvas(page).getAttribute("data-target");
  const size = page.viewportSize()!;
  if (!target) {
    await page.waitForTimeout(30);
    return;
  }
  const [x, y] = target.split(",").map(Number);
  await page.mouse.move(x! * size.width, y! * size.height, { steps: 2 });
}

/** Barre la pantalla con el mouse, rápido. */
async function sweep(page: Page, seconds: number): Promise<void> {
  const size = page.viewportSize()!;
  await page.mouse.move(
    size.width * (0.5 + 0.4 * Math.sin(seconds * 5.3)),
    size.height * (0.5 + 0.3 * Math.sin(seconds * 3.1)),
    { steps: 3 },
  );
}

test("Sable: el mouse rápido corta auras, en clásico y en arcade", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => sessionStorage.setItem("flow-aura:intro", "1"));
  await page.goto("/games/sable");
  await expect(stage(page)).toHaveAttribute("data-phase", "intro");
  // El modo se elige antes de empezar.
  await page.getByRole("radio", { name: "Arcade 60 s" }).click();
  await expect(page.getByRole("radio", { name: "Arcade 60 s" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(stage(page)).toHaveAttribute("data-motion-stage", "sable-arcade");
  await page.getByRole("button", { name: "Jugar sin cámara" }).click();
  await expect(stage(page)).toHaveAttribute("data-phase", "playing");
  expect(await playUntil(page, 30, (t) => sweep(page, t))).toBeGreaterThanOrEqual(30);
  // Pausa y sigue con el teclado.
  await page.keyboard.press("Escape");
  await expect(stage(page)).toHaveAttribute("data-phase", "paused");
  await page.keyboard.press("Escape");
  await expect(stage(page)).toHaveAttribute("data-phase", "playing");
  expect(errors).toEqual([]);
});

test("Arquero: el guante en el destino ataja", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, "arquero");
  expect(await playUntil(page, 200, () => chaseTarget(page))).toBeGreaterThanOrEqual(200);
  expect(errors).toEqual([]);
});

test("Arquero: sin atajar, tres goles terminan el partido", async ({ page }) => {
  await start(page, "arquero");
  await expect(stage(page)).toHaveAttribute("data-phase", "over", { timeout: 40_000 });
  // Sin moverse, el guante queda en el medio: alguna puede pegar ahí, pero el partido termina.
  await expect(page.locator("[data-final-score]")).toBeVisible();
  await page.getByRole("button", { name: "Jugar de nuevo" }).click();
  await expect(stage(page)).toHaveAttribute("data-phase", "playing");
});

test("Ritmo: las teclas D F J K golpean las notas", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, "ritmo");
  const keys = ["d", "f", "j", "k"];
  let index = 0;
  const points = await playUntil(
    page,
    150,
    async () => {
      await page.keyboard.press(keys[index++ % keys.length]!);
      await page.waitForTimeout(25);
    },
    40_000,
  );
  expect(points).toBeGreaterThanOrEqual(150);
  expect(errors).toEqual([]);
});

test("Esquive: las flechas llevan al hueco", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, "esquive");
  let held = "";
  const points = await playUntil(page, 20, async () => {
    const [direction, duck] = ((await canvas(page).getAttribute("data-target")) ?? "0,0").split(
      ",",
    );
    const want =
      duck === "1"
        ? "ArrowDown"
        : direction === "1"
          ? "ArrowRight"
          : direction === "-1"
            ? "ArrowLeft"
            : "";
    if (want !== held) {
      if (held) await page.keyboard.up(held);
      if (want) await page.keyboard.down(want);
      held = want;
    }
    await page.waitForTimeout(25);
  });
  expect(points).toBeGreaterThanOrEqual(20);
  expect(errors).toEqual([]);
});

test("Guantes: un golpe rápido sobre el blanco suma", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, "guantes");
  expect(await playUntil(page, 150, () => chaseTarget(page))).toBeGreaterThanOrEqual(150);
  expect(errors).toEqual([]);
});

test("Globos: pasar la mano revienta globos, en inglés también", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, "globos", "/en");
  expect(await playUntil(page, 5, (t) => sweep(page, t))).toBeGreaterThanOrEqual(5);
  await expect(page.locator("[data-hud-score]")).toHaveAttribute("aria-label", /Score/);
  expect(errors).toEqual([]);
});
