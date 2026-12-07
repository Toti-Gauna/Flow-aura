/**
 * Genera el arte del catálogo mock y precalcula su aura:
 *   public/content/posters/<slug>.svg     (2:3)
 *   public/content/backdrops/<slug>.svg   (16:9)
 *   public/content/channels/<slug>.svg    (logos)
 *   lib/content/mock/palettes.json        (paleta extraída de cada póster)
 *
 * La paleta se extrae del póster rasterizado con sharp: el mismo camino que usa el
 * proveedor TMDB con arte real. Uso: `pnpm content:art`.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { auraFromImage } from "@/lib/aura/server";
import { artSeeds, backdropSvg, channelLogoSvg, posterSvg } from "@/lib/content/mock/art";
import { CHANNELS } from "@/lib/content/mock/channels";

const root = process.cwd();
const out = (...parts: string[]) => join(root, "public", "content", ...parts);

async function main() {
  await Promise.all(
    ["posters", "backdrops", "channels"].map((dir) => mkdir(out(dir), { recursive: true })),
  );
  const palettes: Record<string, readonly string[]> = {};

  for (const seed of artSeeds()) {
    const poster = posterSvg(seed);
    await writeFile(out("posters", `${seed.slug}.svg`), poster);
    await writeFile(out("backdrops", `${seed.slug}.svg`), backdropSvg(seed));
    palettes[seed.slug] = await auraFromImage(Buffer.from(poster));
  }
  for (const channel of CHANNELS) {
    await writeFile(
      out("channels", `${channel.slug}.svg`),
      channelLogoSvg(channel.name, channel.palette),
    );
  }

  const sorted = Object.fromEntries(
    Object.entries(palettes).sort(([a], [b]) => a.localeCompare(b)),
  );
  await writeFile(
    join(root, "lib/content/mock/palettes.json"),
    `${JSON.stringify({ titles: sorted }, null, 2)}\n`,
  );
  console.log(
    `Arte y paletas de ${Object.keys(sorted).length} títulos y ${CHANNELS.length} canales.`,
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
