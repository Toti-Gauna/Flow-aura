"use client";

import { Camera, Hand, Loader2, MousePointer2, Radar, ScanLine, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton, FocusContext, setFocus, useFocusable } from "@/components/tv";
import { SpatialNavigation } from "@/components/tv/spatial";
import { focusGlow } from "@/components/ui/focus";
import { remoteAction, useDeviceTier } from "@/lib/device";
import type { GestureMode, GestureView, Pose } from "@/lib/gestures";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { gestureCopy, stageLabel } from "./copy";
import { HandGlyph, poseShape } from "./hand-art";
import type { HandCameraStage } from "./hand-camera";
import { SensorView } from "./sensor-view";

const copy = defineCopy({
  es: {
    kicker: "Control por gestos",
    close: "Cerrar",
    title: "Así te ve el sensor",
    text: "La cámara te busca la cara y las manos, como el sensor de una consola, y te dice cómo ubicarte. Todo corre en este dispositivo: la imagen no se guarda ni se envía.",
    modeLabel: "Cómo usar las manos",
    focus: "Foco",
    focusText: "Saltás de un elemento al otro.",
    pointer: "Puntero",
    pointerText: "La mano mueve un cursor; la pinza hace clic y arrastra.",
    viewLabel: "Qué mostrar en el panel",
    sensor: "Sensor",
    sensorText: "La cámara en infrarrojo.",
    camera: "Cámara",
    cameraText: "La imagen tal cual.",
    hand: "Mano",
    handText: "Solo el dibujo.",
    tutorial: "Ver cómo se usa",
    skip: "Ya sé usarlo",
  },
  en: {
    kicker: "Gesture control",
    close: "Close",
    title: "How the sensor sees you",
    text: "The camera looks for your face and hands, like a console sensor, and tells you where to stand. Everything runs on this device: the image is never stored or sent.",
    modeLabel: "How to use your hands",
    focus: "Focus",
    focusText: "Jump from one item to the next.",
    pointer: "Pointer",
    pointerText: "Your hand moves a cursor; a pinch clicks and drags.",
    viewLabel: "What the panel shows",
    sensor: "Sensor",
    sensorText: "The camera in infrared.",
    camera: "Camera",
    cameraText: "The image as it is.",
    hand: "Hand",
    handText: "Just the drawing.",
    tutorial: "See how it works",
    skip: "I know how",
  },
});

const TUTORIAL_KEY = "gesture-welcome:tutorial";

export interface GestureWelcomeProps {
  /** La cámara todavía arranca: qué está haciendo. */
  loading: HandCameraStage | null;
  hands: number;
  pose: Pose;
  mode: GestureMode;
  view: GestureView;
  reduce: boolean;
  onMode: (mode: GestureMode) => void;
  onView: (view: GestureView) => void;
  onTutorial: () => void;
  onClose: () => void;
}

/**
 * La primera vez que se prenden los gestos: la cámara a pantalla completa con las manos
 * dibujadas encima ("así te ve la cámara"), para elegir cómo usarlas (foco o puntero) y qué
 * mostrar en el panel (la cámara con la mano o solo la mano), y entrar al tutorial. La
 * imagen no sale del dispositivo: el reconocimiento corre en el navegador.
 */
