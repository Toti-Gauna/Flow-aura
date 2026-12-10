import { expect, type Page, test } from "@playwright/test";

/**
 * Inglés (docs/I18N.md): rutas con `/en`, textos y contenido traducidos, y el selector de
 * idioma que lleva a la misma pantalla en el otro idioma. Con el navegador automatizado la
 * detección de la primera visita no redirige: los tests abren cada idioma por su dirección.
 */

const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });

test("la Home en inglés: idioma del documento, navegación y rails", async ({ page }) => {
  await page.goto("/en/home");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await expect(nav(page).getByRole("link", { name: "Live" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "My List" })).toBeVisible();
  const titles = page.locator("section[aria-labelledby] h2");
  await expect(titles.first()).toHaveText("Continue watching");
  await expect(titles.filter({ hasText: "Top 10 in Argentina today" })).toHaveCount(1);
});

test("la ficha en inglés tiene la misma dirección y el contenido traducido", async ({ page }) => {
  await page.goto("/en/title/distrito-neon");
  await expect(page.getByRole("heading", { level: 1, name: "Distrito Neón" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Technical details" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Season 2" })).toBeVisible();
  await expect(page.getByText("Pilot").first()).toBeVisible();
});

test("el selector de idioma abre la misma pantalla y recuerda la elección", async ({ page }) => {
  await page.goto("/title/distrito-neon");
  await expect(page.getByRole("heading", { name: "Ficha técnica" })).toBeVisible();
  await page.getByRole("link", { name: "English" }).last().click();
  await expect(page).toHaveURL(/\/en\/title\/distrito-neon\/?$/);
  await expect(page.getByRole("heading", { name: "Technical details" })).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem("flow-aura:locale"))).toBe("en");

  await page.getByRole("link", { name: "Español" }).last().click();
  await expect(page).toHaveURL(/\/title\/distrito-neon\/?$/);
  await expect(page.getByRole("heading", { name: "Ficha técnica" })).toBeVisible();
});

test("la guía en vivo en inglés traduce categorías y programas", async ({ page }) => {
  await page.goto("/en/live");
  const filters = page.getByRole("group", { name: "Categories" });
  await expect(filters.getByRole("button", { name: "All" })).toBeVisible();
  await expect(filters.getByRole("button", { name: "News" })).toBeVisible();
  await filters.getByRole("button", { name: "News" }).click();
  const guide = page.getByRole("list", { name: "Channel guide" });
  await expect(guide.locator(":scope > li")).toHaveCount(2);
  await expect(guide).toContainText(
    /Early Morning|Midday News|Prime Edition|News at Night|The World Today|Economy in Focus|Weather and Roads/,
  );
});
