import { expect, test, type Page } from "@playwright/test";

import { expectAccountProfiles, newAccount, signUp } from "./accounts-helpers";

/**
 * Desbloqueo rápido (docs/BIOMETRICS.md) sin cámara ni red: lo que tiene que pasar alrededor
 * del reconocimiento. El navegador de los tests no tiene cámara, así que la cara nunca
 * desbloquea: el diálogo lo dice y el PIN sigue funcionando. El reconocimiento en sí se
 * prueba con datos sintéticos (tests/unit/biometrics) y, a mano, con la cámara de mentira.
 */

const PIN = "2468";

async function setPin(page: Page, name: string) {
  await page.getByRole("button", { name: "Administrar perfiles" }).click();
  await page.getByRole("button", { name: `Editar a ${name}` }).click();
  const editor = page.getByRole("dialog", { name: `Editar a ${name}` });
  await editor.getByRole("button", { name: "Poner PIN" }).click();
  for (const digit of PIN) await editor.getByRole("button", { name: digit, exact: true }).click();
  await editor.getByRole("button", { name: "Confirmar" }).click();
  await editor.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(editor).toBeHidden();
}

/** Deja una cara "registrada" para el primer perfil (un descriptor cualquiera). */
async function fakeEnrolledFace(page: Page): Promise<string> {
  return page.evaluate(() => {
    const snapshot = JSON.parse(localStorage.getItem("flow-aura:account") ?? "null") as {
      profiles: { id: string }[];
    };
    const key = `flow-aura:biometrics:${snapshot.profiles[0]!.id}`;
    const descriptor = Array.from({ length: 128 }, (_, i) => (i % 7) / 50 + 0.01);
    localStorage.setItem(
      key,
      JSON.stringify({ face: { descriptors: [descriptor], createdAt: Date.now() } }),
    );
    return key;
  });
}

test("con una cara registrada y sin cámara, el diálogo ofrece Rostro y PIN y el PIN entra", async ({
  page,
}) => {
  await signUp(page, newAccount("Lucía Gómez"));
  await expectAccountProfiles(page, ["Lucía"]);
  await setPin(page, "Lucía");
  await fakeEnrolledFace(page);
  await page.goto("/perfiles");

  await page.getByRole("button", { name: /^Lucía/ }).click();
  const prompt = page.getByRole("dialog", { name: "Desbloquear a Lucía" });
  await expect(prompt.getByRole("tab", { name: "Rostro" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(prompt.getByRole("tab", { name: "PIN" })).toBeVisible();
  await expect(prompt.getByRole("tab", { name: "Señas" })).toHaveCount(0);
  // Sin cámara (o sin permiso) falla cerrado y lo explica.
  await expect(prompt.getByRole("alert").filter({ hasText: /cámara/ })).toBeVisible();
  await expect(page).toHaveURL(/\/perfiles\/?$/);

  await prompt.getByRole("button", { name: "Usar el PIN" }).click();
  await expect(prompt.getByRole("tab", { name: "PIN" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.type(PIN);
  await expect(page).toHaveURL(/\/home\/?$/);
});

test("el editor muestra lo registrado, lo quita, y quitar el PIN lo borra", async ({ page }) => {
  await signUp(page, newAccount("Tomás"));
  await expectAccountProfiles(page, ["Tomás"]);

  // Sin PIN no se puede registrar nada.
  await page.getByRole("button", { name: "Administrar perfiles" }).click();
  await page.getByRole("button", { name: "Editar a Tomás" }).click();
  let editor = page.getByRole("dialog", { name: "Editar a Tomás" });
  await expect(editor.getByText("Desbloqueo rápido en este dispositivo")).toBeVisible();
  await expect(editor.getByText(/Hace falta un PIN/)).toBeVisible();
  await expect(editor.getByRole("button", { name: "Registrar: Rostro" })).toBeDisabled();
  await editor.getByRole("button", { name: "Cerrar" }).click();
  await page.getByRole("button", { name: "Listo" }).click();

  await setPin(page, "Tomás");
  const key = await fakeEnrolledFace(page);
  await page.goto("/perfiles");
  await page.getByRole("button", { name: "Administrar perfiles" }).click();
  await page.getByRole("button", { name: "Editar a Tomás" }).click();
  editor = page.getByRole("dialog", { name: "Editar a Tomás" });
  await expect(editor.getByText(/Registrado el/)).toBeVisible();
  await expect(editor.getByRole("button", { name: "Volver a registrar: Rostro" })).toBeEnabled();

  // Registrar pide el PIN del perfil antes de prender la cámara.
  await editor.getByRole("button", { name: "Volver a registrar: Rostro" }).click();
  await expect(editor.getByText("Escribí el PIN de Tomás para continuar")).toBeVisible();
  await editor.getByRole("button", { name: "Cancelar" }).click();

  await editor.getByRole("button", { name: "Quitar el rostro" }).click();
  await expect(editor.getByText("Se quitó el rostro de este dispositivo.")).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBeNull();

  // Quitar el PIN borra lo registrado.
  await page.evaluate(
    (k) =>
      localStorage.setItem(
        k,
        JSON.stringify({
          face: { descriptors: [Array.from({ length: 128 }, () => 0.1)], createdAt: 1 },
        }),
      ),
    key,
  );
  await editor.getByRole("button", { name: "Quitar", exact: true }).click();
  await editor.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(editor).toBeHidden();
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBeNull();
});
