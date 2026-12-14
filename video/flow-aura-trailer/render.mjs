#!/usr/bin/env node
/*
 * Render del trailer de flow-aura: abre index.html en Chromium, pide cada cuadro con
 * renderFrame(t) y lo guarda; después ffmpeg arma el MP4 con el audio de audio.mjs.
 *
 *   node video/flow-aura-trailer/render.mjs --stills [--every=1] [--from=s --to=s]   hojas de contacto
 *   node video/flow-aura-trailer/render.mjs --at=12.5              un cuadro suelto en out/
 *   node video/flow-aura-trailer/render.mjs                        película completa → out/ y docs/media/
 *   node video/flow-aura-trailer/render.mjs --audio=pista.wav      con otra pista
 *
 * --fmt=v (vertical 9:16, por defecto) o --fmt=h (horizontal 16:9): el mismo film en los dos formatos.
 *
 * El servidor sirve video/ entero porque el trailer usa las fuentes del reel.
 *
 * Usa el Chromium y el paquete `playwright` que ya tenga la máquina (no es dependencia del
 * proyecto): PW_CHROMIUM_PATH apunta a otro binario si hace falta. Necesita ffmpeg.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const served = resolve(here, "..");
const out = join(here, "out");
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = require("@playwright/test"));
}

const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".wav": "audio/wav",
  ".json": "application/json",
};
const server = createServer((req, res) => {
  const path = join(served, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!path.startsWith(served) || !existsSync(path)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": MIME[extname(path)] ?? "application/octet-stream" });
  createReadStream(path).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const FMT = args.fmt === "h" ? "h" : "v";
const SIZE = FMT === "h" ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 };
const NAME = FMT === "h" ? "16x9" : "9x16";
const base = `http://127.0.0.1:${server.address().port}/flow-aura-trailer/index.html?fmt=${FMT}`;

const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
});

/**
 * Los clips (tomas reales de la app, clips/*.mp4) pasan a cuadros JPG en out/clips/<nombre>/: el
 * navegador del render no decodifica H.264 y así cada cuadro del film pide su cuadro exacto.
 */
function extractClips() {
  const list = join(here, "clips", "clips.json");
  if (!existsSync(list)) return;
  const clips = JSON.parse(readFileSync(list, "utf8"));
  const dest = join(out, "clips");
  const index = {};
  for (const [name, c] of Object.entries(clips)) {
    const d = join(dest, name);
    if (!existsSync(d)) {
      // a una carpeta temporal y después de un golpe: dos renders a la vez no se pisan
      const tmp = `${d}.${process.pid}`;
      rmSync(tmp, { recursive: true, force: true });
      mkdirSync(tmp, { recursive: true });
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-i",
        join(here, "clips", `${name}.mp4`),
        "-q:v",
        "3",
        join(tmp, "f%04d.jpg"),
      ]);
      if (existsSync(d)) rmSync(tmp, { recursive: true, force: true });
      else renameSync(tmp, d);
    }
    index[name] = { from: c.from, n: readdirSync(d).length };
  }
  writeFileSync(join(dest, "index.json"), JSON.stringify(index));
}

async function openPage() {
  const page = await browser.newPage({
    viewport: SIZE,
    deviceScaleFactor: 1,
  });
  page.on("pageerror", (e) => console.error("página:", e.message));
  await page.goto(base);
  await page.evaluate(() => window.filmReady);
  film = await page.evaluate(() => window.FILM);
  return page;
}

async function frame(page, t, file) {
  await page.evaluate((tt) => window.renderFrame(tt), t);
  const el = await page.$("#stage");
  await el.screenshot({ path: file, type: "jpeg", quality: 96 });
}

mkdirSync(out, { recursive: true });
extractClips();
let film = { FPS: 30, DURATION: 0 };

try {
  if (args.at !== undefined) {
    const page = await openPage();
    const t = parseFloat(args.at);
    const file = join(out, `still-${NAME}-${t.toFixed(2)}.jpg`);
    await frame(page, t, file);
    console.log(file);
  } else if (args.stills) {
    const every = parseFloat(args.every === true ? "1" : (args.every ?? "1"));
    const dir = join(out, `stills-${NAME}`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const page = await openPage();
    const { FPS, DURATION } = film;
    let i = 0;
    const from = parseFloat(args.from ?? "0");
    const to = Math.min(DURATION, parseFloat(args.to ?? String(DURATION)));
    for (let t = from; t <= to + 1e-6; t += every) {
      await frame(
        page,
        Math.min(t, DURATION - 1 / FPS),
        join(dir, `s${String(i++).padStart(3, "0")}.jpg`),
      );
    }
    // hojas de contacto: 8 × 2 cuadros verticales o 4 × 4 horizontales
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-i",
      join(dir, "s%03d.jpg"),
      "-vf",
      FMT === "h"
        ? "scale=480:-1,tile=4x4:padding=4:color=0x222222"
        : "scale=270:-1,tile=8x2:padding=4:color=0x222222",
      join(dir, "sheet-%02d.jpg"),
    ]);
    console.log(`${i} cuadros en ${dir}`);
  } else {
    const probe = await openPage();
    await probe.close();
    const { FPS, DURATION } = film;
    const total = Math.round(DURATION * FPS);
    const dir = join(out, `frames-${NAME}`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const workers = Number(args.workers ?? 4);
    let next = 0;
    let done = 0;
    await Promise.all(
      Array.from({ length: workers }, async () => {
        const page = await openPage();
        while (next < total) {
          const n = next++;
          await frame(page, n / FPS, join(dir, `f${String(n).padStart(4, "0")}.jpg`));
          if (++done % 60 === 0) console.log(`${done}/${total}`);
        }
      }),
    );
    const wav =
      typeof args.audio === "string" ? resolve(args.audio) : join(out, "flow-aura-trailer.wav");
    if (!existsSync(wav)) execFileSync("node", [join(here, "audio.mjs")], { stdio: "inherit" });
    const mp4 = join(out, `flow-aura-trailer-${NAME}.mp4`);
    execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-y",
        "-framerate",
        String(FPS),
        "-i",
        join(dir, "f%04d.jpg"),
        "-i",
        wav,
        "-c:v",
        "libx264",
        "-preset",
        "slow",
        "-crf",
        "25", // el grano de la película pesa: 25 no se distingue de 21 y pesa un tercio
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        "-t",
        String(DURATION),
        mp4,
      ],
      { stdio: "inherit" },
    );
    const dest = join(root, "docs", "media", `flow-aura-trailer-${NAME}.mp4`);
    copyFileSync(mp4, dest);
    console.log(`listo: ${dest}`);
  }
} finally {
  await browser.close();
  server.close();
}
