#!/usr/bin/env node
/**
 * Saca cuadros sueltos de los tráilers a out/fotos/ para revisarlos sin renderizar el video.
 *
 *   node tools/fotos.mjs                         # 3 cuadros por escena de los dos tráilers
 *   node tools/fotos.mjs FlowAuraTrailer         # solo uno
 *   node tools/fotos.mjs FlowAuraTrailer 30 300  # cuadros puntuales
 *
 * Usa el mismo Chrome que el render (REMOTION_CHROME, si está definido).
 */
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, "..");
const SALIDA = join(RAIZ, "out/fotos");
const estructura = JSON.parse(readFileSync(join(RAIZ, "src/estructura.json"), "utf8"));
const cuadrosPorCompas = (60 / estructura.bpm) * estructura.fps * estructura.pulsosPorCompas;

const [pedido, ...cuadrosPedidos] = process.argv.slice(2);
const ids = pedido ? [pedido] : Object.keys(estructura.trailers);

/** Cuadros por escena: al entrar, al medio y antes de salir. */
function cuadrosDe(id) {
  if (cuadrosPedidos.length) return cuadrosPedidos.map((c) => ({ cuadro: Number(c), nombre: `f${c}` }));
  const lista = [];
  let compas = 0;
  for (const e of estructura.trailers[id].escenas) {
    const desde = Math.round(compas * cuadrosPorCompas);
    const hasta = Math.round((compas + e.compases) * cuadrosPorCompas);
    for (const [nombre, c] of [
      ["a", desde + 14],
      ["b", Math.round((desde + hasta) / 2)],
      ["c", hasta - 10],
    ]) {
      lista.push({ cuadro: c, nombre: `${e.id}-${nombre}` });
    }
    compas += e.compases;
  }
  return lista;
}

mkdirSync(SALIDA, { recursive: true });
console.log("Empaquetando…");
const serveUrl = await bundle({ entryPoint: join(RAIZ, "src/index.ts"), publicDir: join(RAIZ, "public") });
const comunes = {
  serveUrl,
  browserExecutable: process.env.REMOTION_CHROME ?? null,
  chromiumOptions: { gl: "swangle" },
  imageFormat: "jpeg",
  jpegQuality: 88,
};

for (const id of ids) {
  const composition = await selectComposition({ ...comunes, id });
  for (const { cuadro, nombre } of cuadrosDe(id)) {
    const output = join(SALIDA, `${id}-${String(cuadro).padStart(4, "0")}-${nombre}.jpg`);
    await renderStill({ ...comunes, composition, frame: Math.min(cuadro, composition.durationInFrames - 1), output, overwrite: true });
    console.log(`  ${output.replace(RAIZ + "/", "")}`);
  }
}
