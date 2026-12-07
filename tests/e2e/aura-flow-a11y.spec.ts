import { expect, test } from "@playwright/test";

import { audit, join, openPhone, openTv } from "./aura-flow-helpers";

/**
 * Accesibilidad automática (axe, WCAG 2.1 A y AA) de las pantallas de Aura Flow, en la TV
 * (1920×1080) y en el celular (iPhone 14). Revisa contraste, nombres accesibles, roles y
 * estructura; la navegación con teclado se prueba en `aura-flow-lobby.spec.ts`.
 */

test("TV, celular y galería sin violaciones de axe", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const { tv, code } = await openTv(browser, baseURL!);
  await audit(tv, "TV · lobby");

  const phone = await openPhone(browser, baseURL!, code);
  await expect(phone.getByLabel("Tu nombre")).toBeVisible();
  await audit(phone, "celular · entrada");
  await join(phone, "Ana", "Cian");
  await audit(phone, "celular · sala de espera");
  await expect(tv.getByText("Ana")).toBeVisible();
  await audit(tv, "TV · lobby con jugadores");

  await phone.goto("/j");
  await audit(phone, "celular · código manual");

  await tv.goto("/games/aura-flow");
  await audit(tv, "presentación");
  await tv.goto("/games/aura-flow/gallery");
  await expect(tv.getByRole("heading", { name: "Galería" })).toBeVisible();
  await audit(tv, "galería vacía");
});
