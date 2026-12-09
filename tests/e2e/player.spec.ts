import { expect, type Page, test } from "@playwright/test";

/**
 * Player (fase 7) en los tres dispositivos. Los streams de demo se cortan a propósito: el
 * test no depende de la red ni de los códecs del Chromium de CI, y cubre el estado de error
 * (que deja los controles a mano).
 */

test.beforeEach(async ({ page }) => {
  await page.route(/\.(mpd|m3u8)(\?|$)/, (route) => route.abort());
});

const player = (page: Page) => page.locator("[data-player]");

test("desde la ficha, Reproducir abre el player y Volver regresa", async ({ page }) => {
  await page.goto("/title/distrito-neon");
  const play = page.getByRole("link", { name: /^(Reproducir|Reanudar) Distrito Neón/ });
  await expect(play).toBeVisible();
  await play.click();

  await expect(page).toHaveURL(/\/watch\/distrito-neon/);
  await expect(
    player(page).getByRole("heading", { level: 1, name: "Distrito Neón" }),
  ).toBeVisible();
  // Shaka reintenta el manifiesto antes de rendirse.
  await expect(player(page).getByRole("alert")).toContainText("No se pudo reproducir", {
    timeout: 30_000,
  });
  await expect(player(page).getByRole("button", { name: "Reintentar" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/title\/distrito-neon$/);
});

test("un episodio abre el player en ese episodio", async ({ page }) => {
  await page.goto("/watch/distrito-neon?t=1&e=2");
  await expect(player(page).getByText(/^T1 · E2 · /)).toBeVisible();
});

test("la guía en vivo abre un canal, cambia con el número y Atrás la cierra", async ({ page }) => {
  await page.goto("/live");
  await expect(page.getByRole("heading", { level: 1, name: "En vivo" })).toBeVisible();
  const guide = page.getByRole("list", { name: "Guía de canales" });
  await expect(guide.getByRole("button", { name: /^Ver Aura Uno, canal 1/ })).toBeVisible();

  await guide.getByRole("button", { name: /^Ver Aura Uno, canal 1/ }).click();
  await expect(page).toHaveURL(/\?canal=aura-uno$/);
  await expect(player(page).getByRole("heading", { level: 1, name: "Aura Uno" })).toBeVisible();
  await expect(player(page).getByText("En vivo", { exact: true })).toBeVisible();

  await page.keyboard.press("3");
  await expect(player(page).getByRole("status").filter({ hasText: "Canal 3" })).toBeVisible();
  await expect(page).toHaveURL(/\?canal=cine-brillo$/);
  await expect(player(page).getByRole("heading", { level: 1, name: "Cine Brillo" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(player(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/live$/);
});

test("los filtros de la guía muestran una categoría", async ({ page }) => {
  await page.goto("/live");
  const guide = page.getByRole("list", { name: "Guía de canales" });
  await expect(guide.getByRole("listitem")).toHaveCount(20);
  await page.getByRole("button", { name: "Deportes", exact: true }).click();
  await expect(guide.getByRole("listitem")).toHaveCount(2);
});
