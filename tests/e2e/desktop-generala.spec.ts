import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * Generala con celulares de control: una pestaña hace de tele y otras dos de celulares (cada
 * una en su contexto). Con `?seed=` los dados son siempre los mismos. Necesita el servicio
 * realtime (lo levanta `playwright.config.ts`, como en Aura Flow).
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

const controller = (phone: Page) => phone.getByTestId("generala-controller");

/** Anota la categoría libre que más puntos da; devuelve cuál y cuánto. */
async function scoreBest(phone: Page) {
  const options = await phone.locator('[data-testid^="generala-score-"]').evaluateAll((nodes) =>
    nodes.map((node) => ({
      id: node.getAttribute("data-testid") ?? "",
      points: Number(node.getAttribute("data-points")),
    })),
  );
  const best = options.reduce((a, b) => (b.points > a.points ? b : a));
  await phone.getByTestId(best.id).click();
  return { category: best.id.replace("generala-score-", ""), points: best.points };
}

test("Generala: tirar, guardar dados, anotar y recargar sin perder la partida", async ({
  browser,
  baseURL,
}) => {
  const tv = await open(browser, baseURL!, { width: 1440, height: 900 });
  await tv.goto("/games/generala?seed=9");
  const code = (await tv.getByTestId("sala-code").innerText()).trim();
  // La generala servida que corta la partida viene apagada.
  await expect(tv.getByTestId("generala-servida")).toHaveAttribute("aria-checked", "false");

  const ana = await joinPhone(browser, baseURL!, code, "Ana");
  const beto = await joinPhone(browser, baseURL!, code, "Beto");
  await tv.getByRole("button", { name: "Empezar" }).click();
  const table = tv.getByTestId("generala-table");
  await expect(table).toBeVisible();
  await expect(tv.getByTestId("generala-turn")).toHaveText("Juega Ana");

  // Turno de Ana: Beto mira, sin botón de tirar ni dados para tocar.
  await expect(controller(ana)).toHaveAttribute("data-state", "roll");
  await expect(controller(beto)).toHaveAttribute("data-state", "idle");
  await expect(beto.getByTestId("generala-roll")).toHaveCount(0);
  await expect(beto.getByTestId("generala-hold-0")).toBeDisabled();

  // Primer tiro, guarda dos dados (se ven guardados en la tele) y vuelve a tirar.
  await ana.getByTestId("generala-roll").click();
  await expect(controller(ana)).toHaveAttribute("data-state", "play");
  await expect(table).toHaveAttribute("data-rolls", "1");
  await ana.getByTestId("generala-hold-0").click();
  await ana.getByTestId("generala-hold-1").click();
  await expect(tv.getByTestId("generala-die-0")).toHaveAttribute("data-held", "true");
  await expect(tv.getByTestId("generala-die-1")).toHaveAttribute("data-held", "true");
  await expect(ana.getByTestId("generala-hold-1")).toHaveAttribute("aria-pressed", "true");
  const kept = await ana.getByTestId("generala-hold-0").getAttribute("aria-label");
  await ana.getByTestId("generala-roll").click();
  await expect(controller(ana)).toHaveAttribute("data-rolls", "2");
  await expect(controller(ana)).toHaveAttribute("data-state", "play");
  await expect(ana.getByTestId("generala-hold-0")).toHaveAttribute("aria-label", kept!);

  // Anota: aparece en la planilla de la tele, suma al total y pasa el turno.
  const first = await scoreBest(ana);
  await expect(tv.getByTestId(`generala-cell-${await idOf(tv, 0)}-${first.category}`)).toHaveText(
    first.points > 0 ? String(first.points) : "—",
  );
  await expect(tv.getByTestId("generala-turn")).toHaveText("Juega Beto");
  await expect(controller(beto)).toHaveAttribute("data-state", "roll");
  await expect(controller(ana)).toHaveAttribute("data-state", "idle");

  // Beto tira y, en la mitad del turno, recarga el celular y después la tele: todo sigue.
  await beto.getByTestId("generala-roll").click();
  await expect(controller(beto)).toHaveAttribute("data-state", "play");
  await beto.reload();
  await expect(controller(beto)).toHaveAttribute("data-state", "play", { timeout: 20_000 });
  await tv.reload();
  await expect(table).toHaveAttribute("data-rolls", "1", { timeout: 20_000 });
  await expect(controller(beto)).toHaveAttribute("data-state", "play");
  const second = await scoreBest(beto);
  await expect(tv.getByTestId("generala-turn")).toHaveText("Juega Ana");
  await expect(tv.locator('[data-testid^="generala-total-"]')).toHaveText([
    String(first.points),
    String(second.points),
  ]);

  // Terminar desde la tele: podio con los botones, y los celulares ven el final.
  await tv.getByRole("button", { name: "Terminar partida" }).click();
  await tv.getByRole("button", { name: "Sí, terminar" }).click();
  await expect(tv.getByTestId("mesa-podium")).toBeVisible();
  await expect(tv.getByRole("button", { name: "Jugar de nuevo" })).toBeVisible();
  await expect(tv.getByRole("button", { name: "Salir a Aura" })).toBeVisible();
  await expect(controller(ana)).toHaveAttribute("data-state", "over");
});

/** Id del jugador de una columna de la planilla (sale del `data-testid` de su total). */
async function idOf(tv: Page, column: number): Promise<string> {
  const id = await tv
    .locator('[data-testid^="generala-total-"]')
    .nth(column)
    .getAttribute("data-testid");
  return (id ?? "").replace("generala-total-", "");
}
