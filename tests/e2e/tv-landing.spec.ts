import { expect, type Page, test } from "@playwright/test";

/** En la TV: la entrada, la presentación, los perfiles y el álbum de cartas, con el control. */

const focused = (page: Page) => page.locator('[data-focused="true"]');

test("la entrada ofrece activar la TV y deja seguir sin cuenta con el control", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-device", "tv");
  await expect(page.getByRole("heading", { level: 1, name: "Ingresá a Aura" })).toBeVisible();
  await expect(focused(page)).toHaveAccessibleName("Usar email y contraseña");
  await page.keyboard.press("ArrowDown");
  await expect(focused(page)).toHaveAccessibleName("Seguir sin cuenta");
  await page.keyboard.press("ArrowRight");
  await expect(focused(page)).toHaveAccessibleName("Conocé Flow Aura");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/perfiles$/);
  await expect(focused(page)).toHaveAccessibleName("Principal");
});

test("la presentación arranca en 'Empezar a ver' y lleva a los perfiles con foco", async ({
  page,
}) => {
  await page.goto("/conoce");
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

  // Elegir perfil es el inicio: Back no sale de ahí.
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/perfiles$/);
});

test("en el álbum, OK abre la carta y Back la cierra devolviendo el foco", async ({ page }) => {
  await page.addInitScript(
    (value) => {
      localStorage.setItem("flow-aura:gamification", value);
    },
    JSON.stringify({ v: 1, seed: "e2e", xp: 0, cards: [1, 2] }),
  );
  await page.goto("/cuenta/aura");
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
