import { expect as baseExpect, type Page, test } from "@playwright/test";

import { fakeSpeech, listeningLang, noSpeech, say } from "./voice-helpers";

/**
 * Comandos de voz (docs/VOICE.md) con un reconocimiento de voz de mentira: el test "dice"
 * las frases y mira qué hace la app.
 */

// Con `next dev` la primera visita a cada ruta compila: los pasos esperan con paciencia.
const expect = baseExpect.configure({ timeout: 20_000 });
test.setTimeout(120_000);

// El shell queda montado (oculto) debajo del player, con su botón: cuenta el que se ve.
const toggle = (page: Page) => page.locator("[data-voice-toggle]:visible");
const hud = (page: Page) => page.locator("[data-voice-hud]");

async function listen(page: Page, path = "/home"): Promise<void> {
  await fakeSpeech(page);
  await page.goto(path);
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  await expect(hud(page).getByRole("status")).toContainText("Te escucho");
}

test("el botón prende la voz y el HUD muestra lo que se va oyendo", async ({ page }) => {
  await listen(page);
  expect(await listeningLang(page)).toBe("es-AR");
  await expect(toggle(page)).toHaveText("Apagar voz");

  await say(page, "ir a bus", false);
  await expect(hud(page)).toContainText("«ir a bus»");
  await expect(page).toHaveURL(/\/home$/);

  // El HUD informa, no toma el foco.
  expect(await page.evaluate(() => document.activeElement?.closest("[data-voice-hud]"))).toBeNull();
});

test("«ir a buscar» navega, «buscá …» busca y «volver» regresa", async ({ page }) => {
  await listen(page);

  await say(page, "ir a buscar");
  await expect(hud(page).getByRole("status")).toContainText("Ir a Buscar");
  await expect(hud(page)).toContainText("«ir a buscar»");
  await expect(page).toHaveURL(/\/search$/);

  await say(page, "Buscá distrito.");
  await expect(hud(page).getByRole("status")).toContainText("Buscar «distrito»");
  await expect(page).toHaveURL(/\/search\?q=distrito$/);
  await expect(page.getByRole("link", { name: /^Distrito Neón/ }).first()).toBeVisible();

  await say(page, "volver");
  await expect(hud(page).getByRole("status")).toContainText("Volver");
  await expect(page).toHaveURL(/\/search$/);

  await say(page, "Andá a en vivo");
  await expect(page).toHaveURL(/\/live$/);
  await say(page, "atrás");
  await expect(page).toHaveURL(/\/search$/);
});

test("«abrí …» va derecho a la ficha y «poné …» al player", async ({ page }) => {
  await page.route(/\.(mpd|m3u8)(\?|$)/, (route) => route.abort());
  await listen(page);

  await say(page, "abrí Distrito Neón");
  await expect(page).toHaveURL(/\/title\/distrito-neon$/);

  await say(page, "poné distrito neón");
  await expect(page).toHaveURL(/\/watch\/distrito-neon/);
  // En el player la voz sigue prendida (quedó prendida) y obedece.
  await expect(hud(page).getByRole("status")).toBeVisible();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  await say(page, "pantalla grande");
  await expect(hud(page).getByRole("status")).toContainText("No entendí «pantalla grande»");
  await say(page, "volver");
  await expect(page).not.toHaveURL(/\/watch\//);
});

test("lo que no es una orden se avisa con calma y no hace nada", async ({ page }) => {
  await listen(page);
  await say(page, "qué lindo día");
  await expect(hud(page).getByRole("status")).toContainText("No entendí «qué lindo día»");
  await expect(hud(page)).toContainText("ayuda");
  await expect(page).toHaveURL(/\/home$/);
});

test("«ayuda» abre la lista de comandos y «cerrar» la cierra", async ({ page }) => {
  await listen(page);
  await say(page, "ayuda");
  const help = page.getByRole("dialog", { name: "Qué podés decir" });
  await expect(help).toBeVisible();
  await expect(help).toContainText("En el player");
  // Cuándo pedir la palabra «Aura»: queda guardado.
  const wake = help.getByRole("radiogroup", { name: "Decir «Aura» antes de la orden" });
  await expect(wake.getByRole("radio", { name: "Con un video" })).toBeChecked();
  await wake.getByRole("radio", { name: "Siempre" }).click();
  const saved = await page.evaluate(() => window.localStorage.getItem("flow-aura:voice:prefs"));
  expect(JSON.parse(saved ?? "{}")).toEqual({ enabled: true, wakeWord: "always" });

  // Con «Siempre», sin la palabra no hace caso (y lo dice); con la palabra, sí.
  await say(page, "cerrar");
  await expect(help).toBeVisible();
  await say(page, "Aura, cerrar");
  await expect(help).toBeHidden();
  await expect(page).toHaveURL(/\/home$/);
  await say(page, "en vivo");
  await expect(hud(page).getByRole("status")).toContainText("Decí «Aura» antes de la orden");
  await say(page, "aura");
  await expect(hud(page).getByRole("status")).toContainText("Te escucho, decí la orden");
  await say(page, "en vivo");
  await expect(page).toHaveURL(/\/live$/);
});

test("«dejá de escuchar» y la tecla V apagan y prenden; queda guardado", async ({ page }) => {
  await listen(page);
  await say(page, "Aura, dejá de escuchar");
  await expect(hud(page)).toHaveCount(0);
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");

  await page.keyboard.press("v");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  await expect(hud(page)).toBeVisible();

  // Prendida la última vez: sigue prendida al volver a entrar.
  await page.reload();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  await say(page, "mi lista");
  await expect(page).toHaveURL(/\/my-list$/);

  await page.keyboard.press("v");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
});

test("en inglés escucha en inglés y entiende los comandos en inglés", async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/en/home");
  await toggle(page).click();
  await expect(hud(page).getByRole("status")).toContainText("Listening");
  expect(await listeningLang(page)).toBe("en-US");

  await say(page, "Go to live.");
  await expect(hud(page).getByRole("status")).toContainText("Go to Live");
  await expect(page).toHaveURL(/\/en\/live$/);
  await say(page, "search for distrito");
  await expect(page).toHaveURL(/\/en\/search\?q=distrito$/);
  await say(page, "go back");
  await expect(page).toHaveURL(/\/en\/live$/);
});

test("sin reconocimiento de voz en el navegador no hay botón", async ({ page }) => {
  await noSpeech(page);
  await page.goto("/home");
  await expect(page.getByRole("button", { name: "Gestos" })).toBeVisible();
  await expect(toggle(page)).toHaveCount(0);
});
