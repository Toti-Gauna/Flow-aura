import { expect, test } from "@playwright/test";

test("la cápsula de navegación se vuelve sólida al hacer scroll", async ({ page }) => {
  await page.goto("/home");
  await expect(page.locator("html")).toHaveAttribute("data-device", "desktop");
  const header = page.locator("header [data-scrolled]");
  await expect(header).toHaveAttribute("data-scrolled", "false");
  await page.mouse.wheel(0, 600);
  await expect(header).toHaveAttribute("data-scrolled", "true");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(header).toHaveAttribute("data-scrolled", "false");
});

test("con teclado, Tab recorre la navegación superior y Enter navega", async ({ page }) => {
  await page.goto("/home");
  const nav = page.getByRole("navigation", { name: "Principal" });
  await expect(nav.getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
  const live = nav.getByRole("link", { name: "En vivo" });
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    if (await live.evaluate((el) => el === document.activeElement)) break;
  }
  await expect(live).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/live$/);
  await expect(live).toHaveAttribute("aria-current", "page");
});

test("?device=tv fuerza el layout de TV y ?device=auto lo libera", async ({ page }) => {
  await page.goto("/home?device=tv");
  await expect(page.locator("html")).toHaveAttribute("data-device", "tv");
  await page.goto("/home");
  await expect(page.locator("html")).toHaveAttribute("data-device", "tv");
  await page.goto("/home?device=auto");
  await expect(page.locator("html")).toHaveAttribute("data-device", "desktop");
});
