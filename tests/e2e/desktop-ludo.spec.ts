import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * Ludo con celulares de control: una pestaña hace de tele y otras dos de celulares (cada una
 * en su contexto, como dispositivos distintos). Con `?seed=` los dados son siempre los mismos:
 * con la 207 y eligiendo siempre la primera ficha, Beto captura una ficha de Ana enseguida.
 * Necesita el servicio realtime (lo levanta `playwright.config.ts`, como en Aura Flow).
 */
test.describe.configure({ timeout: 120_000 });

async function open(
  browser: Browser,
  baseURL: string,
  viewport: { width: number; height: number },
) {
  const context = await browser.newContext({ baseURL, viewport, locale: "es-AR" });
  await context.addInitScript(() => sessionStorage.setItem("flow-aura:intro", "1"));
  return context.newPage();
}

async function joinPhone(browser: Browser, baseURL: string, code: string, name: string) {
  const phone = await open(browser, baseURL, { width: 390, height: 844 });
  await phone.goto(`/c?sala=${code}`);
  // El formulario recién responde cuando la página hidrató (antes, "Entrar" recarga la página
  // y pierde el código del link): se reintenta, con el código escrito, hasta entrar.
  await expect(async () => {
    await phone.getByPlaceholder("ABCD").fill(code);
    await phone.getByPlaceholder("Tu nombre").fill(name);
    await phone.getByRole("button", { name: "Entrar" }).click();
    await expect(phone.getByText("Mirá la pantalla grande")).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  return phone;
}

const controller = (phone: Page) => phone.getByTestId("ludo-controller");

/** Juega la próxima acción disponible (tirar o elegir la primera ficha) en el celular que toque. */
async function act(tv: Page, phones: Page[]) {
  await expect(async () => {
    for (const phone of phones) {
      const state = await controller(phone).getAttribute("data-state", { timeout: 500 });
      if (state === "roll") return phone.getByTestId("ludo-roll").click({ timeout: 1000 });
      if (state === "choose") {
        return phone.locator('[data-testid^="ludo-move-"]').first().click({ timeout: 1000 });
      }
    }
    throw new Error("nadie puede jugar todavía");
  }).toPass({ timeout: 30_000, intervals: [150] });
  await tv.waitForTimeout(300);
}

test("Ludo: dos celulares tiran, eligen ficha y capturan; recargar no rompe la partida", async ({
  browser,
  baseURL,
}) => {
  const tv = await open(browser, baseURL!, { width: 1440, height: 900 });
  await tv.goto("/games/ludo?seed=207");
  const code = (await tv.getByTestId("sala-code").innerText()).trim();
  expect(code).toMatch(/^[A-Z]{4}$/);
  await expect(tv.getByRole("button", { name: "Empezar" })).toBeDisabled();

  const ana = await joinPhone(browser, baseURL!, code, "Ana");
  const beto = await joinPhone(browser, baseURL!, code, "Beto");
  const phones = [ana, beto];
  await tv.getByRole("button", { name: "Empezar" }).click();
  const table = tv.getByTestId("ludo-table");
  await expect(table).toBeVisible();
  await expect(tv.locator("[data-token]")).toHaveCount(8);
  await expect(tv.getByTestId("ludo-turn")).toHaveText("Juega Ana");

  // Arranca Ana: su celular tiene el dado y el de Beto espera.
  await expect(controller(ana)).toHaveAttribute("data-state", "roll");
  await expect(controller(beto)).toHaveAttribute("data-state", "idle");
  await expect(beto.getByRole("heading", { name: "Juega Ana" })).toBeVisible();
  await expect(beto.getByTestId("ludo-roll")).toBeDisabled();

  // Se juega hasta la captura: la ficha de Ana vuelve a su casa.
  const news = tv.getByText("¡Beto capturó una ficha de Ana!");
  for (let turn = 0; turn < 30 && !(await news.isVisible()); turn++) await act(tv, phones);
  await expect(news).toBeVisible();
  await expect(tv.locator('[data-token][data-progress="-1"]')).toHaveCount(7);

  // Un celular recarga: vuelve solo a su lugar, con la partida como estaba.
  await beto.reload();
  await expect(controller(beto)).toBeVisible({ timeout: 20_000 });
  // La tele recarga: retoma el tablero (misma sala, mismas fichas).
  await tv.reload();
  await expect(table).toBeVisible({ timeout: 20_000 });
  await expect(tv.getByTestId("sala-code")).toHaveCount(0);
  await expect(tv.locator('[data-token][data-progress="-1"]')).toHaveCount(7);
  await act(tv, phones);

  // Terminar desde la tele: podio, y los celulares ven el final.
  await tv.getByRole("button", { name: "Terminar partida" }).click();
  await tv.getByRole("button", { name: "Sí, terminar" }).click();
  await expect(tv.getByTestId("mesa-podium")).toBeVisible();
  await expect(tv.getByRole("heading", { name: "¡Ganó Beto!" })).toBeVisible();
  await expect(tv.getByRole("button", { name: "Jugar de nuevo" })).toBeVisible();
  await expect(tv.getByRole("button", { name: "Salir a Aura" })).toBeVisible();
  await expect(controller(ana)).toHaveAttribute("data-state", "over");
});
