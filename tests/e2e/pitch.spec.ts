import { expect as baseExpect, type Page, test } from "./fixtures";

/**
 * El pitch de producto: un botón flotante del shell lo abre a pantalla completa y se pasa con
 * los botones, las flechas o el control remoto. Corre en celular, compu y TV.
 */

// Con `next dev` la primera apertura baja (y compila) el pitch: los pasos esperan con paciencia.
const expect = baseExpect.configure({ timeout: 20_000 });
test.setTimeout(120_000);

// El shell puede quedar montado (oculto) debajo de otra pantalla: cuenta el botón que se ve.
const launcher = (page: Page) => page.locator("[data-pitch-launcher]:visible");
const deck = (page: Page) => page.locator("[data-pitch-deck]");
const counter = (page: Page) => page.locator("[data-pitch-counter]");

/**
 * En TV: a la derecha desde el contenido hasta el grupo flotante. Pitch está en la fila de abajo
 * (a la izquierda de Gestos); si el foco llega antes a Voz, que está arriba a la derecha, va a la izquierda.
 */
async function focusLauncherWithRemote(page: Page) {
  const voice = page.locator("[data-voice-toggle]");
  await expect(page.locator("main [data-focused='true']")).toHaveCount(1);
  for (let i = 0; i < 40; i++) {
    if ((await launcher(page).getAttribute("data-focused")) === "true") return;
    if ((await voice.getAttribute("data-focused")) === "true") break;
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(80);
  }
  if ((await voice.getAttribute("data-focused")) === "true") await page.keyboard.press("ArrowLeft");
  await expect(launcher(page)).toHaveAttribute("data-focused", "true");
}

test("abre el pitch, avanza, retrocede y al cerrarlo vuelve al botón", async ({
  page,
}, testInfo) => {
  const tv = testInfo.project.name === "tv";
  await page.goto("/home");
  await expect(launcher(page)).toHaveAttribute("aria-expanded", "false");

  if (tv) {
    await focusLauncherWithRemote(page);
    await page.keyboard.press("Enter");
  } else {
    await launcher(page).click();
  }

  const dialog = page.getByRole("dialog", { name: "Pitch de Flow Aura" });
  await expect(dialog).toBeVisible();
  await expect(counter(page)).toContainText("01 / 21");
  await expect(launcher(page)).toHaveAttribute("aria-expanded", "true");
  await expect(deck(page).getByRole("button", { name: "Siguiente" })).toBeFocused();

  if (tv) {
    // Las flechas del control pasan las diapositivas (la navegación espacial queda en pausa).
    await page.keyboard.press("ArrowRight");
    await expect(counter(page)).toContainText("02 / 21");
    await page.keyboard.press("ArrowRight");
    await expect(counter(page)).toContainText("03 / 21");
    await page.keyboard.press("ArrowLeft");
    await expect(counter(page)).toContainText("02 / 21");
  } else {
    await deck(page).getByRole("button", { name: "Siguiente" }).click();
    await expect(counter(page)).toContainText("02 / 21");
    await deck(page).getByRole("button", { name: "Siguiente" }).click();
    await expect(counter(page)).toContainText("03 / 21");
    await deck(page).getByRole("button", { name: "Anterior" }).click();
    await expect(counter(page)).toContainText("02 / 21");
    // Y también con el teclado.
    await page.keyboard.press("ArrowLeft");
    await expect(counter(page)).toContainText("01 / 21");
    await page.keyboard.press("ArrowLeft");
    await expect(counter(page)).toContainText("01 / 21");
  }
  await expect(page.getByRole("progressbar", { name: "Avance del pitch" })).toBeVisible();

  // Atrás del control (o Esc) cierra y el foco vuelve al botón.
  await page.keyboard.press(tv ? "Backspace" : "Escape");
  await expect(dialog).toHaveCount(0);
  await expect(launcher(page)).toHaveAttribute("aria-expanded", "false");
  if (tv) await expect(launcher(page)).toHaveAttribute("data-focused", "true");
  else await expect(launcher(page)).toBeFocused();
  // Cerrar el pitch no navega.
  await expect(page).toHaveURL(/\/home$/);
});

test("el botón no aparece en los juegos", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "alcanza con verlo en una plataforma");
  await page.goto("/games/memoria");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(launcher(page)).toHaveCount(0);
});
