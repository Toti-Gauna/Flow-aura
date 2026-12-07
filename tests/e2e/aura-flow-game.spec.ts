import { expect, test, type Page } from "@playwright/test";

import { audit, drawStroke, join, openPhone, openTv } from "./aura-flow-helpers";

/**
 * Una partida completa con dispositivos reales: elegir palabra, intentos con "¡Casi!",
 * pista, sinónimo o palabra exacta, revelación en la TV y resultados con estrellas.
 */

async function findChooser(phones: Page[]): Promise<Page> {
  const heading = (page: Page) => page.getByRole("heading", { name: "Elegí una palabra" });
  await expect
    .poll(async () => {
      for (const page of phones) if (await heading(page).count()) return true;
      return false;
    })
    .toBe(true);
  for (const page of phones) if (await heading(page).count()) return page;
  throw new Error("Nadie está eligiendo palabra");
}

test("partida completa: elegir, adivinar en equipo, revelar y resultados", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  const { tv, code } = await openTv(browser, baseURL!, { tier: "high" });
  const ana = await openPhone(browser, baseURL!, code);
  await join(ana, "Ana", "Cian");
  const beto = await openPhone(browser, baseURL!, code);
  await join(beto, "Beto", "Ámbar");
  await ana.getByRole("button", { name: "Empezar partida" }).click();
  const phones = [ana, beto];
  const feed = tv.getByRole("list", { name: "Intentos del equipo" });

  for (let round = 0; ; round++) {
    const chooser = await findChooser(phones);
    const guesser = phones.find((page) => page !== chooser)!;
    await chooser
      .getByRole("button")
      .filter({ hasText: /Fácil|Media|Difícil/ })
      .first()
      .click();
    const word = (await chooser.getByTestId("pad-word").textContent())!.trim();
    expect(word).not.toBe("…");
    const input = guesser.getByLabel("Tu intento");
    // Un trazo por ronda: hay dibujo para el timelapse y la votación.
    const pad = chooser.locator("[data-board-canvas=pad]");
    await drawStroke(chooser, pad, [
      [0.2, 0.3],
      [0.5, 0.7],
      [0.8, 0.3],
    ]);
    await expect(tv.locator("[data-board-canvas=board]")).not.toHaveAttribute("data-strokes", "0");

    if (round === 0) {
      await audit(tv, "TV · ronda en juego");
      await audit(chooser, "celular · pad de dibujo");
      await audit(guesser, "celular · adivinar");
      // La TV muestra la palabra enmascarada; nadie más que quien dibuja la ve.
      await expect(tv.getByTestId("board-word")).not.toContainText(word);
      await input.fill("dinosaurio");
      await input.press("Enter");
      await expect(feed).toContainText("dinosaurio");
      if (word.replaceAll(" ", "").length >= 4) {
        await input.fill(`${word.slice(0, -1)}${word.endsWith("q") ? "w" : "q"}`);
        await input.press("Enter");
        await expect(feed.getByText("¡Casi!")).toBeVisible();
      }
      await guesser.getByRole("button", { name: /Pedir pista/ }).click();
      await expect(feed).toContainText("Pista");
    }

    await input.fill(`la ${word}`);
    await input.press("Enter");
    await expect(tv.getByText("¡Lo tenemos!").first()).toBeVisible();
    // Momento de acierto: onda de luz y el dibujo que "respira".
    await expect(tv.locator('[data-moment="solved"]')).toBeVisible();
    await expect(tv.getByTestId("board-word")).toHaveText(word);
    await expect(guesser.getByTestId("phone-word")).toHaveText(word);

    // ¿Terminó la partida? La TV pasa a resultados tras la revelación.
    const next = await Promise.race([
      tv
        .getByRole("region", { name: "Resultados" })
        .waitFor({ timeout: 15_000 })
        .then(() => "results" as const),
      tv
        .getByText(/Nueva ronda|está eligiendo la palabra/)
        .first()
        .waitFor({ timeout: 15_000 })
        .then(() => "next" as const),
    ]);
    if (next === "results") break;
    expect(round).toBeLessThan(12);
  }

  const results = tv.getByRole("region", { name: "Resultados" });
  await expect(results.getByRole("img", { name: /de 3 estrellas/ })).toBeVisible();
  await expect(results).toContainText(/Adivinadas/i);
  await expect(ana.getByRole("region", { name: "Resultados" })).toBeVisible();
  await expect(tv.getByRole("button", { name: "Revancha" })).toBeVisible();
  // Victoria: celebración (3D con WebGL en el tier high, 2D si no hay WebGL).
  await expect(tv.locator("[data-celebration]")).toBeAttached();
  await audit(tv, "TV · resultados");
  await audit(ana, "celular · resultados");

  // Timelapse del mejor dibujo, voto desde el celular y momentos de la partida.
  await expect(tv.locator("[data-timelapse]")).toBeAttached();
  await ana.getByRole("button", { name: "Votar este dibujo" }).click();
  await expect(ana.getByRole("button", { name: "Tu voto" })).toBeVisible();
  await expect(tv.getByRole("definition").filter({ hasText: /1 voto/ })).toBeVisible();

  // Galería local: solo se guarda si el equipo lo pide.
  await tv.getByRole("button", { name: "Guardar en la galería" }).click();
  await expect(tv.getByRole("button", { name: "Guardado en la galería" })).toBeVisible();
  await tv.getByRole("link", { name: "Ver galería" }).click();
  await expect(tv.getByRole("heading", { name: "Galería" })).toBeVisible();
  await expect(
    tv.getByRole("list", { name: "Dibujos guardados" }).getByRole("listitem"),
  ).toHaveCount(1);
});
