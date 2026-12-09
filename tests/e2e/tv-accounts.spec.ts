import { expect, type Page, test } from "@playwright/test";

import { field, newAccount, signUp } from "./accounts-helpers";

/**
 * Fase 9 en la TV: ingresar con un código que se aprueba desde el celular. En el sitio sin
 * servidor, la TV y el celular son pestañas del mismo navegador (como en la demo publicada).
 */

const focused = (page: Page) => page.locator('[data-focused="true"]');

test("la TV muestra un código y entra cuando el celular lo aprueba", async ({ page, context }) => {
  await page.goto("/ingresar");
  await expect(page.locator("html")).toHaveAttribute("data-device", "tv");
  await expect(page.getByRole("heading", { level: 1, name: "Ingresá a Flow Aura" })).toBeVisible();
  const code = page.locator("p[aria-live=polite]").filter({ hasText: /^[A-Z]{4}-[A-Z]{4}$/ });
  await expect(code).toBeVisible();
  await expect(page.getByRole("img", { name: /^QR para activar con el código/ })).toBeVisible();
  await expect(page.getByText(/vence en \d+:\d{2}/)).toBeVisible();
  await expect(focused(page)).toHaveAccessibleName("Usar email y contraseña");
  const userCode = (await code.textContent())!.trim();

  // El celular abre el link del QR, crea la cuenta y vuelve a confirmar.
  const phone = await context.newPage();
  await phone.goto(`/activar?codigo=${userCode}`);
  await phone.getByRole("link", { name: "Crear una cuenta" }).click();
  const account = newAccount("Martín");
  await field(phone, "Tu nombre").fill(account.name);
  await field(phone, "Email").fill(account.email);
  await field(phone, "Contraseña").fill(account.password);
  await phone.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(phone).toHaveURL(/\/activar\?codigo=/);
  await expect(phone.getByText("Samsung Smart TV")).toBeVisible();
  await phone.getByRole("button", { name: "Activar" }).click();
  await expect(phone.getByText("¡Listo! La TV ya entra con tu cuenta.")).toBeVisible();

  // La TV se entera sola y pasa a los perfiles de la cuenta, con foco.
  await expect(page).toHaveURL(/\/perfiles$/, { timeout: 15_000 });
  await expect(focused(page)).toHaveAccessibleName("Martín");

  // "Mi cuenta" lista la TV y se puede desvincular.
  await phone.getByRole("link", { name: "Ir a Mi cuenta" }).click();
  await expect(phone).toHaveURL(/\/cuenta$/);
  await phone.getByRole("button", { name: "Desvincular Samsung Smart TV" }).click();
  await expect(phone.getByText("Todavía no activaste ninguna TV.")).toBeVisible();
});

test("'No fui yo' rechaza el código y la TV ofrece uno nuevo", async ({ page, context }) => {
  await page.goto("/ingresar");
  const code = page.locator("p[aria-live=polite]").filter({ hasText: /^[A-Z]{4}-[A-Z]{4}$/ });
  const userCode = (await code.textContent())!.trim();

  const phone = await context.newPage();
  await signUp(phone, newAccount("Rocío"), `/crear-cuenta?next=${encodeURIComponent("/activar")}`);
  await expect(phone).toHaveURL(/\/activar$/);
  await field(phone, "Código de la TV").fill(userCode.toLowerCase());
  await phone.getByRole("button", { name: "Continuar" }).click();
  await phone.getByRole("button", { name: "No fui yo" }).click();

  await expect(page.getByText("Rechazaron la activación. Pedí otro código.")).toBeVisible({
    timeout: 15_000,
  });
  await expect(focused(page)).toHaveAccessibleName("Pedir otro código");
  await page.keyboard.press("Enter");
  await expect(code).toBeVisible();
  await expect(code).not.toHaveText(userCode);
});

test("con el control se pasa al formulario con email y se vuelve al código", async ({ page }) => {
  await page.goto("/ingresar");
  await expect(focused(page)).toHaveAccessibleName("Usar email y contraseña");
  await page.keyboard.press("Enter");
  await expect(field(page, "Email")).toBeVisible();
  await page.getByRole("button", { name: "Volver al código" }).click();
  await expect(
    page.locator("p[aria-live=polite]").filter({ hasText: /^[A-Z]{4}-[A-Z]{4}$/ }),
  ).toBeVisible();
});
