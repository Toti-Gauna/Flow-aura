import { expect, type Page, test } from "@playwright/test";

import { expectAccountProfiles, newAccount, signUp } from "./accounts-helpers";

/**
 * La entrada (`/`), la presentación (`/conoce`), el selector de perfiles y el álbum de cartas. Chromium sin GPU arranca
 * en el tier `lite`: las escenas se ven en su versión 2D (la que tiene que funcionar siempre).
 */

test("sin sesión, / es el ingreso y deja seguir sin cuenta o conocer el producto", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /^Ingresá/ })).toBeVisible();
  // La intro de marca no corre en los tests (navegador automatizado): nada tapa la pantalla.
  await expect(page.locator("html")).toHaveAttribute("data-intro", "skip");

  await page.getByRole("link", { name: "Seguir sin cuenta" }).click();
  await expect(page).toHaveURL(/\/perfiles$/);
  await expect(page.getByRole("heading", { level: 1, name: "¿Quién va a mirar?" })).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: "Conocé Flow Aura" }).click();
  await expect(page).toHaveURL(/\/conoce$/);
  await expect(page.getByRole("heading", { level: 1, name: "Flow Aura" })).toBeVisible();
});

test("con una cuenta abierta, / sigue a elegir perfil", async ({ page }, testInfo) => {
  // En la TV la cuenta se abre desde el celular (tv-accounts.spec.ts): el formulario no va.
  test.skip(testInfo.project.name === "tv", "el alta con formulario es de mobile y desktop");
  await signUp(page, newAccount("Lucía"));
  await expectAccountProfiles(page, ["Lucía"]);
  await page.goto("/");
  await expectAccountProfiles(page, ["Lucía"]);
});

test("sin cuenta, la Home sigue abierta (el ingreso solo es la portada)", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
});

test("la presentación muestra la marca y su versión 2D, y lleva a elegir perfil", async ({
  page,
}) => {
  await page.goto("/conoce");
  await expect(page.getByRole("heading", { level: 1, name: "Flow Aura" })).toBeVisible();
  await expect(page.getByText("Tu streaming, con aura propia.")).toBeVisible();
  await expect(page.locator("section[data-scene]")).toHaveAttribute("data-scene", "2d");
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.getByText(/Prototipo de diseño no oficial/)).toBeAttached();

  await page.getByRole("link", { name: "Empezar a ver" }).click();
  await expect(page).toHaveURL(/\/perfiles$/);
  await expect(page.getByRole("heading", { level: 1, name: "¿Quién va a mirar?" })).toBeVisible();
});

test("elegir Kids abre Kids y el resto de los perfiles, la Home", async ({ page }) => {
  await page.goto("/perfiles");
  await page.getByRole("button", { name: "Kids, Kids" }).click();
  await expect(page).toHaveURL(/\/kids$/);
  expect(await page.evaluate(() => localStorage.getItem("flow-aura:profile"))).toBe("kids");

  await page.goto("/perfiles");
  await page.getByRole("button", { name: "Familia", exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  expect(await page.evaluate(() => localStorage.getItem("flow-aura:profile"))).toBe("familia");
});

/** Las cartas se ganan jugando: el perfil arranca con estas ya conseguidas. */
async function seedCards(page: Page, cards: number[]) {
  await page.addInitScript(
    (value) => {
      localStorage.setItem("flow-aura:gamification", value);
    },
    JSON.stringify({ v: 1, seed: "e2e", xp: 0, cards }),
  );
}

test("el álbum de Aura muestra el progreso y la carta se abre y se da vuelta", async ({ page }) => {
  await seedCards(page, [1, 2]);
  await page.goto("/cuenta/aura");
  await expect(page.getByRole("heading", { level: 2, name: "Álbum de cartas" })).toBeVisible();
  const progress = page.getByRole("progressbar", { name: "Cartas conseguidas" });
  await expect(progress).toHaveAttribute("aria-valuetext", "2 de 24");
  await expect(page.getByRole("button", { name: /^Carta \d+ de 24/ })).toHaveCount(24);
  await expect(page.getByRole("button", { name: /sin conseguir$/ }).first()).toBeVisible();

  await page.getByRole("button", { name: /^Carta 1 de 24: / }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const flip = dialog.getByRole("button", { name: "Dar vuelta" });
  await expect(flip).toHaveAttribute("aria-pressed", "false");
  await flip.click();
  await expect(flip).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByText("Carta #1 de 24")).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Ver ficha" })).toHaveAttribute(
    "href",
    /\/title\//,
  );
});
