import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, type Page, test } from "./fixtures";

/**
 * Player (fase 7) en los tres dispositivos. Los streams de demo se cortan a propósito: el
 * test no depende de la red ni de los códecs del Chromium de CI, y cubre el estado de error
 * (que deja los controles a mano).
 */

test.beforeEach(async ({ page }) => {
  await page.route(/\.(mpd|m3u8)(\?|$)/, (route) => route.abort());
});

const player = (page: Page) => page.locator("[data-player]");

const MEDIA = path.join(__dirname, "media");

/**
 * Reemplaza los streams de demo por uno propio y chico (`media/aura-demo.mpd`: 24 s de VP9 y
 * Opus, que el Chromium de CI reproduce, con audio en inglés marcado `main` y en español
 * marcado `dub`, sin subtítulos). Así se prueba la reproducción de verdad sin salir a la red.
 */
async function serveDemoStream(page: Page) {
  await page.route(/\.mpd(\?|$)/, (route) =>
    route.fulfill({ path: path.join(MEDIA, "aura-demo.mpd"), contentType: "application/dash+xml" }),
  );
  await page.route(/aura-demo-\d\.webm$/, (route) => {
    const request = route.request();
    const file = readFileSync(path.join(MEDIA, path.basename(new URL(request.url()).pathname)));
    const range = /bytes=(\d+)-(\d*)/.exec(request.headers().range ?? "");
    if (!range) return route.fulfill({ body: file, contentType: "video/webm" });
    const start = Number(range[1]);
    const end = range[2] ? Number(range[2]) : file.length - 1;
    return route.fulfill({
      status: 206,
      body: file.subarray(start, end + 1),
      contentType: "video/webm",
      headers: { "content-range": `bytes ${start}-${end}/${file.length}` },
    });
  });
}

/** Abre una película (su stream es DASH), espera a que reproduzca y la deja en pausa a los 3 s. */
async function openMovie(page: Page) {
  await page.goto("/watch/ecos-de-neon");
  await page.waitForFunction(
    () => (document.querySelector("video")?.readyState ?? 0) >= HTMLMediaElement.HAVE_CURRENT_DATA,
    null,
    { timeout: 30_000 },
  );
  await page.evaluate(() => {
    const video = document.querySelector("video")!;
    video.pause();
    video.currentTime = 3;
  });
  await expect(player(page)).toHaveAttribute("data-controls", "visible");
}

const focusedLabel = (page: Page) =>
  page.evaluate(() => {
    const element = document.querySelector("[data-focused=true]");
    return element ? (element.getAttribute("aria-label") ?? element.textContent ?? "") : "";
  });

/** TV: mueve el foco con las flechas (probando cada dirección) hasta el control pedido. */
async function focusOn(page: Page, name: string | RegExp, keys: readonly string[]) {
  const matches = (label: string) => (typeof name === "string" ? label === name : name.test(label));
  for (const key of keys) {
    for (let step = 0; step < 8; step += 1) {
      if (matches(await focusedLabel(page))) return;
      await page.keyboard.press(key);
    }
  }
  expect(await focusedLabel(page)).toMatch(name);
}

/** Activa un control: con el control remoto en TV, tocando o haciendo clic en el resto. */
async function activate(page: Page, tv: boolean, name: string | RegExp, keys: readonly string[]) {
  if (tv) {
    await focusOn(page, name, keys);
    await page.keyboard.press("Enter");
    return;
  }
  await player(page).getByRole("button", { name, exact: true }).click();
}

const ROW = ["ArrowRight", "ArrowLeft"];
const COLUMN = ["ArrowDown", "ArrowUp"];

