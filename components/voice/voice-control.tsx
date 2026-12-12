"use client";

import { CircleHelp, Mic, MicOff, X } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton } from "@/components/tv";
import { IconButton, Kbd, SegmentedControl, Sheet, SheetContent, useToast } from "@/components/ui";
import { useDeviceTier } from "@/lib/device";
import { isTextInput } from "@/lib/device/keys";
import { LOCALE_TAGS } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils/cn";
import {
  interpretVoice,
  loadVoicePrefs,
  requiresWakeWord,
  saveVoicePrefs,
  useVoicePrefs,
  type WakeWordMode,
} from "@/lib/voice";

import { describeCommand, voiceCopy } from "./copy";
import {
  createSpeechSession,
  speechSupported,
  type SpeechErrorReason,
  type SpeechSession,
  type SpeechStatus,
} from "./speech";
import { cancelPendingMatch, isVideoPlaying, runVoiceCommand } from "./voice-actions";
import { useVoiceOwner } from "./voice-owner";

/** Cuánto queda a la vista lo último que se entendió. */
const RESULT_MS = 4000;
/** Después de decir "Aura" sola, cuánto vale la orden siguiente sin repetirla. */
const ARMED_MS = 6000;
/** Cada cuánto se mira si hay un video sonando (para el aviso de la palabra de activación). */
const PLAYING_POLL_MS = 1000;

type ResultKind = "ok" | "fail" | "miss" | "wake" | "armed";

interface Result {
  id: number;
  kind: ResultKind;
  text: string;
}

const noSubscribe = () => () => {};

function subscribeFullscreen(listener: () => void): () => void {
  document.addEventListener("fullscreenchange", listener);
  return () => document.removeEventListener("fullscreenchange", listener);
}

/** Dónde se dibuja el HUD: en pantalla completa solo se ve lo que está dentro de ese elemento. */
function hudTarget(): Element {
  return document.fullscreenElement ?? document.body;
}

/** Avisa cuando el player muestra u oculta sus controles (`data-controls`). */
function subscribePlayerControls(listener: () => void): () => void {
  const observer = new MutationObserver(listener);
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["data-controls"],
  });
  return () => observer.disconnect();
}

function playerControlsHidden(): boolean {
  return document.querySelector("[data-player]")?.getAttribute("data-controls") === "hidden";
}

export interface VoiceControlProps {
  /**
   * Fuera del dock de los gestos (el player a pantalla completa): el botón se ubica solo,
   * arriba a la derecha, y aparece y desaparece junto con los controles del player.
   */
  standalone?: boolean;
}

/**
 * Comandos de voz: un botón prende el micrófono (Web Speech API del navegador) y, mientras
 * escucha, un HUD muestra lo que se va oyendo y la orden que se entendió. "Ayuda" abre la
 * lista de lo que se puede decir. Con un video sonando pide la palabra "Aura" antes de la
 * orden (se puede cambiar). Tecla V para prender y apagar. Sin reconocimiento de voz en el
 * navegador no se muestra nada. Detalle en docs/VOICE.md.
 */
export function VoiceControl({ standalone = false }: VoiceControlProps) {
  const supported = useSyncExternalStore(noSubscribe, speechSupported, () => false);
  return supported ? <VoiceSession standalone={standalone} /> : null;
}

