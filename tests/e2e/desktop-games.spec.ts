import { expect, test } from "@playwright/test";

/** Aura es el hub de juegos; Tu Aura (la gamificación) vive en la cuenta. Memoria y Trivia. */

test("el hub lista las cuatro familias y cada tarjeta lleva a su juego", async ({ page }) => {
  await page.goto("/aura");
  await expect(page.getByRole("heading", { level: 1, name: "Jugá en familia" })).toBeVisible();
  for (const family of [
    "Con los celulares de control",
    "Con el sensor de movimiento",
    "Online",
    "De a uno",
  ]) {
    await expect(page.getByRole("heading", { level: 2, name: family, exact: true })).toBeVisible();
  }
  // El destacado y, en su familia, las tarjetas con el link del registro.
  await expect(page.getByRole("link", { name: "Jugar Aura Flow" })).toHaveAttribute(
    "href",
    "/games/aura-flow",
  );
  const solo = page.getByRole("region", { name: "De a uno" });
  await expect(solo.getByRole("link")).toHaveCount(2);
  await expect(solo.getByRole("link", { name: /Memoria/ })).toHaveAttribute(
    "href",
    "/games/memoria",
  );
  const motion = page.getByRole("region", { name: "Con el sensor de movimiento" });
  await expect(motion.getByRole("link", { name: /Jugá con las manos/ })).toHaveAttribute(
    "href",
    "/gestos",
  );

  await solo.getByRole("link", { name: /Trivia/ }).click();
  await expect(page).toHaveURL(/\/games\/trivia$/);
  await expect(page.getByRole("heading", { level: 1, name: "Trivia" })).toBeVisible();
  await page.getByRole("link", { name: "Volver a Aura" }).click();
  await expect(page).toHaveURL(/\/aura$/);
});

test("Aura sigue en la navegación y Tu Aura se abre desde el usuario", async ({ page }) => {
  await page.goto("/aura");
  const nav = page.getByRole("navigation", { name: "Principal" });
  await expect(nav.getByRole("link", { name: "Aura", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.getByRole("banner").getByRole("link", { name: "Tu Aura" }).click();
  await expect(page).toHaveURL(/\/cuenta\/aura$/);
  // El hub de Tu Aura se dibuja al hidratar (los datos viven en el navegador).
  await expect(page.getByRole("heading", { level: 1, name: "Tu Aura" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole("heading", { level: 2, name: "Álbum de cartas" })).toBeVisible();

  // Desde Mi cuenta también se llega, y "Tu año en Aura" sigue en su dirección.
  await page.goto("/cuenta");
  await page.getByRole("link", { name: "Abrir Tu Aura" }).click();
  await expect(page).toHaveURL(/\/cuenta\/aura$/);
  await page.getByRole("link", { name: /Tu año en Aura/ }).click();
  await expect(page).toHaveURL(/\/aura\/wrapped$/);
});

test("Memoria: dos cartas dadas vuelta cuentan una jugada", async ({ page }) => {
  await page.goto("/games/memoria");
  await expect(page.getByRole("heading", { level: 1, name: "Memoria" })).toBeVisible();
  const board = page.getByRole("group", { name: "Tablero de Memoria" });
  const cards = board.getByRole("button");
  await expect(cards).toHaveCount(16);
  await expect(page.getByTestId("memoria-moves")).toHaveText("0");

  await expect(async () => {
    await cards.nth(0).click();
    await expect(cards.nth(0)).toHaveAccessibleName(/^Carta 1: .+/, { timeout: 1000 });
  }).toPass();
  await expect(page.getByTestId("memoria-moves")).toHaveText("0");
  await cards.nth(1).click();
  await expect(cards.nth(1)).toHaveAccessibleName(/^Carta 2: .+/);
  await expect(page.getByTestId("memoria-moves")).toHaveText("1");

  // Con el teclado: flechas para moverse y Enter para dar vuelta.
  await cards.nth(1).focus();
  await page.keyboard.press("ArrowRight");
  await expect(cards.nth(2)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(cards.nth(6)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cards.nth(6)).toHaveAccessibleName(/^Carta 7: .+/);

  // Otro tamaño reparte de nuevo.
  await page.getByRole("button", { name: "6×4, 12 parejas" }).click();
  await expect(cards).toHaveCount(24);
  await expect(page.getByTestId("memoria-moves")).toHaveText("0");
});

test("Trivia: responder con el teclado muestra el resultado y pasa de pregunta", async ({
  page,
}) => {
  await page.goto("/games/trivia");
  // El botón está en el HTML antes de hidratar: se reintenta hasta que responde.
  await expect(async () => {
    await page.getByRole("button", { name: "Empezar" }).click({ timeout: 1000 });
    await expect(page.getByText("Pregunta 1 de 10")).toBeVisible({ timeout: 1000 });
  }).toPass();
  const options = page.getByRole("list", { name: "Opciones" }).getByRole("button");
  await expect(options).toHaveCount(4);

  await page.keyboard.press("2");
  // Queda marcada la correcta (y, si se erró, la elegida).
  await expect(page.locator("[data-result=right]")).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: /Correcto|La respuesta/ })).toBeVisible();
  const score = Number((await page.getByTestId("trivia-score").textContent())?.replace(/\D/g, ""));
  const wrong = await page.locator("[data-result=wrong]").count();
  expect(score > 0).toBe(wrong === 0);

  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByText("Pregunta 2 de 10")).toBeVisible();
  await expect(page.locator("[data-result]")).toHaveCount(0);
});
