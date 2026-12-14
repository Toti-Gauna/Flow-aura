#!/usr/bin/env node
/*
 * Clips del trailer: recorta las tomas reales de la app (grabadas con docs/trailer/captura/grabar.mjs,
 * que quedan en docs/trailer/remotion/public/footage/, fuera de git) a los tramos que usa el film y
 * los guarda livianos en clips/, que sí se versiona. clips/clips.json dice de qué segundo de la toma
 * sale cada clip: trailer.js escribe sus mapas de tiempo en segundos de la toma original.
 *
 *   node docs/trailer/captura/grabar.mjs sala celulares garabato-celulares senas-mora senas-chapita \
 *     vuelo autos guantes esquive sable
 *   node video/flow-aura-trailer/clips.mjs
 *
 * Necesita ffmpeg.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const footage = resolve(here, "../../docs/trailer/remotion/public/footage");
const dir = join(here, "clips");
mkdirSync(dir, { recursive: true });

/** [clip, toma, desde, hasta, ancho] */
const CLIPS = [
  ["sala", "sala", 0, 5.8, 1000],
  ["sabelotodo-tv", "celulares-tv", 1.0, 16.0, 1000],
  ["sabelotodo-cel1", "celulares-cel1", 1.0, 16.0, 390],
  ["sabelotodo-cel2", "celulares-cel2", 1.0, 16.0, 390],
  ["garabato-cel-dibuja", "garabato-cel-dibuja", 2.2, 11.6, 390],
  ["garabato-cel-adivina", "garabato-cel-adivina", 2.2, 11.6, 390],
  ["senas-mora", "senas-mora", 0, 5.1, 540],
  ["senas-chapita", "senas-chapita", 0, 5.1, 540],
  ["vuelo", "vuelo", 3.4, 6.2, 1000],
  ["autos", "autos", 3.2, 6.0, 1000],
  ["guantes", "guantes", 3.0, 5.8, 1000],
  ["esquive", "esquive", 4.4, 7.2, 1000],
  ["sable", "sable", 3.1, 5.9, 1000],
];

const index = {};
for (const [name, take, from, to, width] of CLIPS) {
  const src = join(footage, `${take}.mp4`);
  if (!existsSync(src)) {
    console.warn(`falta la toma ${take}: grabala con docs/trailer/captura/grabar.mjs`);
    continue;
  }
  const dur = parseFloat(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "csv=p=0",
      src,
    ]).toString(),
  );
  const end = Math.min(to, dur);
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-y",
    "-ss",
    String(from),
    "-i",
    src,
    "-t",
    String(end - from),
    "-an",
    "-vf",
    `scale=${width}:-2,fps=30`,
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "24",
    "-pix_fmt",
    "yuv420p",
    join(dir, `${name}.mp4`),
  ]);
  index[name] = { take, from, to: end };
  console.log(`✓ ${name} · ${take} ${from}–${end.toFixed(2)} s`);
}
writeFileSync(join(dir, "clips.json"), JSON.stringify(index, null, 2) + "\n");
