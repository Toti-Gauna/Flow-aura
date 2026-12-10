import type { AuraPalette } from "@/lib/aura/extract";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

/**
 * Lo que se elige al crear un perfil: un ícono (sin personas: formas, objetos y animales) y
 * la paleta del aura del orbe. Los ids se guardan en la base (`Profile.avatar` y
 * `Profile.auraColor`), así que no se renombran.
 */
export const AVATARS = [
  { id: "orbe", label: { es: "Orbe", en: "Orb" } },
  { id: "estrella", label: { es: "Estrella", en: "Star" } },
  { id: "luna", label: { es: "Luna", en: "Moon" } },
  { id: "sol", label: { es: "Sol", en: "Sun" } },
  { id: "rayo", label: { es: "Rayo", en: "Lightning" } },
  { id: "llama", label: { es: "Llama", en: "Flame" } },
  { id: "nota", label: { es: "Nota musical", en: "Music note" } },
  { id: "control", label: { es: "Joystick", en: "Joystick" } },
  { id: "cohete", label: { es: "Cohete", en: "Rocket" } },
  { id: "hoja", label: { es: "Hoja", en: "Leaf" } },
  { id: "gato", label: { es: "Gato", en: "Cat" } },
  { id: "perro", label: { es: "Perro", en: "Dog" } },
  { id: "pez", label: { es: "Pez", en: "Fish" } },
  { id: "conejo", label: { es: "Conejo", en: "Rabbit" } },
  { id: "pajaro", label: { es: "Pájaro", en: "Bird" } },
  { id: "corona", label: { es: "Corona", en: "Crown" } },
] as const;

export type AvatarId = (typeof AVATARS)[number]["id"];

export const AURA_PALETTES = [
  { id: "teal", label: { es: "Aurora", en: "Aurora" }, colors: ["#00ddb3", "#22d3ee", "#7b5cff"] },
  {
    id: "violeta",
    label: { es: "Violeta", en: "Violet" },
    colors: ["#a78bfa", "#f472b6", "#60a5fa"],
  },
  { id: "fuego", label: { es: "Fuego", en: "Fire" }, colors: ["#fb923c", "#f43f5e", "#facc15"] },
  { id: "lima", label: { es: "Lima", en: "Lime" }, colors: ["#a3e635", "#facc15", "#38bdf8"] },
  { id: "oceano", label: { es: "Océano", en: "Ocean" }, colors: ["#38bdf8", "#6366f1", "#2dd4bf"] },
  { id: "rosa", label: { es: "Rosa", en: "Pink" }, colors: ["#f472b6", "#fb7185", "#c084fc"] },
  { id: "oro", label: { es: "Oro", en: "Gold" }, colors: ["#facc15", "#f59e0b", "#fb7185"] },
  { id: "menta", label: { es: "Menta", en: "Mint" }, colors: ["#34d399", "#a3e635", "#22d3ee"] },
] as const satisfies readonly {
  id: string;
  label: { es: string; en: string };
  colors: AuraPalette;
}[];

export type PaletteId = (typeof AURA_PALETTES)[number]["id"];

export const AVATAR_IDS = AVATARS.map((avatar) => avatar.id) as [AvatarId, ...AvatarId[]];
export const PALETTE_IDS = AURA_PALETTES.map((palette) => palette.id) as [
  PaletteId,
  ...PaletteId[],
];

export function isAvatarId(value: unknown): value is AvatarId {
  return (AVATAR_IDS as readonly unknown[]).includes(value);
}

export function isPaletteId(value: unknown): value is PaletteId {
  return (PALETTE_IDS as readonly unknown[]).includes(value);
}

export function paletteColors(id: string): AuraPalette {
  return (AURA_PALETTES.find((palette) => palette.id === id) ?? AURA_PALETTES[0]).colors;
}

export function avatarLabel(id: string, locale: Locale = DEFAULT_LOCALE): string {
  return (AVATARS.find((avatar) => avatar.id === id) ?? AVATARS[0]).label[locale];
}

/** Sugerencia para el perfil número `index` de una cuenta: que no se repitan los primeros. */
export function suggestedLook(index: number): { avatar: AvatarId; palette: PaletteId } {
  const looks: { avatar: AvatarId; palette: PaletteId }[] = [
    { avatar: "orbe", palette: "teal" },
    { avatar: "estrella", palette: "violeta" },
    { avatar: "llama", palette: "fuego" },
    { avatar: "cohete", palette: "oceano" },
    { avatar: "gato", palette: "rosa" },
    { avatar: "hoja", palette: "menta" },
  ];
  return looks[index % looks.length] ?? { avatar: "orbe", palette: "teal" };
}
