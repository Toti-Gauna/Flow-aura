import type { TitleSummary, TitleType } from "@/lib/content/types";

/** Un título del índice de búsqueda: la tarjeta más lo que se busca y se filtra. */
export interface SearchDoc extends TitleSummary {
  /** Elenco y dirección. */
  people: string[];
  /** Idiomas de audio (ISO 639-1). */
  audio: string[];
  popularity: number;
  comingSoon: boolean;
}

export interface SearchFilters {
  genre?: string;
  type?: TitleType;
  /** Década, por ejemplo 2010 para 2010–2019. */
  decade?: number;
  /** Idioma de audio (ISO 639-1). */
  audio?: string;
  kids?: boolean;
}

export type SuggestionKind = "title" | "person" | "genre";

export interface Suggestion {
  kind: SuggestionKind;
  /** Texto a completar en el buscador. */
  label: string;
  /** Destino directo (títulos) o `null` si completa la búsqueda. */
  slug: string | null;
}

export interface SearchHit {
  doc: SearchDoc;
  score: number;
  /** Por qué apareció: nombre, elenco o género. */
  matched: "name" | "person" | "genre";
}
