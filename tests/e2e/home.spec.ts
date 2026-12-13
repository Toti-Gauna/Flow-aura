import { expect, test } from "./fixtures";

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
    const skip = page.getByRole("link", { name: "Saltar al contenido" });
    if ((await page.locator("html").getAttribute("data-device")) === "tv") {
      // En TV el foco arranca solo en la primera acción: el enlace queda un paso atrás.
      await expect(page.locator("body")).not.toBeFocused();
      for (let i = 0; i < 10; i++) {
        if (await skip.evaluate((el) => el === document.activeElement)) break;
        await page.keyboard.press("Shift+Tab");
      }
    } else {
      await page.keyboard.press("Tab");
    }
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
  });
});
