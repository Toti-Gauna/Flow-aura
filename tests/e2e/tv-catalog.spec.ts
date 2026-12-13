import { expect, type Page, test } from "./fixtures";

/** TV: buscar con el teclado en pantalla y Kids sin salida con Back. */

const focused = (page: Page) => page.locator('[data-focused="true"]');

test("el teclado en pantalla escribe y muestra resultados", async ({ page }) => {
  await page.goto("/search");
  await expect(page.locator("html")).toHaveAttribute("data-device", "tv");
  await expect(page.getByRole("button", { name: "A", exact: true })).toHaveAttribute(
    "data-focused",
    "true",
  );
  // "de": D está tres a la derecha de A; E, una más.
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("group", { name: "Teclado en pantalla" })).toBeVisible();
  await expect(page.getByText("de", { exact: true })).toBeVisible();
  await expect(page.locator("main a[href^='/title/']").first()).toBeVisible();
});

test("en Kids el foco arranca en un título y Back no sale", async ({ page }) => {
  await page.goto("/kids");
  await expect(page.locator("html")).toHaveAttribute("data-device", "tv");
  await expect(focused(page)).toHaveAttribute("aria-label", /,/);
  await page.keyboard.press("ArrowRight");
  await expect(focused(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/kids$/);

  // Salir lleva a la puerta para adultos, con el teclado numérico en foco.
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  // En la cabecera, Señas está antes que la salida: se llega con la flecha derecha.
  for (let i = 0; i < 3; i++) {
    const name =
      (await focused(page).getAttribute("aria-label")) ?? (await focused(page).innerText());
    if (/Padres|Salir/.test(name)) break;
    await page.keyboard.press("ArrowRight");
  }
  await expect(focused(page)).toHaveAccessibleName(/Padres|Salir/);
});
