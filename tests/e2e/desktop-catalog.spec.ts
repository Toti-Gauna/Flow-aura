import { expect, type Page, test } from "@playwright/test";

/** Desktop: ficha completa, búsqueda con filtros y mega-menú, Mi Lista reordenable y Kids. */

const results = (page: Page) => page.locator("main ul li a[href^='/title/']");
const listItems = (page: Page) => page.locator("ul[aria-label='Mi Lista, en orden'] > li");
const listNames = (page: Page) =>
  listItems(page).evaluateAll((items) =>
    items.map((item) => item.getAttribute("aria-label")!.split(",")[0]),
  );

test("la ficha muestra temporadas, elenco, ficha técnica y reacciones", async ({ page }) => {
  await page.goto("/title/distrito-neon");
  await expect(page.getByRole("heading", { level: 1, name: "Distrito Neón" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ficha técnica" })).toBeVisible();
  await expect(page.getByText("Audiodescripción")).toBeVisible();
  await expect(page.getByText("Subtítulos", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Temporada 2" }).click();
  await expect(page.getByRole("button", { name: "Temporada 2" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("a[aria-label^='Ver episodio 1:']")).toBeVisible();

  const love = page.getByRole("button", { name: /^Me encanta/ });
  await love.click();
  await expect(love).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Ver tráiler" }).click();
  await expect(page.getByRole("dialog", { name: "Tráiler: Distrito Neón" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: /^Delfina Cabral/ }).click();
  await expect(page).toHaveURL(/\/search\?q=Delfina/);
  await expect(results(page).first()).toBeVisible();
});

test("busca al escribir, tolera errores y refleja la búsqueda en la URL", async ({ page }) => {
  await page.goto("/search");
  const box = page.getByRole("combobox", { name: /Buscar títulos/ });
  // Lo escrito antes de hidratar se pierde (el input es controlado): se reintenta hasta que
  // la búsqueda responde.
  await expect(async () => {
    await box.fill("distrto neon");
    await expect(page.getByRole("option", { name: /Distrito Neón/ })).toBeVisible({
      timeout: 1500,
    });
  }).toPass();
  await expect(results(page)).toHaveCount(1);
  await expect(page).toHaveURL(/q=distrto\+neon/);

  await box.press("Enter");
  await box.fill("");
  await expect(page.getByRole("region", { name: "Búsquedas recientes" })).toContainText(
    "distrto neon",
  );

  await page.getByRole("button", { name: /^Drama,/ }).click();
  await expect(page).toHaveURL(/genre=drama/);
  await expect(
    page.getByRole("group", { name: "Género" }).getByRole("button", { name: "Drama" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("el mega-menú abre la búsqueda filtrada por género", async ({ page }) => {
  await page.goto("/home");
  const trigger = page.getByRole("button", { name: "Categorías" });
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page
    .getByRole("navigation", { name: "Géneros" })
    .getByRole("link", { name: "Comedia" })
    .click();
  await expect(page).toHaveURL(/\/search\?genre=comedia/);
  await expect(results(page).first()).toBeVisible();

  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
});

test("Mi Lista se reordena con botones y con el teclado, y se puede deshacer", async ({ page }) => {
  await page.goto("/my-list");
  await expect(page.getByText("Tu lista está vacía")).toBeVisible();
  await page.evaluate(() =>
    window.localStorage.setItem(
      "flow-aura:my-list",
      JSON.stringify(["distrito-neon", "brillo", "escarcha"]),
    ),
  );
  await page.reload();
  await expect(listItems(page)).toHaveCount(3);
  expect(await listNames(page)).toEqual(["Distrito Neón", "Brillo", "Escarcha"]);

  await page.getByRole("button", { name: "Bajar Distrito Neón" }).click();
  await expect.poll(() => listNames(page)).toEqual(["Brillo", "Distrito Neón", "Escarcha"]);

  // Espacio agarra, flechas mueven (la grilla es de dos columnas: ↓ baja una fila).
  await listItems(page).first().focus();
  await page.keyboard.press(" ");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press(" ");
  await expect.poll(() => listNames(page)).toEqual(["Distrito Neón", "Brillo", "Escarcha"]);

  await page.getByRole("button", { name: "Quitar Escarcha de Mi Lista" }).click();
  await expect(listItems(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(listItems(page)).toHaveCount(3);
});

test("Kids: la mascota responde y salir pide una cuenta para adultos", async ({ page }) => {
  await page.goto("/kids");
  await expect(page.getByRole("heading", { level: 1, name: "¡Hola! ¿Qué vemos?" })).toBeVisible();
  const bubble = page.getByRole("region", { name: "Bienvenida" }).locator("p[aria-live]");
  const before = await bubble.textContent();
  // Hasta hidratar, el click no llega: se reintenta hasta que la frase cambie.
  await expect(async () => {
    await page.getByRole("button", { name: /^Auri/ }).click();
    await expect(bubble).not.toHaveText(before!, { timeout: 1_000 });
  }).toPass();

  await page.getByRole("button", { name: "Salir" }).click();
  const dialog = page.getByRole("dialog", { name: "Salir de Kids" });
  await expect(dialog.getByRole("button", { name: "Confirmar" })).toBeVisible();
  await page.keyboard.type("1");
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("alert")).toContainText("Esa no es");

  const question = await dialog.getByText(/¿Cuánto es/).textContent();
  const [, a, b] = /(\d+) × (\d+)/.exec(question!)!;
  await page.keyboard.type(String(Number(a) * Number(b)));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/home$/);
});
