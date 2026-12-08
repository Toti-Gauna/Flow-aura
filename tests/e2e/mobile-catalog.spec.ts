import { expect, test } from "@playwright/test";

/** Mobile: búsqueda con filtros que se desplazan y ficha sin desbordes. */

test("busca y filtra sin desbordar la pantalla", async ({ page }) => {
  await page.goto("/search?q=del");
  await expect(page.locator("main a[href^='/title/']").first()).toBeVisible();
  await page.getByRole("group", { name: "Tipo" }).getByRole("button", { name: "Series" }).click();
  await expect(page).toHaveURL(/type=series/);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("la ficha entra en el ancho y Mi Lista guarda el título", async ({ page }) => {
  await page.goto("/title/distrito-neon");
  await page.getByRole("button", { name: "Agregar Distrito Neón a Mi Lista" }).click();
  await page.goto("/my-list");
  await expect(page.locator("ul[aria-label='Mi Lista, en orden'] > li")).toHaveCount(1);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
