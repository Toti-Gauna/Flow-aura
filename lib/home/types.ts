import type { AuraPalette } from "@/lib/aura";
import type { EpgTitle } from "@/lib/content/mock/epg";
import type { Channel, Title, TitleSummary } from "@/lib/content/types";
import type { ContinueWatching } from "@/lib/library";

/** Canales y títulos para calcular "En vivo ahora" en el cliente, con su reloj. */
export interface LiveLineup {
  channels: Channel[];
  titles: EpgTitle[];
}

/** Tarjeta de colección: abre `/collection/[id]`. */
export interface CollectionSummary {
  id: string;
  title: string;
  count: number;
  /** Primeros pósters (la tarjeta los muestra apilados). */
  posters: string[];
  palette: AuraPalette;
}

/** Juego de la plataforma (Aura Flow): abre su lobby en la TV. */
export interface GameSummary {
  id: string;
  title: string;
  description: string;
  href: string;
  palette: AuraPalette;
}

export interface UpcomingTitle {
  title: TitleSummary;
  releaseDate: string;
}

export type HomeSection =
  | { kind: "continue"; id: string; title: string; entries: ContinueWatching[] }
  | {
      kind: "titles";
      id: string;
      title: string;
      card: "poster" | "landscape";
      items: TitleSummary[];
      /** Link al final del encabezado ("Entrar a Kids"). */
      more?: { href: string; label: string };
    }
  | { kind: "top10"; id: string; title: string; items: TitleSummary[] }
  | { kind: "live"; id: string; title: string; lineup: LiveLineup }
  | { kind: "collections"; id: string; title: string; collections: CollectionSummary[] }
  | { kind: "coming-soon"; id: string; title: string; items: UpcomingTitle[] }
  | { kind: "games"; id: string; title: string; games: GameSummary[] };

export interface HomeFeed {
  billboard: Title[];
  sections: HomeSection[];
  /** id → nombre, para mostrar géneros en las tarjetas. */
  genres: Record<string, string>;
}
