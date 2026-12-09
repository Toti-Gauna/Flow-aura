import { expect, type Page, test } from "@playwright/test";

/** Fase 8 en la TV: landing, perfiles y álbum de cartas manejados con el control. */

const focused = (page: Page) => page.locator('[data-focused="true"]');

test("la landing arranca en 'Empezar a ver' y lleva a los perfiles con foco", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-device", "tv");
  await expect(focused(page)).toHaveAccessibleName("Empezar a ver");
  await page.keyboard.press("ArrowRight");
  await expect(focused(page)).toHaveAccessibleName("TV en vivo");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/perfiles$/);
  await expect(focused(page)).toHaveAccessibleName("Principal");
  await page.keyboard.press("ArrowRight");
  await expect(focused(page)).toHaveAccessibleName("Invitado");

  // Back vuelve a la landing.
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/$/);
});

test("en el álbum, OK abre la carta y Back la cierra devolviendo el foco", async ({ page }) => {
  await page.addInitScript(
    (value) => {
      localStorage.setItem("flow-aura:gamification", value);
    },
    JSON.stringify({ v: 1, seed: "e2e", xp: 0, cards: [1, 2] }),
  );
  await page.goto("/aura");
  await expect(page.getByRole("heading", { level: 2, name: "Álbum de cartas" })).toBeVisible();

  // El álbum va debajo de misiones, pase y logros: se llega bajando con el control.
  await expect(async () => {
    await page.keyboard.press("ArrowDown");
    await expect(focused(page)).toHaveAccessibleName(/^Carta \d+ de 24/, { timeout: 400 });
  }).toPass({ timeout: 20_000 });
  const card = (await focused(page).getAttribute("aria-label")) ?? "";
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Dar vuelta" })).toHaveAttribute(
    "data-focused",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(focused(page)).toHaveAccessibleName(card);
});
