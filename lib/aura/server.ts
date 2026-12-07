import sharp from "sharp";

import { DEFAULT_AURA, extractAura, type AuraPalette } from "./extract";

/** Lado de la miniatura que se analiza: suficiente para la paleta y barato. */
const SAMPLE_SIZE = 64;

/**
 * Decodifica una imagen (PNG, JPEG, WebP, AVIF, SVG…) con sharp y extrae su aura.
 * Solo servidor / build: en TV nunca se calcula en el cliente.
 */
export async function auraFromImage(input: Buffer | Uint8Array): Promise<AuraPalette> {
  const { data, info } = await sharp(input)
    .resize(SAMPLE_SIZE, SAMPLE_SIZE, { fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return extractAura({ data, width: info.width, height: info.height, channels: 4 });
}

const cache = new Map<string, Promise<AuraPalette>>();
const MAX_ENTRIES = 1000;

/**
 * Aura de una imagen remota, cacheada en memoria por URL. Si la descarga o la lectura
 * fallan devuelve el aura de marca: el color nunca bloquea mostrar el contenido.
 */
export function auraFromUrl(url: string, fetcher: typeof fetch = fetch): Promise<AuraPalette> {
  const hit = cache.get(url);
  if (hit) return hit;
  const pending = (async () => {
    try {
      const response = await fetcher(url);
      if (!response.ok) return DEFAULT_AURA;
      return await auraFromImage(new Uint8Array(await response.arrayBuffer()));
    } catch {
      return DEFAULT_AURA;
    }
  })();
  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(url, pending);
  return pending;
}
