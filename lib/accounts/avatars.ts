import type { AuraPalette } from "@/lib/aura/extract";

/**
 * Lo que se elige al crear un perfil: un ícono (sin personas: formas, objetos y animales) y
 * la paleta del aura del orbe. Los ids se guardan en la base (`Profile.avatar` y
 * `Profile.auraColor`), así que no se renombran.
 */
export const AVATARS = [
  { id: "orbe", label: "Orbe" },
  { id: "estrella", label: "Estrella" },
  { id: "luna", label: "Luna" },
  { id: "sol", label: "Sol" },
  { id: "rayo", label: "Rayo" },
  { id: "llama", label: "Llama" },
  { id: "nota", label: "Nota musical" },
  { id: "control", label: "Joystick" },
  { id: "cohete", label: "Cohete" },
  { id: "hoja", label: "Hoja" },
  { id: "gato", label: "Gato" },
  { id: "perro", label: "Perro" },
  { id: "pez", label: "Pez" },
  { id: "conejo", label: "Conejo" },
  { id: "pajaro", label: "Pájaro" },
  { id: "corona", label: "Corona" },
] as const;

export type AvatarId = (typeof AVATARS)[number]["id"];

export const AURA_PALETTES = [
  { id: "teal", label: "Aurora", colors: ["#00ddb3", "#22d3ee", "#7b5cff"] },
  { id: "violeta", label: "Violeta", colors: ["#a78bfa", "#f472b6", "#60a5fa"] },
  { id: "fuego", label: "Fuego", colors: ["#fb923c", "#f43f5e", "#facc15"] },
  { id: "lima", label: "Lima", colors: ["#a3e635", "#facc15", "#38bdf8"] },
  { id: "oceano", label: "Océano", colors: ["#38bdf8", "#6366f1", "#2dd4bf"] },
  { id: "rosa", label: "Rosa", colors: ["#f472b6", "#fb7185", "#c084fc"] },
  { id: "oro", label: "Oro", colors: ["#facc15", "#f59e0b", "#fb7185"] },
  { id: "menta", label: "Menta", colors: ["#34d399", "#a3e635", "#22d3ee"] },
] as const satisfies readonly { id: string; label: string; colors: AuraPalette }[];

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

export function avatarLabel(id: string): string {
  return AVATARS.find((avatar) => avatar.id === id)?.label ?? AVATARS[0].label;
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
