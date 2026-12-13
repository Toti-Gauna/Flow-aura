import { expect, test } from "@playwright/test";

test.describe("entrada", () => {
  test("lo primero que se ve es el ingreso, con la marca en el título", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Flow Aura/);
    await expect(page.getByRole("heading", { level: 1, name: /^Ingresá/ })).toBeVisible();
  });

  test("declara idioma es-AR y color de tema", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "es-AR");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#07070b");
  });

  test("el primer Tab enfoca el enlace 'Saltar al contenido' (solo teclado)", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Saltar al contenido" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
  });
});