export function GestureWelcome({
  loading,
  hands,
  pose,
  mode,
  view,
  reduce,
  onMode,
  onView,
  onTutorial,
  onClose,
}: GestureWelcomeProps) {
  const titleId = useId();
  const textId = useId();
  const tv = useDeviceTier() === "tv";
  const locale = useLocale();
  const t = copy[locale];
  const g = gestureCopy[locale];
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: boundaryRef, focusKey } = useFocusable<HTMLDivElement>({
    focusKey: "gesture-welcome",
    focusable: tv,
    isFocusBoundary: true,
    trackChildren: false,
  });

  // Modal: la página de atrás no se mueve, el foco entra y vuelve al cerrar.
  useEffect(() => {
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousKey = tv ? SpatialNavigation.getCurrentFocusKey() : null;
    if (tv) void setFocus(TUTORIAL_KEY);
    else sectionRef.current?.focus({ preventScroll: true });
    return () => {
      root.style.overflow = overflow;
      if (previousKey) void setFocus(previousKey);
      else previous?.focus({ preventScroll: true });
    };
  }, [tv]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || remoteAction(event) !== "back") return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const seen = loading
    ? stageLabel(loading, locale)
    : hands === 0
      ? g.showHand
      : hands === 2
        ? g.seeTwo
        : g.see(g.pose[pose]);

  return (
    <motion.section
      ref={sectionRef}
      data-gesture-ui
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={textId}
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0.12 : 0.28 }}
      className="fixed inset-0 z-[150] flex flex-col overflow-y-auto bg-[#030809] text-text-primary outline-none"
    >
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(70%_55%_at_50%_30%,rgb(0_221_179/0.16),transparent_70%),radial-gradient(45%_40%_at_85%_100%,rgb(123_92_255/0.14),transparent_70%)]"
      />
      <FocusContext.Provider value={focusKey}>
        <div
          ref={boundaryRef}
          className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-[max(1.25rem,var(--safe-x))] pt-[max(1rem,env(safe-area-inset-top),var(--safe-y))] pb-[max(1.25rem,env(safe-area-inset-bottom),var(--safe-y))]"
        >
          <header className="flex items-center gap-4">
            <p className="text-caption font-semibold tracking-[0.18em] text-brand-teal uppercase">
              {t.kicker}
            </p>
            <FocusableButton
              focusKey="gesture-welcome:close"
              remember={false}
              onClick={onClose}
              aria-label={t.close}
              className={cn(
                "ml-auto grid size-11 place-items-center rounded-full text-text-secondary transition-colors hover:bg-white/10 hover:text-text-primary",
                focusGlow,
              )}
            >
              <X aria-hidden className="size-6" />
            </FocusableButton>
          </header>

          <div className="grid flex-1 items-center gap-6 tv:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] desktop:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <SensorView className="aspect-[4/3] w-full rounded-3xl shadow-[0_0_60px_rgb(0_221_179/0.18)] ring-1 ring-brand-teal/30">
              {loading && (
                <div
                  role="status"
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 px-8 text-body text-text-secondary"
                >
                  <span className="flex items-center gap-2">
                    <Loader2 aria-hidden className="size-5 animate-spin text-brand-teal" />
                    {stageLabel(loading, locale)}
                  </span>
                  {loading.stage === "model" && loading.progress !== null && (
                    <span
                      aria-hidden
                      className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/10"
                    >
                      <span
                        className="block h-full rounded-full bg-linear-to-r from-brand-teal to-brand-cyan"
                        style={{ width: `${Math.round(loading.progress * 100)}%` }}
                      />
                    </span>
                  )}
                </div>
              )}
              {!loading && (
                <span
                  role="status"
                  className={cn(
                    "absolute top-3 right-3 inline-flex h-10 items-center gap-2 rounded-full px-4 text-body font-medium backdrop-blur",
                    hands === 0
                      ? "bg-black/60 text-amber-200 ring-1 ring-amber-300/25"
                      : "bg-black/60 text-brand-teal ring-1 ring-brand-teal/40",
                  )}
                >
                  {hands === 0 ? (
                    <span aria-hidden className="size-2.5 rounded-full bg-amber-300" />
                  ) : (
                    <span aria-hidden className="h-6">
                      <HandGlyph shape={poseShape(pose)} />
                    </span>
                  )}
                  {seen}
                </span>
              )}
            </SensorView>

            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <h2 id={titleId} className="font-display text-headline font-semibold text-balance">
                  {t.title}
                </h2>
                <p id={textId} className="text-lead text-pretty text-text-secondary">
                  {t.text}
                </p>
              </div>

              <Choice
                label={t.modeLabel}
                value={mode}
                onChange={onMode}
                options={[
                  {
                    value: "focus",
                    icon: <ScanLine aria-hidden className="size-5" />,
                    title: t.focus,
                    text: t.focusText,
                  },
                  {
                    value: "pointer",
                    icon: <MousePointer2 aria-hidden className="size-5" />,
                    title: t.pointer,
                    text: t.pointerText,
                  },
                ]}
              />
              <Choice
                label={t.viewLabel}
                value={view}
                onChange={onView}
                options={[
                  {
                    value: "sensor",
                    icon: <Radar aria-hidden className="size-5" />,
                    title: t.sensor,
                    text: t.sensorText,
                  },
                  {
                    value: "camera",
                    icon: <Camera aria-hidden className="size-5" />,
                    title: t.camera,
                    text: t.cameraText,
                  },
                  {
                    value: "hand",
                    icon: <Hand aria-hidden className="size-5" />,
                    title: t.hand,
                    text: t.handText,
                  },
                ]}
              />

              <div className="flex flex-wrap gap-3 pt-1">
                <FocusableButton
                  focusKey={TUTORIAL_KEY}
                  remember={false}
                  onClick={onTutorial}
                  disabled={loading !== null}
                  className={cn(
                    "inline-flex min-h-12 items-center rounded-full bg-brand-teal px-7 text-body font-semibold text-black shadow-[0_0_28px_rgb(0_221_179/0.45)] transition-transform duration-(--duration-fast) hover:[transform:scale(1.03)] active:[transform:scale(0.95)] disabled:opacity-50",
                    focusGlow,
                  )}
                >
                  {t.tutorial}
                </FocusableButton>
                <FocusableButton
                  focusKey="gesture-welcome:skip"
                  remember={false}
                  onClick={onClose}
                  className={cn(
                    "inline-flex min-h-12 items-center rounded-full px-7 text-body font-semibold text-text-secondary ring-1 ring-white/15 transition-colors hover:bg-white/8 hover:text-text-primary",
                    focusGlow,
                  )}
                >
                  {t.skip}
                </FocusableButton>
              </div>
            </div>
          </div>
        </div>
      </FocusContext.Provider>
    </motion.section>
  );
}

interface ChoiceOption<T extends string> {
  value: T;
  icon: ReactNode;
  title: string;
  text: string;
}

/** Dos opciones como tarjetas (se eligen con el control remoto en la TV). */
function Choice<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly ChoiceOption<T>[];
}) {
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-2">
      <p id={labelId} className="text-caption font-semibold text-text-secondary">
        {label}
      </p>
      <div className={cn("grid gap-2", options.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <FocusableButton
              key={option.value}
              remember={false}
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={cn(
                "flex flex-col items-start gap-1 rounded-2xl p-3 text-left ring-1 transition-colors",
                selected
                  ? "bg-brand-teal/12 text-text-primary ring-brand-teal/60"
                  : "bg-white/[0.03] text-text-secondary ring-white/10 hover:bg-white/[0.06]",
                focusGlow,
              )}
            >
              <span className="flex items-center gap-2 text-body font-semibold text-text-primary">
                <span className={selected ? "text-brand-teal" : undefined}>{option.icon}</span>
                {option.title}
              </span>
              <span className="text-caption">{option.text}</span>
            </FocusableButton>
          );
        })}
      </div>
    </div>
  );
}
