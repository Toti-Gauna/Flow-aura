import { expect, type Page, test } from "./fixtures";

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

/** Del destacado baja a los rails: primero los segmentos de progreso, después "Seguir viendo". */
async function toRails(page: Page) {
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("group", { name: "Elegir destacado" }).locator('[data-focused="true"]'),
  ).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await expect(rail(page, "continue").locator('[data-focused="true"]')).toBeFocused();
}

test("arranca en el destacado y las flechas recorren los rails", async ({ page }) => {
  // La acción principal del destacado: "Reproducir" (o "Ver ficha" si todavía no se estrenó).
  await expect(focused(page)).toHaveAccessibleName(/^(Reproducir |Reanudar |Ver ficha$)/);
  await toRails(page);
  const first = await focused(page).getAttribute("href");

  await page.keyboard.press("ArrowRight");
  await expect(focused(page)).not.toHaveAttribute("href", first!);
  await expect(rail(page, "continue").locator('[data-focused="true"]')).toHaveCount(1);

  await page.keyboard.press("ArrowDown");
  await expect(rail(page, "for-you").locator('[data-focused="true"]')).toBeFocused();
  // En TV el rail anuncia el título enfocado en su encabezado.
  await expect(rail(page, "for-you").locator("[aria-live]")).not.toBeEmpty();

  // Al volver, el rail recuerda el último póster enfocado.
  await page.keyboard.press("ArrowRight");
  const second = await focused(page).getAttribute("href");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await expect(focused(page)).toHaveAttribute("href", second!);
});

test("el foco queda dentro del área segura y sigue visible al avanzar", async ({ page }) => {
  await toRails(page);
  await page.keyboard.press("ArrowDown");
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(600);
  const box = await focused(page).boundingBox();
  expect(box).not.toBeNull();
  // Overscan 5 % y tercio izquierdo/central de la pantalla.
  expect(box!.x).toBeGreaterThanOrEqual(1920 * 0.05);
  expect(box!.x).toBeLessThanOrEqual(1920 * (2 / 3));
  expect(box!.x + box!.width).toBeLessThanOrEqual(1920 * 0.95);
});

test("← lleva al menú lateral, que se expande, y → vuelve al destacado", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Principal" });
  const cta = await focused(page).getAttribute("href");
  await page.keyboard.press("ArrowLeft");
  await expect(nav).toHaveAttribute("data-expanded", "true");
  await expect(nav.getByRole("link", { name: "Inicio" })).toBeFocused();

  await page.keyboard.press("ArrowRight");
  await expect(nav).toHaveAttribute("data-expanded", "false");
  await expect(focused(page)).toHaveAttribute("href", cta!);
});

test("Enter abre la ficha y Back vuelve con el foco restaurado", async ({ page }) => {
  await toRails(page);
  await page.keyboard.press("ArrowDown");
  const poster = await focused(page).getAttribute("href");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(poster!);
  // La acción principal recibe el foco: "Reproducir"; sin stream, el tráiler o "Volver".
  await expect(focused(page)).toHaveAccessibleName(/^(Reproducir |Reanudar |Ver tráiler$|Volver$)/);

  // Las reacciones cierran la fila de acciones: se llega con → (cuántas acciones hay antes
  // depende del título: Mi Lista, Ver juntos, el tráiler).
  await expect(async () => {
    await page.keyboard.press("ArrowRight");
    await expect(focused(page)).toHaveAccessibleName(/No es para mí|Me gusta|Me encanta/, {
      timeout: 500,
    });
  }).toPass();

  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/home$/);
  await expect(focused(page)).toHaveAttribute("href", poster!);
});

test("en una sección, Back enfoca el menú y después vuelve a Inicio", async ({ page }) => {
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/live$/);
  // La guía arranca en el primer filtro.
  await expect(page.getByRole("button", { name: "Todos", exact: true })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation", { name: "Principal" })).toHaveAttribute(
    "data-expanded",
    "true",
  );
  await expect(page).toHaveURL(/\/live$/);

  await page.keyboard.press("Backspace");
  await expect(page).toHaveURL(/\/home$/);
});
