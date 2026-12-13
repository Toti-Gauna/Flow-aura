import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * Sabelotodo de punta a punta: la tele abre la sala, tres celulares contestan unas preguntas,
 * se ve el revelado con el tablero de posiciones y un celular se recarga sin perder su
 * respuesta. La respuesta correcta no aparece en la tele antes de revelar.
 * Necesita el servicio realtime (lo levanta `playwright.config.ts`, igual que para Aura Flow).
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

test("Sabelotodo: tres celulares contestan, se revela y hay posiciones", async ({
  browser,
  baseURL,
}) => {
  const tv = await open(browser, baseURL!, { width: 1440, height: 900 });
  await tv.goto("/games/sabelotodo");
  const code = (await tv.getByTestId("sala-code").first().innerText()).trim();

  const phones: Page[] = [];
  for (const name of ["Ana", "Beto", "Caro"]) {
    const phone = await open(browser, baseURL!, { width: 390, height: 844 });
    await join(phone, code, name);
    await expect(tv.locator("li", { hasText: name }).first()).toBeVisible();
    phones.push(phone);
  }
  const [ana, beto, caro] = phones as [Page, Page, Page];

  await tv.getByRole("button", { name: "Empezar" }).click();
  await expect(tv.getByTestId("sabe-progress")).toHaveText("Pregunta 1 de 10");
  await expect(tv.getByTestId("sabe-question")).not.toBeEmpty();

  for (let question = 0; question < 3; question++) {
    await expect(tv.getByTestId("sabe-progress")).toHaveText(`Pregunta ${question + 1} de 10`);
    // Con las opciones abiertas, nada en la tele dice cuál es la correcta.
    await expect(ana.getByTestId("sabe-buttons")).toBeVisible({ timeout: 15_000 });
    await expect(tv.locator("[data-correct]")).toHaveCount(0);
    await expect(tv.getByTestId("sabe-options").locator("li")).toHaveCount(4);

    await ana.getByRole("button", { name: "Opción A" }).click();
    await expect(ana.getByText("¡Respuesta enviada!")).toBeVisible();
    // Solo cuenta la primera: ya no hay botones.
    await expect(ana.getByTestId("sabe-buttons")).toHaveCount(0);
    await expect(tv.getByTestId("sabe-status")).toHaveText("1 de 3 ya contestaron");

    if (question === 1) {
      await ana.reload();
      await expect(ana.getByText("¡Respuesta enviada!")).toBeVisible();
      await expect(ana.getByTestId("sabe-buttons")).toHaveCount(0);
    }

    await beto.getByRole("button", { name: "Opción B" }).click();
    await caro.getByRole("button", { name: "Opción C" }).click();

    // Contestaron todos: se revela sin esperar al reloj.
    await expect(tv.locator("[data-correct]")).toHaveCount(1);
    await expect(tv.getByTestId("sabe-board").locator("li")).toHaveCount(3);
    for (const phone of phones) await expect(phone.getByTestId("sabe-result")).toBeVisible();
    const right = await Promise.all(
      phones.map((phone) => phone.getByTestId("sabe-result").getAttribute("data-correct")),
    );
    // A, B y C son distintas: acierta uno como mucho.
    expect(right.filter((value) => value === "true").length).toBeLessThanOrEqual(1);
    await tv.getByRole("button", { name: "Siguiente" }).click();
  }

  // La tele se recarga y sigue en la misma pregunta, con los puntajes.
  await expect(tv.getByTestId("sabe-progress")).toHaveText("Pregunta 4 de 10");
  const rows = tv.getByTestId("sabe-board").locator("li");
  const board = await rows.allInnerTexts();
  await tv.reload();
  await expect(tv.getByTestId("sabe-progress")).toHaveText("Pregunta 4 de 10", { timeout: 30_000 });
  await expect(rows).toHaveCount(3);
  expect(await rows.allInnerTexts()).toEqual(board);
});