function VoiceSession({ standalone }: { standalone: boolean }) {
  const tier = useDeviceTier();
  const tv = tier === "tv";
  const reduce = usePrefersReducedMotion();
  const router = useRouter();
  const toast = useToast();
  const locale = useLocale();
  const t = voiceCopy[locale];
  const prefs = useVoicePrefs();
  // Con dos controles montados (shell y player), solo este escucha.
  const owner = useVoiceOwner();
  const [status, setStatus] = useState<SpeechStatus>("off");
  const [heard, setHeard] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const session = useRef<SpeechSession | null>(null);
  const armedUntil = useRef(0);
  const target = useSyncExternalStore(subscribeFullscreen, hudTarget, () => null);
  const controlsHidden = useSyncExternalStore(
    standalone ? subscribePlayerControls : noSubscribe,
    standalone ? playerControlsHidden : () => false,
    () => false,
  );

  const show = useCallback((kind: ResultKind, text: string) => {
    setResult((previous) => ({ id: (previous?.id ?? 0) + 1, kind, text }));
  }, []);

  const start = useCallback(() => {
    saveVoicePrefs({ enabled: true });
    session.current?.start();
  }, []);

  const stop = useCallback(() => {
    saveVoicePrefs({ enabled: false });
    session.current?.stop();
    cancelPendingMatch();
    armedUntil.current = 0;
    setHeard("");
    setResult(null);
  }, []);

  const openHelp = useCallback(() => {
    // El panel de ayuda se dibuja en el body: en pantalla completa no se vería.
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    setHelpOpen(true);
  }, []);

  /** Lo que llega del reconocimiento: parcial (se muestra) o final (se interpreta). */
  const onHeard = (text: string, final: boolean) => {
    setHeard(text);
    if (!final) return;
    const { command, hasWakeWord, text: understood } = interpretVoice(text, locale);
    const now = Date.now();
    const addressed =
      hasWakeWord ||
      now < armedUntil.current ||
      !requiresWakeWord(prefs.wakeWord, isVideoPlaying());
    if (!command) {
      if (hasWakeWord && understood === "") {
        // "Aura" sola: la próxima frase es la orden.
        armedUntil.current = now + ARMED_MS;
        show("armed", t.armed);
      } else if (addressed) {
        show("miss", t.missed(text));
      } else {
        // Sin "Aura" y con un video sonando: es el programa (o una charla), no una orden.
        setHeard("");
      }
      return;
    }
    if (!addressed) {
      show("wake", t.needWake);
      return;
    }
    armedUntil.current = 0;
    if (helpOpen && command.type === "back") {
      setHelpOpen(false);
      show("ok", describeCommand(command, locale));
      return;
    }
    const outcome = runVoiceCommand(command, {
      router,
      tv,
      smooth: !reduce,
      openHelp,
      stopListening: stop,
    });
    if (command.type === "stop-listening") return;
    if (outcome === "done") show("ok", describeCommand(command, locale));
    else show("fail", t.outcome[outcome]);
  };

  const onError = (reason: SpeechErrorReason, fatal: boolean) => {
    if (!fatal || reason === "no-speech") return;
    saveVoicePrefs({ enabled: false });
    setHeard("");
    setResult(null);
    const message = t.errors[reason];
    toast({ tone: "danger", title: message.title, description: message.text });
  };

  // Lo que cambia con cada render, leído desde los callbacks del micrófono sin reiniciarlo.
  const live = useRef({ onHeard, onError, locale });
  useEffect(() => {
    live.current = { onHeard, onError, locale };
  });

  useEffect(() => {
    if (!owner) return;
    const created = createSpeechSession(LOCALE_TAGS[live.current.locale], {
      onResult: (text, final) => live.current.onHeard(text, final),
      onStatus: setStatus,
      onError: (reason, fatal) => live.current.onError(reason, fatal),
    });
    session.current = created;
    // Si quedó prendida la última vez, sigue prendida (también al pasar al player y al volver).
    const timer = loadVoicePrefs().enabled ? window.setTimeout(() => created.start(), 0) : null;
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      created.stop();
      session.current = null;
    };
  }, [owner]);

  useEffect(() => {
    session.current?.setLang(LOCALE_TAGS[locale]);
  }, [locale]);

  const open = owner && status !== "off";

  // Tecla V: prende y apaga (el player usa espacio, K, J, L, M, F, C y las flechas).
  useEffect(() => {
    if (!owner) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "v" && event.key !== "V") return;
      if (event.defaultPrevented || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey || isTextInput(event.target)) return;
      event.preventDefault();
      if (open) stop();
      else start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [owner, open, start, stop]);

  // Lo último que se entendió se va solo.
  useEffect(() => {
    if (!result) return;
    const timer = window.setTimeout(() => {
      setResult(null);
      setHeard("");
    }, RESULT_MS);
    return () => window.clearTimeout(timer);
  }, [result]);

  // Un parcial que nunca llegó a frase (el navegador cortó en el medio) tampoco queda colgado.
  useEffect(() => {
    if (!heard || result) return;
    const timer = window.setTimeout(() => setHeard(""), RESULT_MS * 2);
    return () => window.clearTimeout(timer);
  }, [heard, result]);

  useEffect(() => {
    if (!open) return;
    const read = () => setPlaying(isVideoPlaying());
    const first = window.setTimeout(read, 0);
    const timer = window.setInterval(read, PLAYING_POLL_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [open]);

  const wakeNeeded = requiresWakeWord(prefs.wakeWord, playing);
  const idleHint = wakeNeeded ? (prefs.wakeWord === "always" ? t.wakeAlways : t.wakeHint) : t.hint;
  const primary =
    result?.text ?? (heard ? `«${heard}»` : status === "starting" ? t.starting : t.listening);
  // Debajo del resultado queda lo que se oyó; si no hay nada, cómo seguir.
  const echo = Boolean(result && result.kind !== "miss" && result.kind !== "armed" && heard);
  const secondary = result?.kind === "miss" ? t.missedHint : echo ? `«${heard}»` : idleHint;

  return (
    <>
      {(!standalone || !controlsHidden) && (
        <FocusableButton
          focusKey="voice:toggle"
          remember={false}
          aria-pressed={open}
          aria-keyshortcuts="V"
          title={`${t.toggleLabel} · ${t.shortcut}`}
          data-voice-toggle
          onClick={() => (open ? stop() : start())}
          className={cn(
            "glass-strong pointer-events-auto flex h-12 items-center gap-2 rounded-full px-4 text-body font-medium text-text-primary shadow-glow-sm max-sm:px-3.5",
            "transition-transform duration-(--duration-fast) hover:[transform:scale(1.05)] active:[transform:scale(0.95)]",
            "data-[focused=true]:[transform:scale(1.08)] data-[focused=true]:ring-2 data-[focused=true]:ring-brand-teal",
            open && "bg-black/80 text-brand-teal ring-1 ring-brand-teal/60",
            standalone &&
              "fixed top-[max(1rem,env(safe-area-inset-top),var(--safe-y))] right-[max(1rem,var(--safe-x))] z-[80]",
          )}
        >
          {open ? (
            <MicOff aria-hidden className="size-5" />
          ) : (
            <Mic aria-hidden className="size-5" />
          )}
          <span className="max-sm:sr-only">{open ? t.off : t.on}</span>
        </FocusableButton>
      )}
      {/* Por encima de toda la app (player incluido). Solo existe con la voz prendida, así
          que nunca se renderiza en el servidor. No toma el foco: solo informa. */}
      {open &&
        target &&
        createPortal(
          <div
            data-gesture-ui
            data-voice-hud
            className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),0.75rem)] z-[160] flex justify-center px-4 tv:top-(--safe-y) desktop:top-20"
          >
            <motion.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={
                reduce ? { duration: 0.12 } : { type: "spring", stiffness: 380, damping: 32 }
              }
              className="glass pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-xl bg-black/70 py-2.5 pr-2 pl-4 shadow-glow-md tv:max-w-3xl"
            >
              <ListeningBars active={status === "listening"} reduce={reduce} />
              <div
                role="status"
                aria-live="polite"
                aria-label={t.hud}
                data-result={result?.kind ?? "idle"}
                className="flex min-w-0 flex-1 flex-col"
              >
                <p
                  // Lo que se va oyendo cambia varias veces por segundo: no se anuncia; el
                  // resultado sí.
                  aria-hidden={!result && Boolean(heard)}
                  className={cn(
                    "truncate text-body font-medium text-text-primary tv:text-lead",
                    result?.kind === "ok" && "text-brand-teal",
                    (result?.kind === "fail" || result?.kind === "wake") && "text-amber-300",
                  )}
                >
                  {primary}
                </p>
                <p aria-hidden={echo} className="line-clamp-2 text-caption text-text-secondary">
                  {secondary}
                </p>
              </div>
              <IconButton label={t.help} variant="ghost" size="sm" onClick={openHelp}>
                <CircleHelp aria-hidden />
              </IconButton>
              <IconButton label={t.stop} variant="ghost" size="sm" onClick={stop}>
                <X aria-hidden />
              </IconButton>
            </motion.div>
          </div>,
          target,
        )}
      <Sheet open={owner && helpOpen} onOpenChange={setHelpOpen}>
        <SheetContent
          title={t.helpTitle}
          description={t.helpIntro}
          side={tier === "mobile" ? "bottom" : "right"}
          // Por encima del player (que tapa los diálogos comunes).
          className="z-[180]"
        >
          <div data-voice-help className="flex flex-col gap-6 pb-4">
            {t.groups.map((group) => (
              <section key={group.title} className="flex flex-col gap-2">
                <h3 className="text-caption font-semibold tracking-wide text-brand-teal uppercase">
                  {group.title}
                </h3>
                <dl className="flex flex-col gap-2">
                  {group.items.map((item) => (
                    <div key={item.action} className="flex flex-col">
                      <dt className="text-body font-medium text-text-primary">{item.action}</dt>
                      <dd className="text-caption text-text-secondary">{item.say}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
            <section className="flex flex-col gap-2">
              <h3 className="text-caption font-semibold tracking-wide text-brand-teal uppercase">
                {t.wakeLabel}
              </h3>
              <SegmentedControl<WakeWordMode>
                label={t.wakeLabel}
                size="sm"
                value={prefs.wakeWord}
                defaultValue="playing"
                onValueChange={(wakeWord) => saveVoicePrefs({ wakeWord })}
                className="w-full [&>button]:flex-1"
                options={[
                  { value: "playing", label: t.wakeModes.playing },
                  { value: "always", label: t.wakeModes.always },
                  { value: "never", label: t.wakeModes.never },
                ]}
              />
              <p className="text-caption text-text-secondary">{t.wakeDescription}</p>
            </section>
            <p className="flex items-center gap-2 text-caption text-text-secondary">
              <Kbd>V</Kbd>
              {t.toggleLabel}
            </p>
            <p className="text-caption text-text-secondary">{t.privacy}</p>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

/** Indicador de escucha: cuatro barras que laten; quietas con movimiento reducido o al arrancar. */
function ListeningBars({ active, reduce }: { active: boolean; reduce: boolean }) {
  return (
    <span aria-hidden className="flex h-6 shrink-0 items-center gap-0.5">
      {[0, 1, 2, 3].map((bar) => (
        <motion.span
          key={bar}
          className={cn(
            "block h-full w-1 origin-center rounded-full",
            active ? "bg-brand-teal" : "bg-white/30",
          )}
          animate={
            active && !reduce
              ? { scaleY: [0.35, 1, 0.35] }
              : { scaleY: active ? [0.5, 0.9, 0.6, 0.8][bar] : 0.35 }
          }
          transition={
            active && !reduce
              ? { duration: 0.9, repeat: Infinity, ease: "easeInOut", delay: bar * 0.14 }
              : { duration: 0.12 }
          }
        />
      ))}
    </span>
  );
}
