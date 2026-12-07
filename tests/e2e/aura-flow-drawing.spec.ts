import { expect, test, type Locator, type Page } from "@playwright/test";

import { join, openPhone, openTv } from "./aura-flow-helpers";

/**
 * Motor de dibujo con dispositivos reales: quien dibuja traza en su celular y la TV (y quien
 * adivina) lo ven. Mide la latencia trazo → TV comparando cuándo cada pantalla muestra la
 * misma cantidad de puntos.
 */

type Sample = [time: number, points: number];

declare global {
  interface Window {
    __pointSamples?: Sample[];
  }
}

/** Registra cada cambio de `data-points` del lienzo con la hora del reloj de pared. */
async function recordPoints(canvas: Locator): Promise<void> {
  await canvas.evaluate((element) => {
    const samples: Sample[] = [];
    window.__pointSamples = samples;
    new MutationObserver(() => {
      samples.push([Date.now(), Number(element.getAttribute("data-points") ?? 0)]);
    }).observe(element, { attributes: true, attributeFilter: ["data-points"] });
  });
}

const samplesOf = (page: Page) => page.evaluate(() => window.__pointSamples ?? []);

/** Para cada avance visible en la TV, cuánto después de mostrarse en el celular llegó. */
function latencies(drawer: Sample[], tv: Sample[]): number[] {
  const result: number[] = [];
  let previous = 0;
  for (const [time, points] of tv) {
    if (points <= previous) continue;
    previous = points;
    const local = drawer.find(([, count]) => count >= points);
    if (local) result.push(time - local[0]);
  }
  return result;
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;
}

async function drawStroke(page: Page, pad: Locator, path: [number, number][]): Promise<void> {
  const box = (await pad.boundingBox())!;
  const at = ([x, y]: [number, number]) => [box.x + x * box.width, box.y + y * box.height] as const;
  const [first, ...rest] = path;
  await page.mouse.move(...at(first!));
  await page.mouse.down();
  for (const point of rest) await page.mouse.move(...at(point), { steps: 12 });
  await page.mouse.up();
}

const count = async (canvas: Locator, attribute: "data-points" | "data-strokes") =>
  Number((await canvas.getAttribute(attribute)) ?? 0);

test("quien dibuja traza, la TV lo ve en menos de 150 ms (p95), deshace y la TV recarga", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const { tv, code } = await openTv(browser, baseURL!);
  const ana = await openPhone(browser, baseURL!, code);
  await join(ana, "Ana", "Cian");
  const beto = await openPhone(browser, baseURL!, code);
  await join(beto, "Beto", "Ámbar");
  await ana.getByRole("button", { name: "Empezar partida" }).click();

  // La palabra se elige sola al terminar el tiempo de elección (la UI de elección es G4).
  const board = tv.locator("[data-board-canvas=board]");
  await expect(board).toBeVisible({ timeout: 10_000 });
  await expect(tv.getByTestId("board-word")).toHaveText(/_/, { timeout: 15_000 });

  const anaDraws = (await ana.locator("[data-board-canvas=pad]").count()) > 0;
  const drawer = anaDraws ? ana : beto;
  const guesser = anaDraws ? beto : ana;
  const pad = drawer.locator("[data-board-canvas=pad]");
  await expect(pad).toBeVisible();
  await expect(drawer.getByTestId("pad-word")).not.toHaveText("…");
  // Quien adivina ve la pizarra y la palabra enmascarada, nunca la palabra.
  const preview = guesser.locator("[data-board-canvas=preview]");
  await expect(preview).toBeVisible();
  await expect(guesser.getByTestId("phone-word")).toHaveText(/_/);

  await recordPoints(pad);
  await recordPoints(board);

  await drawStroke(drawer, pad, [
    [0.1, 0.2],
    [0.3, 0.6],
    [0.5, 0.25],
    [0.7, 0.7],
  ]);
  await drawer.getByRole("button", { name: "Ámbar" }).click();
  await drawStroke(drawer, pad, [
    [0.2, 0.8],
    [0.5, 0.9],
    [0.85, 0.4],
  ]);
  await drawer.getByRole("button", { name: "Grueso" }).click();
  await drawStroke(drawer, pad, [
    [0.6, 0.15],
    [0.9, 0.2],
  ]);

  const drawnPoints = await count(pad, "data-points");
  expect(drawnPoints).toBeGreaterThan(30);
  await expect(pad).toHaveAttribute("data-strokes", "3");
  await expect(board).toHaveAttribute("data-points", String(drawnPoints));
  await expect(board).toHaveAttribute("data-strokes", "3");
  await expect(preview).toHaveAttribute("data-points", String(drawnPoints));

  const measured = latencies(await samplesOf(drawer), await samplesOf(tv));
  expect(measured.length).toBeGreaterThan(5);
  const p95 = percentile(measured, 95);
  test.info().annotations.push({
    type: "latencia trazo → TV",
    description: `p50 ${percentile(measured, 50)} ms · p95 ${p95} ms · ${measured.length} muestras`,
  });
  expect(p95).toBeLessThan(150);

  // Deshacer: el celular lo aplica al instante y la TV con el checkpoint del servidor.
  await drawer.getByRole("button", { name: "Deshacer" }).click();
  await expect(pad).toHaveAttribute("data-strokes", "2");
  await expect(board).toHaveAttribute("data-strokes", "2");
  const remaining = await count(pad, "data-points");

  // La TV recarga y recupera el dibujo (checkpoint de sincronización).
  await tv.reload();
  const reloaded = tv.locator("[data-board-canvas=board]");
  await expect(reloaded).toHaveAttribute("data-strokes", "2");
  await expect(reloaded).toHaveAttribute("data-points", String(remaining));

  // Limpiar pide confirmación y vacía todas las pantallas.
  await drawer.getByRole("button", { name: "Limpiar el lienzo" }).click();
  await drawer.getByRole("button", { name: "¿Borrar todo?" }).click();
  await expect(pad).toHaveAttribute("data-strokes", "0");
  await expect(reloaded).toHaveAttribute("data-strokes", "0");
  await expect(preview).toHaveAttribute("data-strokes", "0");
});
