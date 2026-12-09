import { expect, test } from "@playwright/test";

import { expectAccountProfiles, newAccount, signUp } from "./accounts-helpers";

/** Fase 9 en desktop: cuenta, perfiles propios con Kids y PIN, y "Mi cuenta". */

test("crear cuenta, sumar un perfil Kids con PIN y entrar con el PIN", async ({ page }) => {
  const account = newAccount("Lucía Gómez");
  await signUp(page, account);
  await expectAccountProfiles(page, ["Lucía"]);
  // Con cuenta, no se ven los perfiles demo.
  await expect(page.getByRole("button", { name: "Familia", exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Administrar perfiles" }).click();
  await page.getByRole("button", { name: "Agregar perfil" }).click();
  const editor = page.getByRole("dialog", { name: "Nuevo perfil" });
  await editor.getByLabel("Nombre").fill("Peques");
  await editor.getByRole("button", { name: "Gato" }).click();
  await expect(editor.getByRole("button", { name: "Gato" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await editor.getByRole("button", { name: "Aura Lima" }).click();
  await editor.getByRole("switch", { name: /Perfil Kids/ }).click();
  await editor.getByRole("button", { name: "Poner PIN" }).click();
  for (const digit of "2468")
    await editor.getByRole("button", { name: digit, exact: true }).click();
  await editor.getByRole("button", { name: "Confirmar" }).click();
  await editor.getByRole("button", { name: "Crear perfil" }).click();
  await expect(editor).toBeHidden();
  await page.getByRole("button", { name: "Listo" }).click();

  await page.getByRole("button", { name: "Peques, perfil Kids, con PIN" }).click();
  const prompt = page.getByRole("dialog", { name: "PIN de Peques" });
  await expect(prompt).toBeVisible();
  await page.keyboard.type("1111");
  await expect(prompt.getByRole("alert")).toContainText("PIN incorrecto");
  await page.keyboard.type("2468");
  await expect(page).toHaveURL(/\/kids$/);
  const profile = await page.evaluate(() => localStorage.getItem("flow-aura:profile"));
  expect(profile).toMatch(/^cuenta:cuenta_[\w-]+:perfil_[\w-]+$/);

  // Salir de Kids con una cuenta lleva a elegir perfil (el de un adulto puede tener PIN).
  await page.getByRole("button", { name: "Salir" }).click();
  const gate = page.getByRole("dialog", { name: "Salir de Kids" });
  const question = await gate.getByText(/¿Cuánto es/).textContent();
  const [, a, b] = /(\d+) × (\d+)/.exec(question!)!;
  await page.keyboard.type(String(Number(a) * Number(b)));
  await page.keyboard.press("Enter");
  await expectAccountProfiles(page, ["Lucía", "Peques"]);
});

test("Mi Lista es de cada perfil de la cuenta", async ({ page }) => {
  await signUp(page, newAccount("Tomás"));
  await expectAccountProfiles(page, ["Tomás"]);
  await page.getByRole("button", { name: "Administrar perfiles" }).click();
  await page.getByRole("button", { name: "Agregar perfil" }).click();
  const editor = page.getByRole("dialog", { name: "Nuevo perfil" });
  await editor.getByLabel("Nombre").fill("Invitada");
  await editor.getByRole("button", { name: "Crear perfil" }).click();
  await expect(editor).toBeHidden();
  await page.getByRole("button", { name: "Listo" }).click();

  const pick = async (name: string) => {
    await page.goto("/perfiles");
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
  };
  const listItems = page.locator("ul[aria-label='Mi Lista, en orden'] > li");

  await pick("Tomás");
  const hero = page.getByRole("region", { name: "Destacados" });
  await hero.getByRole("button", { name: /^Agregar .* a Mi Lista$/ }).click();
  await expect(hero.getByRole("button", { name: /^Quitar .* de Mi Lista$/ })).toBeVisible();

  await pick("Invitada");
  await page.goto("/my-list");
  await expect(page.getByRole("heading", { name: "Tu lista está vacía" })).toBeVisible();

  await pick("Tomás");
  await page.goto("/my-list");
  await expect(listItems).toHaveCount(1);
});

test("Mi cuenta muestra los perfiles y cerrar sesión vuelve a los perfiles demo", async ({
  page,
}) => {
  const account = newAccount("Ana");
  await signUp(page, account);
  await expectAccountProfiles(page, ["Ana"]);
  await page.getByRole("link", { name: "Mi cuenta" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(page.getByRole("heading", { level: 1, name: "Mi cuenta" })).toBeVisible();
  await expect(page.getByText(`Hola, ${account.name}`)).toBeVisible();
  await expect(page.getByText(account.email)).toBeVisible();
  await expect(page.getByRole("button", { name: "Editar a Ana" })).toBeVisible();
  await expect(page.getByText("Todavía no activaste ninguna TV.")).toBeVisible();

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/perfiles$/);
  await expect(page.getByRole("button", { name: "Familia", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ingresar" })).toBeVisible();
});
