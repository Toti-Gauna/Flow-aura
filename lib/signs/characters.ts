/**
 * Los dos personajes que señan. Son originales de Aura: juguetes inventados para esta
 * función, sin parecido buscado con ningún personaje existente.
 */
import type { Locale } from "@/lib/i18n/locales";

export type CharacterId = "mora" | "chapita";

export interface CharacterPalette {
  /** Cara. */
  readonly face: string;
  /** Rasgos de la cara: ojos, cejas, boca. */
  readonly ink: string;
  readonly cheek: string;
  /** Pelo (Mora) o casco de la cabeza (Chapita). */
  readonly top: string;
  readonly body: string;
  readonly bodyAccent: string;
  readonly detail: string;
  /** Mangas / brazos. */
  readonly arm: string;
  /** Dorso de la mano y dedos. */
  readonly hand: string;
  /** Palma (más clara: ayuda a leer hacia dónde mira la mano). */
  readonly palm: string;
  /** Contorno de manos y brazos. */
  readonly outline: string;
  /** Uñas (Mora) o puntas de goma de los dedos (Chapita): marcan hacia dónde apunta cada dedo. */
  readonly nail: string;
  /** Fondo detrás del personaje: oscuro y de otro tono que las manos y la ropa. */
  readonly backdrop: string;
  /** Contraluz del borde de las manos, para despegarlas del fondo y de la ropa. */
  readonly rim: string;
}

export interface Character {
  readonly id: CharacterId;
  readonly name: string;
  readonly kind: "ragdoll" | "robot";
  readonly description: Readonly<Record<Locale, string>>;
  readonly palette: CharacterPalette;
}

export const CHARACTERS: readonly Character[] = [
  {
    id: "mora",
    name: "Mora",
    kind: "ragdoll",
    description: {
      es: "Muñeca de trapo exploradora: pelo de lana violeta en dos rodetes, vestido coral con un parche y pañuelo amarillo.",
      en: "A rag-doll explorer: violet yarn hair in two buns, a coral dress with a patch and a yellow neckerchief.",
    },
    palette: {
      face: "#f6d7b8",
      ink: "#3a2540",
      cheek: "#f59aa6",
      top: "#6b4bd6",
      body: "#f26d5b",
      bodyAccent: "#22b8a6",
      detail: "#ffd166",
      arm: "#f26d5b",
      hand: "#efc09b",
      palm: "#fff1e0",
      outline: "#3a2540",
      nail: "#ffc4cc",
      backdrop: "#1f4f66",
      rim: "#9eeaff",
    },
  },
  {
    id: "chapita",
    name: "Chapita",
    kind: "robot",
    description: {
      es: "Robotito redondo de hojalata: cuerpo turquesa con un dial amarillo, cara de pantalla color crema y una antena con bolita coral.",
      en: "A small round tin robot: teal body with a yellow dial, a cream screen face and an antenna with a coral bulb.",
    },
    palette: {
      face: "#fdf3d7",
      ink: "#17324a",
      cheek: "#ff8a6b",
      top: "#1fb5c4",
      body: "#1fb5c4",
      bodyAccent: "#ffd166",
      detail: "#ff7a59",
      arm: "#9fb4c7",
      hand: "#ffd978",
      palm: "#fff6cf",
      outline: "#17324a",
      nail: "#ff7a59",
      backdrop: "#3a2d70",
      rim: "#b8f4ff",
    },
  },
];

export const DEFAULT_CHARACTER: CharacterId = "mora";

export const characterById = (id: CharacterId): Character =>
  CHARACTERS.find((character) => character.id === id) ?? CHARACTERS[0]!;
