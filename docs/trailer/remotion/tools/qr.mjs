#!/usr/bin/env node
/**
 * Genera las matrices de los QR del cierre del pitch (src/pitch/qr.json) con la librería
 * `qrcode` de la app. Correr de nuevo si cambian los enlaces de src/pitch/datos.ts:
 *
 *   node tools/qr.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const require = createRequire(resolve(AQUI, "../../../../package.json"));
const QRCode = require("qrcode");

const datos = readFileSync(resolve(AQUI, "../src/pitch/datos.ts"), "utf8");
const bloque = datos.match(/export const ENLACES = \{([\s\S]*?)\};/)[1];
const enlaces = Object.fromEntries([...bloque.matchAll(/(\w+):\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]));

const salida = {};
for (const [id, url] of Object.entries(enlaces)) {
  const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const filas = [];
  for (let y = 0; y < n; y++) {
    let fila = "";
    for (let x = 0; x < n; x++) fila += qr.modules.get(y, x) ? "1" : "0";
    filas.push(fila);
  }
  salida[url] = filas;
}
writeFileSync(resolve(AQUI, "../src/pitch/qr.json"), JSON.stringify(salida, null, 1) + "\n");
console.log("QR:", Object.keys(salida).join(", "));
