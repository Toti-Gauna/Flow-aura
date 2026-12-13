#!/usr/bin/env node
/**
 * Presupuesto de JavaScript inicial por ruta (docs/PERFORMANCE.md): suma, comprimido con gzip,
 * cada `<script src>` del HTML exportado en `out/` (lo que el navegador baja antes de poder
 * usar la pantalla) y falla si una ruta pasa su tope. Corre después de `pnpm build:pages`;
 * los topes son lo medido con un margen chico, para frenar regresiones.
 *
 *   node scripts/js-budget.mjs            # out/ con base /Flow-aura
 *   OUT_DIR=out BASE_PATH= node scripts/js-budget.mjs
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const OUT_DIR = process.env.OUT_DIR ?? "out";
const BASE_PATH = process.env.BASE_PATH ?? process.env.NEXT_PUBLIC_BASE_PATH ?? "/Flow-aura";

/**
 * Tope por ruta, en KB de JavaScript inicial comprimido con gzip. Un `*` toma la primera
 * carpeta exportada (los slugs dependen del catálogo del build).
 */
// La intro de marca corre en cada carga y en cualquier pantalla (está en el layout raíz), así
// que su animación pesa también en las rutas que antes no la tenían: la entrada, el player y
// la pizarra de Aura Flow subieron su tope por eso. La entrada (`/`) ahora es el ingreso.
const BUDGETS_KB = {
  "/": 385,
  "/perfiles/": 385,
  "/home/": 465,
  "/en/home/": 465,
  "/title/*/": 455,
  "/search/": 440,
  "/live/": 455,
  "/my-list/": 430,
  "/aura/": 450,
  "/watch/*/": 430,
  "/games/aura-flow/board/": 410,
  "/games/vuelo/": 390,
  "/games/ludo/": 345,
  "/c/": 350,
  "/offline/": 350,
};

const scriptsOf = (html) => [
  ...new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((match) => match[1])),
];

function resolve(route) {
  const [before, after] = route.split("*");
  if (after === undefined) return route;
  const dir = join(OUT_DIR, before);
  const first = existsSync(dir) ? readdirSync(dir).sort()[0] : undefined;
  return first ? `${before}${first}${after}` : route;
}

function measure(route) {
  const file = join(OUT_DIR, resolve(route), "index.html");
  if (!existsSync(file)) return null;
  let gzip = 0;
  for (const src of scriptsOf(readFileSync(file, "utf8"))) {
    const path = src.split("?")[0];
    const local = join(OUT_DIR, path.startsWith(BASE_PATH) ? path.slice(BASE_PATH.length) : path);
    if (existsSync(local)) gzip += gzipSync(readFileSync(local), { level: 9 }).length;
  }
  return gzip / 1024;
}

let failed = false;
console.log("Ruta".padEnd(28), "JS inicial (gzip)".padStart(18), "Tope".padStart(10));
for (const [route, budget] of Object.entries(BUDGETS_KB)) {
  const size = measure(route);
  if (size === null) {
    console.log(route.padEnd(28), "no está en el build".padStart(18));
    failed = true;
    continue;
  }
  const over = size > budget;
  failed ||= over;
  console.log(
    route.padEnd(28),
    `${size.toFixed(1)} KB`.padStart(18),
    `${budget} KB`.padStart(10),
    over ? "  ✗ se pasa" : "",
  );
}

if (failed) {
  console.error("\nAlguna ruta se pasa de su presupuesto de JavaScript (o no está en el build).");
  process.exit(1);
}
console.log("\nTodas las rutas entran en su presupuesto de JavaScript.");
