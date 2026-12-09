import { expect, type Page } from "@playwright/test";

/**
 * Fase 9 en el sitio de los tests: `next dev` sin base de datos usa las cuentas del navegador
 * (backend `device`), con el mismo contrato y los mismos hashes que la API.
 */
export interface TestAccount {
  name: string;
  email: string;
  password: string;
}

let counter = 0;
export function newAccount(name: string): TestAccount {
  counter += 1;
  const slug = name.toLowerCase().replace(/[^a-z]/g, "");
  return {
    name,
    email: `${slug}.${Date.now()}.${counter}@ejemplo.com`,
    password: "mirando series",
  };
}

/**
 * Campo visible por su etiqueta: Next deja montadas (ocultas) las páginas que se visitaron
 * antes, con sus propios campos.
 */
export const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });

/** Crea la cuenta desde /crear-cuenta (o la ruta dada). */
export async function signUp(page: Page, account: TestAccount, path = "/crear-cuenta") {
  await page.goto(path);
  await field(page, "Tu nombre").fill(account.name);
  await field(page, "Email").fill(account.email);
  await field(page, "Contraseña").fill(account.password);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
}

export async function expectAccountProfiles(page: Page, names: string[]) {
  await expect(page).toHaveURL(/\/perfiles\/?$/);
  for (const name of names) {
    await expect(page.getByRole("button", { name: new RegExp(`^${name}(,|$)`) })).toBeVisible();
  }
}
