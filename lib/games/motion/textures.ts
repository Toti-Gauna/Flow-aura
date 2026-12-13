/**
 * Texturas de los juegos con sensor, por NOMBRE. Cada material pide su mapa por nombre
 * (`getTexture("asphalt")` en `components/games/motion/textures.ts`): por defecto sale una
 * textura generada en un canvas y, si `public/textures/manifest.json` lista el nombre, se
 * reemplaza por `public/textures/<nombre>.webp`. La lista completa, con tamaños y prompts,
 * está en `docs/TEXTURES.md`.
 */
export interface TextureSpec {
  name: string;
  /** Tamaño recomendado del archivo (px). */
  size: readonly [number, number];
  /** Se repite sin costuras. */
  tiling: boolean;
  /** `srgb` para color; `linear` para datos (rugosidad, máscaras). */
  space: "srgb" | "linear";
  /** Dónde se usa. */
  usedIn: string;
}

export const TEXTURES = [
  {
    name: "asphalt",
    size: [1024, 1024],
    tiling: true,
    space: "srgb",
    usedIn: "Autos: la calzada de la autopista",
  },
  {
    name: "asphalt-rough",
    size: [1024, 1024],
    tiling: true,
    space: "linear",
    usedIn: "Autos: rugosidad de la calzada (charcos = negro, seco = gris claro)",
  },
  {
    name: "road-markings",
    size: [512, 1024],
    tiling: true,
    space: "linear",
    usedIn: "Autos: líneas de carril (blanco sobre negro; el negro es transparente)",
  },
  {
    name: "windows",
    size: [512, 1024],
    tiling: true,
    space: "srgb",
    usedIn: "Autos: fachadas de los edificios con ventanas encendidas",
  },
  {
    name: "skyline",
    size: [2048, 512],
    tiling: true,
    space: "srgb",
    usedIn: "Autos: la ciudad lejana en el horizonte (sobre negro, se suma a la noche)",
  },
  {
    name: "stars",
    size: [1024, 1024],
    tiling: true,
    space: "srgb",
    usedIn: "Autos: estrellas del cielo nocturno (sobre negro)",
  },
  {
    name: "stripes",
    size: [512, 512],
    tiling: true,
    space: "srgb",
    usedIn: "Autos: el guardarraíl reflectivo. Vuelo: la franja del fuselaje",
  },
  {
    name: "grass",
    size: [1024, 1024],
    tiling: true,
    space: "srgb",
    usedIn: "Vuelo: el terreno bajo (praderas)",
  },
  {
    name: "rock",
    size: [1024, 1024],
    tiling: true,
    space: "srgb",
    usedIn: "Vuelo: laderas y cumbres",
  },
  {
    name: "sand",
    size: [512, 512],
    tiling: true,
    space: "srgb",
    usedIn: "Vuelo: la costa",
  },
  {
    name: "water",
    size: [1024, 1024],
    tiling: true,
    space: "linear",
    usedIn: "Vuelo: ondas del mar (relieve en grises)",
  },
  {
    name: "cloud",
    size: [512, 512],
    tiling: false,
    space: "linear",
    usedIn: "Vuelo: nubes (blanco sobre negro; el negro es transparente)",
  },
  {
    name: "glow",
    size: [256, 256],
    tiling: false,
    space: "linear",
    usedIn: "Los dos: destellos aditivos (aros, sol, faros, luces de la autopista)",
  },
  {
    name: "metal",
    size: [512, 512],
    tiling: true,
    space: "srgb",
    usedIn: "Los dos: chapa del avión y de los autos",
  },
  {
    name: "noise",
    size: [512, 512],
    tiling: true,
    space: "linear",
    usedIn: "Los dos: grano fino para relieve y variación",
  },
] as const satisfies readonly TextureSpec[];

export type TextureName = (typeof TEXTURES)[number]["name"];

export const TEXTURE_NAMES: readonly TextureName[] = TEXTURES.map((texture) => texture.name);

export function textureSpec(name: TextureName): TextureSpec {
  return TEXTURES.find((texture) => texture.name === name)!;
}

/** Dónde está el manifiesto y cada archivo (con el base path del sitio). */
export const textureManifestUrl = (base = "") => `${base}/textures/manifest.json`;
export const textureUrl = (name: TextureName, base = "") => `${base}/textures/${name}.webp`;

/**
 * Nombres que el manifiesto dice que existen como archivo. Lo que no sea un nombre conocido
 * se ignora: un manifiesto roto deja todo en texturas generadas.
 */
export function parseTextureManifest(json: unknown): Set<TextureName> {
  const out = new Set<TextureName>();
  if (!json || typeof json !== "object") return out;
  const list = (json as { available?: unknown }).available;
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    if (typeof item !== "string") continue;
    const name = item.replace(/\.webp$/i, "");
    if ((TEXTURE_NAMES as readonly string[]).includes(name)) out.add(name as TextureName);
  }
  return out;
}
