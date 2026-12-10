import { expect, test, type Page } from "@playwright/test";

import { join, openPhone, openTv } from "./aura-flow-helpers";

/**
 * Lobby de Aura Flow con dispositivos reales: una TV (1920×1080, solo teclado) y varios
 * celulares (iPhone 14) contra el servicio realtime y Next.js.
 */

const orb = (page: Page, name: string) => page.getByRole("img", { name: new RegExp(`^${name},`) });

test("TV y celulares: código, QR, presencia, anfitrión de respaldo, reconexión y expulsión", async ({
  browser,
  baseURL,
}) => {
  const { tv, code } = await openTv(browser, baseURL!);
  expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);
  await expect(
    tv.getByRole("img", { name: `Código QR para entrar a la sala ${code}` }),
  ).toBeVisible();
  await expect(tv.getByRole("button", { name: "Empezar partida" })).toBeDisabled();

  // El primer celular es anfitrión de respaldo.
  const ana = await openPhone(browser, baseURL!, code);
  await join(ana, "Ana", "Cian");
  await expect(ana.getByText(/Sos anfitrión de respaldo/)).toBeVisible();
  await expect(orb(tv, "Ana")).toHaveAccessibleName(/anfitrión/);

  const beto = await openPhone(browser, baseURL!, code);
  await join(beto, "Beto", "Ámbar");
  await expect(beto.getByText("Esperando a que Ana empiece la partida…")).toBeVisible();
  await expect(tv.getByText("Todo listo. ¡A dibujar!")).toBeVisible();

  // Recargar el celular reanuda la sesión con el token: sin formulario ni jugador duplicado.
  await beto.reload();
  await expect(beto.getByRole("heading", { name: "¡Hola, Beto!" })).toBeVisible();
  await expect(tv.getByText("2 de 8")).toBeVisible();

  // Presencia: al cerrar el celular, la TV lo muestra desconectado.
  const caro = await openPhone(browser, baseURL!, code);
  await join(caro, "Caro", "Coral");
  await caro.context().close();
  await expect(orb(tv, "Caro")).toHaveAccessibleName(/desconectado/);

  // La TV expulsa con el control remoto (teclado).
  await tv.getByRole("button", { name: /Caro.*opciones/ }).focus();
  await tv.keyboard.press("Enter");
  await expect(tv.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await tv.keyboard.press("ArrowRight");
  await expect(tv.getByRole("button", { name: "Expulsar" })).toBeFocused();
  await tv.keyboard.press("Enter");
  await expect(tv.getByText("2 de 8")).toBeVisible();

  // Un invitado no puede iniciar; el anfitrión de respaldo sí, y todos ven la partida.
  await expect(beto.getByRole("button", { name: "Empezar partida" })).toHaveCount(0);
  await ana.getByRole("button", { name: "Empezar partida" }).click();
  await expect(tv.getByText(/Ronda 1 de 6/i)).toBeVisible();
  await expect(beto.getByText(/Ronda 1 de 6/i)).toBeVisible();
});

test("la TV se maneja solo con flechas y OK", async ({ browser, baseURL }) => {
  const { tv } = await openTv(browser, baseURL!);
  const focused = () =>
    tv.evaluate(() => {
      const el = document.activeElement;
      return el?.getAttribute("aria-label") ?? el?.textContent?.trim() ?? "";
    });

  // Sin foco, la primera flecha entra a la pantalla (el botón principal está deshabilitado
  // hasta que haya 2 jugadores, así que arranca en el primer ajuste).
  await tv.keyboard.press("ArrowDown");
  expect(await focused()).toBe("Clásico");

  await tv.keyboard.press("ArrowRight");
  expect(await focused()).toBe("Relámpago");
  await tv.keyboard.press("Enter");
  await expect(tv.getByRole("button", { name: "Relámpago" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Fila de palabras (idioma y modo Kids) y después la del tiempo.
  await tv.keyboard.press("ArrowDown");
  expect(["Español", "English", "Português", "Kids"]).toContain(await focused());
  await tv.keyboard.press("ArrowDown");
  expect(await focused()).toMatch(/^Más /);
  await tv.keyboard.press("Enter");
  await expect(tv.getByText(/^(\+10 s|4)$/)).toBeVisible();

  await tv.keyboard.press("ArrowUp");
  expect(["Español", "English", "Português", "Kids"]).toContain(await focused());
  await tv.keyboard.press("ArrowUp");
  expect(["Clásico", "Relámpago", "Maratón"]).toContain(await focused());
});

test("código inválido o inexistente desde el celular", async ({ browser, baseURL }) => {
  const phone = await openPhone(browser, baseURL!, "ZZ");
  await expect(phone.getByText("Ese código no existe: tiene que tener 4 letras.")).toBeVisible();

  // Lo escrito antes de hidratar se pierde (el input es controlado): se reintenta hasta que
  // el botón se habilita.
  const next = phone.getByRole("button", { name: "Continuar" });
  await expect(async () => {
    await phone.getByLabel("Código de sala").fill("zzzz");
    await expect(next).toBeEnabled({ timeout: 1_000 });
  }).toPass();
  await next.click();
  await expect(phone).toHaveURL(/\/j\/ZZZZ$/);
  await phone.getByLabel("Tu nombre").fill("Ana");
  await phone.getByRole("button", { name: "Entrar a la sala" }).click();
  await expect(phone.getByRole("heading", { name: "No encontramos esa sala" })).toBeVisible();
});
