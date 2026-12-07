import { expect, type Page, test } from "@playwright/test";

/**
 * TV a 1920×1080 manejada solo con teclado (flechas, Enter y Back), como un control remoto.
 * El foco lo maneja la navegación espacial: el elemento enfocado lleva `data-focused`.
 */

const focused = (page: Page) => page.locator('[data-focused="true"]');
const rail = (page: Page, id: string) =>
  page.locator(`section[aria-labelledby="rail-${id}-title"]`);

test.beforeEach(async ({ page }) => {
  await page.goto("/home");
  await expect(page.locator("html")).toHaveAttribute("data-device", "tv");
  await expect(focused(page)).toHaveCount(1);
});

test("arranca con foco en el primer póster y las flechas recorren los rails", async ({ page }) => {
  const top10 = rail(page, "top10");
  await expect(top10.locator('[data-focused="true"]')).toBeFocused();
  const first = await focused(page).getAttribute("href");

  await page.keyboard.press("ArrowRight");
  await expect(focused(page)).not.toHaveAttribute("href", first!);
  await expect(top10.locator('[data-focused="true"]')).toHaveCount(1);

  await page.keyboard.press("ArrowDown");
  await expect(rail(page, "new").locator('[data-focused="true"]')).toBeFocused();

  // Al volver, el rail recuerda el último póster enfocado.
  const second = await focused(page).getAttribute("href");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await expect(focused(page)).toHaveAttribute("href", second!);
});

test("el foco queda dentro del área segura y sigue visible al avanzar", async ({ page }) => {
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(600);
  const box = await focused(page).boundingBox();
  expect(box).not.toBeNull();
  // Overscan 5 % y tercio izquierdo/central de la pantalla.
  expect(box!.x).toBeGreaterThanOrEqual(1920 * 0.05);
  expect(box!.x).toBeLessThanOrEqual(1920 * (2 / 3));
  expect(box!.x + box!.width).toBeLessThanOrEqual(1920 * 0.95);
});

test("← lleva al menú lateral, que se expande, y → vuelve al póster", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Principal" });
  const poster = await focused(page).getAttribute("href");
  await page.keyboard.press("ArrowLeft");
  await expect(nav).toHaveAttribute("data-expanded", "true");
  await expect(nav.getByRole("link", { name: "Inicio" })).toBeFocused();

  await page.keyboard.press("ArrowRight");
  await expect(nav).toHaveAttribute("data-expanded", "false");
  await expect(focused(page)).toHaveAttribute("href", poster!);
});

test("Enter abre la ficha y Back vuelve con el foco restaurado", async ({ page }) => {
  await page.keyboard.press("ArrowDown");
  const poster = await focused(page).getAttribute("href");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(poster!);
  await expect(page.getByRole("button", { name: "Volver" })).toBeFocused();

  await page.keyboard.press("ArrowDown");
  await expect(rail(page, "similar").locator('[data-focused="true"]')).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/home$/);
  await expect(focused(page)).toHaveAttribute("href", poster!);
});

test("en una sección, Back enfoca el menú y después vuelve a Inicio", async ({ page }) => {
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/live$/);
  await expect(page.getByRole("link", { name: "Ir al inicio" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation", { name: "Principal" })).toHaveAttribute(
    "data-expanded",
    "true",
  );
  await expect(page).toHaveURL(/\/live$/);

  await page.keyboard.press("Backspace");
  await expect(page).toHaveURL(/\/home$/);
});
