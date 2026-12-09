import { expect, test } from "@playwright/test";

import { expectAccountProfiles, field, newAccount, signUp } from "./accounts-helpers";

/** Fase 9 en el celular: ingresar, errores claros y el acceso a la cuenta desde la Home. */

test("ingresar valida los campos y avisa si los datos no coinciden", async ({ page }) => {
  const account = newAccount("Martín");
  await signUp(page, account);
  await expectAccountProfiles(page, ["Martín"]);
  await page.getByRole("link", { name: "Mi cuenta" }).click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/perfiles$/);

  await page.getByRole("link", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/ingresar$/);
  await expect(page.getByRole("heading", { level: 1, name: "Ingresá" })).toBeVisible();
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByText("Ingresá un email válido.")).toBeVisible();

  await field(page, "Email").fill(account.email);
  await field(page, "Contraseña").fill("otra contraseña");
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "no coinciden" })).toBeVisible();

  await field(page, "Contraseña").fill(account.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expectAccountProfiles(page, ["Martín"]);
});

test("crear cuenta no acepta un email repetido", async ({ page }) => {
  const account = newAccount("Paula");
  await signUp(page, account);
  await expectAccountProfiles(page, ["Paula"]);
  await page.evaluate(() => localStorage.removeItem("flow-aura:session"));
  await signUp(page, account);
  await expect(page.getByText("Ya hay una cuenta con ese email.")).toBeVisible();
});

test("en la Home, el avatar del perfil lleva a Mi cuenta", async ({ page }) => {
  await signUp(page, newAccount("Sol"));
  await expectAccountProfiles(page, ["Sol"]);
  await page.getByRole("button", { name: "Sol", exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.getByRole("link", { name: "Mi cuenta, perfil Sol" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(page.getByText("Hola, Sol")).toBeVisible();
});
