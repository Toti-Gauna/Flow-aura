"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { LOCALE_TAGS } from "@/lib/i18n/locales";
import { setSignPrefs, useSignPrefs } from "@/lib/signs/prefs";
import { chooseSource } from "@/lib/signs/sources";
import { cn } from "@/lib/utils/cn";

import {
  AudioOffer,
  quietButton,
  smallButton,
  SourceStatusLine,
  type AudioChoice,
} from "./audio-offer";
import { signsCopy } from "./copy";
import type { PlayerSignsProps } from "./player-signs";
import { SignInterpreter } from "./sign-interpreter";
import { createMicrophoneSource, microphoneSupported } from "./sources/microphone";
import { createModelSource, modelSupported } from "./sources/model";
import { createSubtitleSource } from "./sources/subtitles";
import { useCueSigns, useLiveSigns } from "./use-live-signs";

const noSubscribe = () => () => {};

/** Espera después de cargar antes de decir "no tiene subtítulos" (los de respaldo llegan aparte). */
const NO_SUBTITLES_GRACE = 1500;

/**
 * El intérprete prendido: seña el subtítulo activo sincronizado con el video; si el contenido
 * no trae subtítulos lo dice y ofrece señar desde el audio (micrófono, o el modelo
 * experimental).
 */
export default function ActiveSigns({
  video,
  hasSubtitles,
  subtitlesOn,
  onShowSubtitles,
  controlsVisible,
  ready,
}: PlayerSignsProps) {
  const t = useCopy(signsCopy);
  const locale = useLocale();
  const prefs = useSignPrefs();
  const [wanted, setWanted] = useState<AudioChoice | null>(null);
  const microphone = useSyncExternalStore(noSubscribe, microphoneSupported, () => false);
  const model = useSyncExternalStore(noSubscribe, modelSupported, () => false);
  const kind = chooseSource({ hasSubtitles, wanted, microphone, model });

  // Las señas salen de los subtítulos: al prenderlas se prenden una vez. Si después la
  // persona los apaga, se respeta (y el recuadro ofrece volver a prenderlos).
  const asked = useRef(false);
  useEffect(() => {
    if (!hasSubtitles || subtitlesOn || asked.current) return;
    asked.current = true;
    onShowSubtitles();
  }, [hasSubtitles, subtitlesOn, onShowSubtitles]);

  const subtitleSource = useMemo(
    () => (kind === "subtitles" && video ? createSubtitleSource(video) : null),
    [kind, video],
  );
  const audioSource = useMemo(() => {
    if (kind === "microphone") return createMicrophoneSource(LOCALE_TAGS[locale]);
    if (kind === "model" && video) return createModelSource(video, locale);
    return null;
  }, [kind, video, locale]);
  const cues = useCueSigns(subtitleSource, video);
  const live = useLiveSigns(audioSource);
  const fromAudio = kind === "microphone" || kind === "model";

  // Recién cargado todavía pueden llegar los subtítulos de respaldo: el aviso espera.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setSettled(true), NO_SUBTITLES_GRACE);
    return () => window.clearTimeout(timer);
  }, [ready]);

  // Una fuente de audio que falla se suelta: vuelve la oferta, con el motivo a la vista.
  const liveError = live.status.state === "error" ? live.status.error : undefined;
  const [lastError, setLastError] = useState(liveError);
  if (liveError && fromAudio) {
    setLastError(liveError);
    setWanted(null);
  }

  return (
    <div
      className={cn(
        "pointer-events-none absolute z-[25] flex transition-[bottom] duration-500 ease-(--ease-standard)",
        prefs.side === "right" ? "right-4 tv:right-(--safe-x)" : "left-4 tv:left-(--safe-x)",
        controlsVisible ? "bottom-36 tv:bottom-48" : "bottom-6 tv:bottom-(--safe-y)",
        "max-sm:top-16 max-sm:bottom-auto",
      )}
    >
      <SignInterpreter
        character={prefs.character}
        sample={fromAudio ? live.sample : cues.sample}
        caption={fromAudio ? live.caption : cues.caption}
        size={prefs.size}
        side={prefs.side}
        tools={controlsVisible}
        onSize={(size) => setSignPrefs({ size })}
        onSide={(side) => setSignPrefs({ side })}
        onCharacter={(character) => setSignPrefs({ character })}
        onClose={() => setSignPrefs({ enabled: false })}
      >
        {kind === "subtitles" && !subtitlesOn && (
          <>
            <p className="text-center text-[0.75rem] leading-snug text-text-secondary">
              {t.subtitlesOff}
            </p>
            <FocusableButton
              focusKey="signs:subtitles"
              remember={false}
              onClick={onShowSubtitles}
              className={cn(smallButton, quietButton)}
            >
              {t.subtitlesOn}
            </FocusableButton>
          </>
        )}
        {kind === null && settled && (
          <>
            <p
              data-sign-note="no-subtitles"
              className="text-center text-[0.78rem] leading-snug text-text-secondary"
            >
              {t.noSubtitles}
            </p>
            {lastError && <SourceStatusLine status={{ state: "error", error: lastError }} />}
            <AudioOffer
              microphone={microphone}
              model={model}
              focusPrefix="signs:audio"
              onChoose={(choice) => {
                setLastError(undefined);
                setWanted(choice);
              }}
            />
          </>
        )}
        {fromAudio && (
          <>
            <SourceStatusLine status={live.status} />
            <FocusableButton
              focusKey="signs:audio:stop"
              remember={false}
              onClick={() => setWanted(null)}
              className={cn(smallButton, quietButton)}
            >
              {t.audioStop}
            </FocusableButton>
          </>
        )}
      </SignInterpreter>
    </div>
  );
}