test("desde la ficha, Reproducir abre el player y Volver regresa", async ({ page }) => {
  await page.goto("/title/distrito-neon");
  const play = page.getByRole("link", { name: /^(Reproducir|Reanudar) Distrito Neón/ });
  await expect(play).toBeVisible();
  await play.click();

  await expect(page).toHaveURL(/\/watch\/distrito-neon/);
  await expect(
    player(page).getByRole("heading", { level: 1, name: "Distrito Neón" }),
  ).toBeVisible();
  // Shaka reintenta el manifiesto antes de rendirse.
  await expect(player(page).getByRole("alert")).toContainText("No se pudo reproducir", {
    timeout: 30_000,
  });
  await expect(player(page).getByRole("button", { name: "Reintentar" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/title\/distrito-neon$/);
});

test("un episodio abre el player en ese episodio", async ({ page }) => {
  await page.goto("/watch/distrito-neon?t=1&e=2");
  await expect(player(page).getByText(/^T1 · E2 · /)).toBeVisible();
});

test("la guía en vivo abre un canal, cambia con el número y Atrás la cierra", async ({ page }) => {
  await page.goto("/live");
  await expect(page.getByRole("heading", { level: 1, name: "En vivo" })).toBeVisible();
  const guide = page.getByRole("list", { name: "Guía de canales" });
  await expect(guide.getByRole("button", { name: /^Ver canal 01 Aura Uno/ })).toBeVisible();

  await guide.getByRole("button", { name: /^Ver canal 01 Aura Uno/ }).click();
  await expect(page).toHaveURL(/\?canal=aura-uno$/);
  await expect(player(page).getByRole("heading", { level: 1, name: "Aura Uno" })).toBeVisible();
  await expect(player(page).getByText("En vivo", { exact: true })).toBeVisible();

  await page.keyboard.press("3");
  await expect(player(page).getByRole("status").filter({ hasText: "Canal 3" })).toBeVisible();
  await expect(page).toHaveURL(/\?canal=cine-brillo$/);
  await expect(player(page).getByRole("heading", { level: 1, name: "Cine Brillo" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(player(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/live$/);
});

test("los filtros de la guía muestran una categoría", async ({ page }) => {
  await page.goto("/live");
  const guide = page.getByRole("list", { name: "Guía de canales" });
  await expect(guide.getByRole("listitem")).toHaveCount(20);
  await page.getByRole("button", { name: "Deportes", exact: true }).click();
  await expect(guide.getByRole("listitem")).toHaveCount(2);
});

test("la velocidad se elige desde su botón, avisa el cambio y queda guardada", async ({
  page,
}, testInfo) => {
  const tv = testInfo.project.name === "tv";
  await serveDemoStream(page);
  await openMovie(page);

  await activate(page, tv, "Velocidad: 1x", ROW);
  const panel = player(page).getByRole("dialog", { name: "Velocidad" });
  await expect(panel.getByRole("button")).toHaveCount(7);
  await expect(panel.getByRole("button", { name: "1x · Normal" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await activate(page, tv, "1,5x", COLUMN);

  await expect(player(page).getByRole("status").filter({ hasText: "1,5x" })).toBeVisible();
  await expect(player(page).getByRole("button", { name: "Velocidad: 1,5x" })).toBeVisible();
  const rate = () =>
    page.evaluate(() => {
      const video = document.querySelector("video")!;
      return { rate: video.playbackRate, pitch: video.preservesPitch };
    });
  expect(await rate()).toEqual({ rate: 1.5, pitch: true });

  if (testInfo.project.name === "desktop") {
    await page.keyboard.press("Escape");
    await page.keyboard.press("Shift+>");
    await expect(player(page).getByRole("button", { name: "Velocidad: 1,75x" })).toBeVisible();
    await page.keyboard.press("Shift+<");
    await expect(player(page).getByRole("button", { name: "Velocidad: 1,5x" })).toBeVisible();
  }

  // Otro título (o volver a entrar) arranca con la misma velocidad.
  await openMovie(page);
  await expect(player(page).getByRole("button", { name: "Velocidad: 1,5x" })).toBeVisible();
  await expect.poll(rate).toEqual({ rate: 1.5, pitch: true });
});

test("Audio y subtítulos: doblaje, subtítulos de demo y su apariencia", async ({
  page,
}, testInfo) => {
  const tv = testInfo.project.name === "tv";
  await serveDemoStream(page);
  await openMovie(page);

  await activate(page, tv, "Audio y subtítulos", ROW);
  const panel = player(page).getByRole("dialog", { name: "Audio y subtítulos" });
  const dubbing = panel.getByRole("region", { name: "Doblaje", exact: true });
  const subtitles = panel.getByRole("region", { name: "Subtítulos", exact: true });
  await expect(dubbing.getByRole("button")).toHaveText(["Inglés (original)", "Español"]);
  // El stream no trae subtítulos: se cargan los de demostración.
  await expect(subtitles.getByRole("button")).toHaveText([
    "Desactivados",
    "Español · demo",
    "Inglés · demo",
  ]);
  await expect(subtitles.getByRole("button", { name: "Desactivados" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // El foco entra en el audio activo (el español): el original está arriba.
  await activate(page, tv, "Inglés (original)", ["ArrowUp"]);
  await expect(dubbing.getByRole("button", { name: "Inglés (original)" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  if (tv) await page.keyboard.press("ArrowRight");
  await activate(page, tv, "Español · demo", COLUMN);
  await expect(subtitles.getByRole("button", { name: "Español · demo" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(player(page).locator(".shaka-text-container")).toContainText(
    "subtítulos de demostración",
  );

  if (tv) await focusOn(page, /^(Tamaño|Fondo): /, ["ArrowDown"]);
  await activate(page, tv, "Tamaño: Grande", ROW);
  await activate(page, tv, "Fondo: Sólido", ROW);
  await expect(player(page)).toHaveAttribute("data-subtitle-size", "l");
  await expect(player(page)).toHaveAttribute("data-subtitle-background", "solid");
  const stored = await page.evaluate(() => ({
    subtitles: JSON.parse(window.localStorage.getItem("flow-aura:subtitles") ?? "null"),
    playback: JSON.parse(window.localStorage.getItem("flow-aura:playback") ?? "null"),
  }));
  expect(stored.subtitles).toEqual({ size: "l", background: "solid" });
  expect(stored.playback).toMatchObject({ audio: "en", text: "es" });

  // Al volver a entrar arranca con el mismo audio, los mismos subtítulos y la misma letra.
  await openMovie(page);
  await expect(player(page)).toHaveAttribute("data-subtitle-size", "l");
  await expect(player(page).locator(".shaka-text-container")).toContainText(
    "subtítulos de demostración",
  );
  await activate(page, tv, "Audio y subtítulos", ROW);
  await expect(dubbing.getByRole("button", { name: "Inglés (original)" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(subtitles.getByRole("button", { name: "Español · demo" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("en vivo no hay control de velocidad, y sí audio y subtítulos", async ({ page }) => {
  await page.goto("/live?canal=aura-uno");
  await expect(player(page).getByRole("heading", { level: 1, name: "Aura Uno" })).toBeVisible();
  await expect(player(page).getByRole("button", { name: "Audio y subtítulos" })).toBeVisible();
  await expect(player(page).getByRole("button", { name: /^Velocidad/ })).toHaveCount(0);
});
