import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * Ruleta del Saber, corto: la tele abre la sala, dos celulares entran, quien tiene el turno
 * gira, contesta y se revela. La respuesta correcta no aparece en ninguna pantalla antes de
 * revelar, el otro celular mira sin poder tocar y la tele se recarga sin perder la partida.
 * Necesita el servicio realtime (lo levanta `playwright.config.ts`).
 */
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

test("Ruleta del Saber: girar, contestar, revelar y recargar la tele", async ({
  browser,
  baseURL,
}) => {
  const tv = await open(browser, baseURL!, { width: 1440, height: 900 });
  await tv.goto("/games/ruleta");
  const code = (await tv.getByTestId("sala-code").first().innerText()).trim();

  const phones: Page[] = [];
  for (const name of ["Ana", "Beto"]) {
    const phone = await open(browser, baseURL!, { width: 390, height: 844 });
    await join(phone, code, name);
    await expect(tv.locator("li", { hasText: name }).first()).toBeVisible();
    phones.push(phone);
  }

  await tv.getByRole("button", { name: "Empezar" }).click();
  await expect(tv.getByTestId("ruleta-turn")).toBeVisible();
  await expect(tv.getByTestId("ruleta-rotor")).toBeVisible();

  // Dos turnos: en cada uno, quien tiene el botón gira y contesta la opción A.
  for (let turn = 0; turn < 2; turn++) {
    const spin = (phone: Page) => phone.getByRole("button", { name: "Girar la ruleta" });
    await expect
      .poll(
        async () => (await spin(phones[0]!).isVisible()) || (await spin(phones[1]!).isVisible()),
        { timeout: 30_000 },
      )
      .toBe(true);
    const index = (await spin(phones[0]!).isVisible()) ? 0 : 1;
    const player = phones[index]!;
    const viewer = phones[1 - index]!;
    await expect(spin(viewer)).toHaveCount(0);
    await spin(player).click();

    // Frena en una categoría (pregunta) o en el Comodín (elige categoría y después pregunta).
    const question = player.getByTestId("ruleta-phone-question");
    const pick = player.getByTestId("ruleta-phone-pick");
    await expect(question.or(pick).first()).toBeVisible({ timeout: 20_000 });
    if (await pick.isVisible()) await pick.getByRole("button").first().click();
    await expect(question).toBeVisible({ timeout: 20_000 });

    await expect(tv.getByTestId("ruleta-question")).not.toBeEmpty();
    await expect(tv.getByTestId("ruleta-options").locator("li")).toHaveCount(4);
    // Nadie sabe la correcta todavía; el espectador ve la pregunta con los botones apagados.
    await expect(tv.locator("[data-correct]")).toHaveCount(0);
    await expect(player.locator("[data-correct]")).toHaveCount(0);
    await expect(viewer.locator("[data-correct]")).toHaveCount(0);
    await expect(viewer.getByTestId("ruleta-phone-question")).toBeVisible();
    await expect(
      viewer.getByTestId("ruleta-phone-question").locator("button:disabled"),
    ).toHaveCount(4);

    await question.locator("button").first().click();
    await expect(tv.getByTestId("ruleta-verdict")).toBeVisible({ timeout: 10_000 });
    await expect(tv.locator("[data-correct]")).toHaveCount(1);
    await expect(player.getByTestId("ruleta-phone-verdict")).toBeVisible();
    await expect(viewer.locator("[data-correct]")).toHaveCount(1);
  }

  // La tele se recarga: recupera la sala y la partida (no vuelve a la sala de espera).
  await tv.reload();
  await expect(tv.getByTestId("ruleta-rotor")).toBeVisible({ timeout: 30_000 });
  await expect(tv.getByTestId("ruleta-turn")).toBeVisible({ timeout: 30_000 });
  await expect(tv.getByText(code).first()).toBeVisible();
  await expect(tv.getByRole("button", { name: "Empezar" })).toHaveCount(0);
});
