/**
 * Íconos de la PWA (docs/PWA.md) a partir del logo de `app/icon.svg`: los PNG que piden el
 * manifest y iOS. Se versionan; correr `pnpm pwa:icons` solo si cambia el logo.
 *
 * - `icon-192.png` y `icon-512.png`: el logo tal cual (esquinas redondeadas).
 * - `maskable-512.png`: fondo a sangre y el anillo dentro de la zona segura (80 %), para los
 *   lanzadores que recortan el ícono en círculo o en gota.
 * - `app/apple-icon.png` (180 px): a sangre, iOS redondea las esquinas solo.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import sharp from "sharp";

const root = process.cwd();
const BACKGROUND = "#050507";

/** El anillo y el triángulo del logo, sin el fondo redondeado, escalado al `scale` del lado. */
function fullBleed(svg: string, scale: number): string {
  const inner = svg.replace(/<rect[^>]*\/>/, "");
  const offset = (64 * (1 - scale)) / 2;
  return inner
    .replace(
      /<svg([^>]*)>/,
      `<svg$1><rect width="64" height="64" fill="${BACKGROUND}"/><g transform="translate(${offset} ${offset}) scale(${scale})">`,
    )
    .replace("</svg>", "</g></svg>");
}

async function png(svg: string, size: number, file: string): Promise<void> {
  await sharp(Buffer.from(svg), { density: 72 * (size / 64) * 2 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(join(root, file));
  console.log(`${file} (${size}×${size})`);
}

async function main() {
  const logo = await readFile(join(root, "app/icon.svg"), "utf8");
  await png(logo, 192, "public/icons/icon-192.png");
  await png(logo, 512, "public/icons/icon-512.png");
  await png(fullBleed(logo, 0.8), 512, "public/icons/maskable-512.png");
  await png(fullBleed(logo, 1.15), 180, "app/apple-icon.png");
}

void main();
