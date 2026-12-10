import { expect, type Page, test } from "@playwright/test";

/**
 * Service worker de producción sobre el sitio exportado: se registra solo, guarda lo que se
 * ve, muestra el aviso y la página "Sin conexión" sin red, y ofrece actualizar cuando hay una
 * versión nueva. Las direcciones son relativas al base path (`baseURL`).
 */

async function waitForWorker(page: Page) {
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), {
      timeout: 30_000,
    })
    .toBe(true);
}

test("sin conexión: lo visto se sigue viendo y lo nuevo muestra el aviso", async ({
  page,
  context,
}) => {
  await page.goto("home/");
  await waitForWorker(page);
  // Con el worker de este mismo build no hay nada que actualizar.
  await expect(page.getByText("Hay una versión nueva de Aura.")).toHaveCount(0);
  await page.goto("live/");
  await expect(page.getByRole("heading", { level: 1, name: "En vivo" })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "En vivo" })).toBeVisible();
  await expect(page.getByText("Sin conexión. Ves lo que ya estaba guardado")).toBeVisible();

  // La Home ya estaba guardada: la navegación del cliente también funciona sin red.
  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("link", { name: "Inicio" })
    .click();
  await expect(page).toHaveURL(/\/home\/$/);

  await page.goto("my-list/");
  await expect(page.getByRole("heading", { level: 1, name: "Sin conexión" })).toBeVisible();
  await page.goto("en/search/");
  await expect(page.getByRole("heading", { level: 1, name: "You're offline" })).toBeVisible();

  await context.setOffline(false);
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Search" })).toBeVisible();
});

/**
 * Otro deploy cambia la URL del worker que registra la página. Acá se simula registrando a
 * mano una URL nueva: tras aceptar, la página recargada vuelve a registrar la de este build
 * (en un deploy real sería la misma que la activa), así que solo se mira el worker activo.
 */
test("una versión nueva del worker ofrece actualizar y recarga al aceptar", async ({ page }) => {
  await page.goto("home/");
  await waitForWorker(page);
  const before = await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? "");
  // Otro deploy = otra URL del worker: se instala y queda esperando.
  await page.evaluate(async () => {
    const current = new URL(navigator.serviceWorker.controller!.scriptURL);
    current.searchParams.set("v", "e2e-next");
    await navigator.serviceWorker.register(current.pathname + current.search, {
      scope: new URL(".", current).pathname,
    });
  });
  await expect(page.getByText("Hay una versión nueva de Aura.")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Actualizar" }).click();
  // Al aceptar, la página se recarga: durante la recarga no hay contexto para evaluar.
  const controller = () =>
    page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? "").catch(() => "");
  await expect.poll(controller, { timeout: 30_000 }).toContain("v=e2e-next");
  expect(before).not.toContain("v=e2e-next");
});

test("la invitación a instalar se puede rechazar y no vuelve", async ({ page }) => {
  await page.goto("home/");
  const offer = () =>
    page.evaluate(() => {
      const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
        prompt: () => Promise.resolve(),
        userChoice: Promise.resolve({ outcome: "dismissed" }),
      });
      window.dispatchEvent(event);
    });
  await expect(page.getByRole("link", { name: "Inicio" }).first()).toBeVisible();
  await offer();
  await expect(page.getByText("Instalá Aura en este dispositivo")).toBeVisible();
  await page.getByRole("button", { name: "Ahora no" }).click();
  await expect(page.getByText("Instalá Aura en este dispositivo")).toBeHidden();
  await page.reload();
  await expect(page.getByRole("link", { name: "Inicio" }).first()).toBeVisible();
  await offer();
  await expect(page.getByText("Instalá Aura en este dispositivo")).toBeHidden();
});
