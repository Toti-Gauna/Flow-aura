import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * Gran Barrio de punta a punta: la tele (1440×900) abre la sala, dos celulares entran con el
 * código y juegan turnos reales (tirar, comprar o subastar, pagar, cartas); un celular y la
 * tele se recargan en medio de la partida y siguen donde estaban.
 * Necesita el servicio realtime (lo levanta `playwright.config.ts`, igual que para Aura Flow).
 */
test.describe.configure({ mode: "serial" });
test.setTimeout(180_000);

async function open(
  browser: Browser,
  baseURL: string,
  viewport: { width: number; height: number },
) {
  const context = await browser.newContext({ baseURL, viewport, locale: "es-AR" });
  await context.addInitScript(() => sessionStorage.setItem("flow-aura:intro", "1"));
  return context.newPage();
}

/** Entra a la sala desde un celular (espera a que el formulario esté hidratado). */
async function join(phone: Page, code: string, name: string) {
  await phone.goto(`/c?sala=${code}`);
  await phone.waitForFunction(() => {
    const input = document.querySelector("form input");
    return !!input && Object.keys(input).some((key) => key.startsWith("__reactProps"));
  });
  await phone.getByPlaceholder("Tu nombre").fill(name);
  await phone.getByRole("button", { name: "Entrar" }).click();
  await expect(phone.getByRole("button", { name: "Salir de la sala" })).toBeVisible();
}

const visible = (page: Page, name: RegExp) =>
  page
    .getByRole("button", { name })
    .first()
    .isVisible()
    .catch(() => false);
const tap = (page: Page, name: RegExp) =>
  page
    .getByRole("button", { name })
    .first()
    .click({ timeout: 2000 })
    .then(
      () => true,
      () => false,
    );

test("Gran Barrio: tele + dos celulares juegan varios turnos y sobreviven a una recarga", async ({
  browser,
  baseURL,
}) => {
  const tv = await open(browser, baseURL!, { width: 1440, height: 900 });
  await tv.goto("/games/gran-barrio");
  const code = (await tv.getByTestId("sala-code").first().innerText()).trim();
  expect(code).toMatch(/^[A-Z]{4}$/);

  const phones: Page[] = [];
  for (const name of ["Ana", "Beto"]) {
    const phone = await open(browser, baseURL!, { width: 390, height: 844 });
    await join(phone, code, name);
    await expect(tv.locator("li", { hasText: name }).first()).toBeVisible();
    phones.push(phone);
  }

  await tv.getByRole("button", { name: "Empezar" }).click();
  await expect(tv.getByTestId("barrio-board")).toBeVisible();
  await expect(tv.getByTestId("barrio-turn")).toContainText("Ana");
  await expect(tv.getByTestId("barrio-cash")).toHaveText(["$2.000", "$2.000"]);
  // Solo tira quien tiene el turno.
  await expect(phones[0]!.getByRole("button", { name: "Tirar los dados" })).toBeVisible();
  await expect(phones[1]!.getByRole("button", { name: "Tirar los dados" })).toHaveCount(0);

  let rolls = 0;
  let bought = 0;
  let auctioned = false;
  let reloaded = false;
  for (let step = 0; step < 400 && !(rolls >= 6 && bought >= 2 && auctioned && reloaded); step++) {
    let acted = false;
    for (const phone of phones) {
      if (await visible(phone, /^\+10$/)) {
        // La subasta puede cerrarse sola entre una mirada y la otra: nada de esperas largas.
        const text = await phone
          .getByTestId("phone-bid")
          .innerText({ timeout: 1500 })
          .catch(() => null);
        if (text !== null) {
          const bid = Number(text.replace(/\D/g, ""));
          acted = bid < 20 ? await tap(phone, /^\+10$/) : await tap(phone, /^Paso$/);
          auctioned = true;
        }
      } else if (await visible(phone, /Tirar/)) {
        if (await tap(phone, /Tirar/)) {
          rolls += 1;
          acted = true;
        }
      } else if (await visible(phone, /^Comprar/)) {
        // La primera compra posible después de dos locales va a subasta.
        if (bought >= 2 && !auctioned) acted = await tap(phone, /^Subastar$/);
        else if (await tap(phone, /^Comprar/)) {
          bought += 1;
          acted = true;
        }
      } else if (await visible(phone, /^Pagar/)) {
        await expect(tv.getByTestId("barrio-pay")).toBeVisible();
        acted = await tap(phone, /^Pagar/);
      } else if (await visible(phone, /^Dale$/)) {
        acted = await tap(phone, /^Dale$/);
      } else if (await visible(phone, /Seguir durmiendo/)) {
        acted = await tap(phone, /Seguir durmiendo/);
      } else if (await visible(phone, /^Terminar turno$/)) {
        if (bought >= 1 && !reloaded) {
          reloaded = true;
          // El celular se recarga y vuelve a su lugar, con su plata.
          const cash = await phones[1]!.getByTestId("phone-cash").innerText();
          await phones[1]!.reload();
          await expect(phones[1]!.getByTestId("phone-cash")).toHaveText(cash);
          // La tele se recarga y la partida sigue (estado en sessionStorage).
          const table = await tv.getByTestId("barrio-cash").allInnerTexts();
          await tv.reload();
          await expect(tv.getByTestId("barrio-board")).toBeVisible();
          await expect(tv.getByTestId("barrio-cash")).toHaveText(table);
        }
        acted = await tap(phone, /^Terminar turno$/);
      }
    }
    if (!acted) await tv.waitForTimeout(250);
  }
  expect(rolls).toBeGreaterThanOrEqual(6);
  expect(bought).toBeGreaterThanOrEqual(2);
  expect(auctioned).toBe(true);
  expect(reloaded).toBe(true);
  // Lo comprado se ve en el tablero (marcas de dueño) y en el celular de quien compró.
  expect(await tv.locator("[data-space][data-owner]").count()).toBeGreaterThanOrEqual(2);
  const lots = await Promise.all(phones.map((phone) => phone.locator("[data-lot]").count()));
  expect(lots[0]! + lots[1]!).toBeGreaterThanOrEqual(2);
});
