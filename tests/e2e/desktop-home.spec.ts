import { expect, type Page, test } from "@playwright/test";

/** Home en desktop: destacado rotativo, previews al pasar el mouse, Mi Lista y colecciones. */

const hero = (page: Page) => page.getByRole("region", { name: "Destacados" });
const slides = (page: Page) => page.getByRole("group", { name: "Elegir destacado" });
const rail = (page: Page, id: string) =>
  page.locator(`section[aria-labelledby="rail-${id}-title"]`);

/** Adelanta la barra de progreso del destacado hasta casi el final (cuando ya hidrató). */
const finishProgress = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => {
        const progress = document
          .getAnimations()
          .filter((a) => (a as CSSAnimation).animationName === "hero-progress");
        for (const animation of progress) animation.currentTime = 7_990;
        return progress.length;
      }),
    )
    .toBe(1);

test.beforeEach(async ({ page }) => {
  await page.goto("/home");
  await expect(page.locator("html")).toHaveAttribute("data-device", "desktop");
});

test("arma la Home con los rails en orden", async ({ page }) => {
  const titles = page.locator("section[aria-labelledby] h2");
  await expect(titles.first()).toHaveText("Seguir viendo");
  const all = await titles.allTextContents();
  const order = [
    "Seguir viendo",
    "Tu Aura recomienda",
    "Top 10 en Argentina hoy",
    "En vivo ahora",
    "Nuevos estrenos",
    "Jugá en familia",
    "Próximamente",
  ].map((title) => all.indexOf(title));
  expect(order.every((index) => index >= 0)).toBe(true);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  expect(all.some((title) => title.startsWith("Porque viste "))).toBe(true);
  await expect(
    rail(page, "continue")
      .getByText(/^(Faltan?|T\d)/)
      .first(),
  ).toBeVisible();
});

test("el destacado rota solo y se pausa con el mouse encima", async ({ page }) => {
  const dots = slides(page).getByRole("button");
  await expect(dots.first()).toHaveAttribute("aria-current", "true");
  const firstName = await hero(page).getByRole("heading", { level: 2 }).textContent();

  await page.mouse.move(10, 890);
  await finishProgress(page);
  await expect(dots.nth(1)).toHaveAttribute("aria-current", "true");
  await expect(hero(page).getByRole("heading", { level: 2 })).not.toHaveText(firstName!);

  await hero(page).hover();
  const state = await page.evaluate(
    () =>
      document.getAnimations().find((a) => (a as CSSAnimation).animationName === "hero-progress")
        ?.playState,
  );
  expect(state).toBe("paused");

  await dots.nth(3).click();
  await expect(dots.nth(3)).toHaveAttribute("aria-current", "true");
});

test("pasar el mouse sobre un póster abre la preview y salir la cierra", async ({ page }) => {
  const card = rail(page, "for-you").locator("li[data-rail-item] a").first();
  const name = (await card.getAttribute("aria-label"))!.split(",")[0]!;
  await card.hover();
  const preview = page.getByRole("dialog", { name: `Vista previa: ${name}` });
  await expect(preview).toBeVisible();
  await expect(preview.getByRole("link", { name: "Ver ficha" })).toBeVisible();

  await page.mouse.move(1400, 20);
  await expect(preview).toBeHidden();
});

test("Mi Lista se guarda y sobrevive a la recarga", async ({ page }) => {
  const add = hero(page).getByRole("button", { name: /^Agregar .* a Mi Lista$/ });
  await add.click();
  const remove = hero(page).getByRole("button", { name: /^Quitar .* de Mi Lista$/ });
  await expect(remove).toHaveAttribute("aria-pressed", "true");

  await page.reload();
  await expect(remove).toHaveAttribute("aria-pressed", "true");
  await remove.click();
  await expect(add).toHaveAttribute("aria-pressed", "false");
});

test("Próximamente permite pedir un recordatorio", async ({ page }) => {
  const upcoming = rail(page, "coming-soon");
  await upcoming.scrollIntoViewIfNeeded();
  const remind = upcoming.getByRole("button", { pressed: false }).first();
  await remind.click();
  await expect(upcoming.getByRole("button", { pressed: true })).toHaveCount(1);
});

test("una colección abre su página con la grilla de títulos", async ({ page }) => {
  const card = rail(page, "collections").locator("a").first();
  await card.scrollIntoViewIfNeeded();
  const href = await card.getAttribute("href");
  await card.click();
  await expect(page).toHaveURL(href!);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("main li a[href^='/title/']").first()).toBeVisible();
});
