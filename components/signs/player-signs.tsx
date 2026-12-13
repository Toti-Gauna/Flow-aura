"use client";

import { lazy, Suspense } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { pick } from "@/lib/i18n/copy";
import { setSignPrefs, useSignPrefs } from "@/lib/signs/prefs";

const ActiveSigns = lazy(() => import("./player-signs-active"));

export interface PlayerSignsProps {
  video: HTMLVideoElement | null;
  /** El video ya cargó (hay metadatos y pistas). */
  ready: boolean;
  /** El título tiene pistas de subtítulos (propias o de respaldo). */
  hasSubtitles: boolean;
  /** Alguna pista de subtítulos está prendida. */
  subtitlesOn: boolean;
  /** Prende los subtítulos (las señas salen de ahí). */
  onShowSubtitles: () => void;
  /** Los controles del player están a la vista. */
  controlsVisible: boolean;
}

/**
 * Intérprete de señas sobre el player (docs/SIGNS.md). Apagado no monta nada: el recuadro,
 * el personaje y el vocabulario se bajan recién cuando alguien prende las señas, así el
 * player no carga más JavaScript por esto.
 */
export function PlayerSigns(props: PlayerSignsProps) {
  const { enabled } = useSignPrefs();
  if (!enabled) return null;
  return (
    <Suspense fallback={null}>
      <ActiveSigns {...props} />
    </Suspense>
  );
}

/** El botón "Señas" de los controles: estado, nombre accesible y cómo cambiarlo. */
export function useSignsToggle(): { enabled: boolean; label: string; toggle: () => void } {
  const { enabled } = useSignPrefs();
  const locale = useLocale();
  return {
    enabled,
    label: pick(locale, { es: "Señas", en: "Signs" }),
    toggle: () => setSignPrefs({ enabled: !enabled }),
  };
}
