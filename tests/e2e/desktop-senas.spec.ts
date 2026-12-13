import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, type Page, test } from "./fixtures";
import { fakeSpeech, say } from "./voice-helpers";

/**
 * Señas: el personaje intérprete. Se comprueba lo que se puede ver desde afuera (qué palabra
 * se está señando y en qué orden); que las señas sean correctas en LSA no lo puede decir un
 * test: el vocabulario es un borrador pendiente de revisión.
 */

const caption = (page: Page) => page.locator("[data-sign-caption]").first();

test("escribir un texto lo pasa a señas palabra por palabra", async ({ page }) => {
  await page.goto("/senas");
  await expect(
    page.getByRole("heading", { level: 1, name: "Escribí algo y miralo en señas" }),
  ).toBeVisible();
  await expect(page.locator("[data-sign-draft-note]")).toContainText(
    "Borrador, pendiente de revisión por personas sordas e intérpretes de LSA",
  );
  await expect(page.locator("[data-sign-avatar]")).toBeVisible();

  await page.locator("#signs-text").fill("Hola amigo Zoe");
  await page.getByRole("button", { name: "Ver en señas" }).click();

  await expect(caption(page)).toHaveAttribute("data-sign-caption", "Hola");
  await expect(caption(page).locator("[data-reviewed=false]")).toBeVisible();
  await expect(caption(page)).toHaveAttribute("data-sign-caption", "amigo");
  // «Zoe» no está en el vocabulario: se deletrea, letra por letra.
  await expect(caption(page)).toHaveAttribute("data-sign-caption", "Zoe");
  await expect(caption(page)).toHaveAttribute("data-sign-letter", "Z");
  await expect(caption(page)).toHaveAttribute("data-sign-letter", "E");
});

test("el abecedario muestra una letra y el personaje se puede cambiar", async ({ page }) => {
  await page.goto("/senas");
  await page.getByRole("button", { name: "Letra Ñ", exact: true }).click();
  await expect(caption(page)).toHaveAttribute("data-sign-caption", "Ñ");

  const avatar = page.locator("[data-sign-avatar]").first();
  await expect(avatar).toHaveAttribute("data-sign-avatar", "mora");
  await page.getByRole("button", { name: /Chapita/ }).click();
  await expect(avatar).toHaveAttribute("data-sign-avatar", "chapita");
});

test("hablar por el micrófono se va señando sin reiniciar con cada parcial", async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/senas");
  await page.getByRole("button", { name: "Hablá y miralo en señas" }).click();
  await expect(page.getByText("Vamos a pedirte permiso para usar el micrófono")).toBeVisible();
  await page.getByRole("button", { name: "Prender el micrófono" }).click();
  await expect(page.locator("[data-sign-source-state=listening]")).toBeVisible();

  await say(page, "hola", false);
  await say(page, "hola gato", false);
  await expect(caption(page)).toHaveAttribute("data-sign-caption", "hola");
  await say(page, "hola gato", true);
  await expect(caption(page)).toHaveAttribute("data-sign-caption", "gato");

  await page.getByRole("button", { name: "Dejar de escuchar" }).click();
  await expect(page.getByRole("button", { name: "Hablá y miralo en señas" })).toBeVisible();
});

const MEDIA = path.join(__dirname, "media");

/** Un stream propio y chico en lugar de los de demo (igual que en `player.spec.ts`). */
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

test("en el player, Señas pasa a señas el subtítulo que está en pantalla", async ({ page }) => {
  await serveDemoStream(page);
  await page.goto("/watch/ecos-de-neon");
  await page.waitForFunction(
    () => (document.querySelector("video")?.readyState ?? 0) >= HTMLMediaElement.HAVE_CURRENT_DATA,
    null,
    { timeout: 30_000 },
  );
  const player = page.locator("[data-player]");
  // No se prende sola.
  await expect(page.locator("[data-sign-interpreter]")).toHaveCount(0);

  await page.evaluate(() => {
    const video = document.querySelector("video")!;
    video.pause();
    video.currentTime = 2.2;
  });
  await player.getByRole("button", { name: "Señas", exact: true }).click();
  const box = page.locator("[data-sign-interpreter]");
  await expect(box).toBeVisible();
  await box.getByRole("button", { name: "Sobre estas señas" }).click();
  await expect(box.getByRole("note")).toContainText("Borrador, pendiente de revisión");

  await page.evaluate(() => document.querySelector("video")!.play());
  // Primer subtítulo de demo (2 s a 9 s): «Estos son subtítulos de demostración de Flow Aura.»
  await expect(box.locator("[data-sign-caption]")).toHaveAttribute(
    "data-sign-caption",
    /subtítulos|demostración|Flow|Aura/,
    { timeout: 15_000 },
  );

  const stored = await page.evaluate(() => window.localStorage.getItem("flow-aura:signs"));
  expect(JSON.parse(stored ?? "{}")).toMatchObject({ enabled: true });
});
