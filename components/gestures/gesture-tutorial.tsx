"use client";

import { Check, Gamepad2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { SceneBoundary, useSceneMode } from "@/components/three";
import { FocusableButton, FocusContext, setFocus, useFocusable } from "@/components/tv";
import { SpatialNavigation } from "@/components/tv/spatial";
import { focusGlow } from "@/components/ui/focus";
import { remoteAction, useDeviceTier } from "@/lib/device";
import {
  MIN_TILT,
  type CalibrationStep,
  type CalibrationView,
  type Pose,
  type SwipeThresholds,
} from "@/lib/gestures";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { CatchGameView } from "./catch-game-view";
import { gestureCopy } from "./copy";
import type { FaceFrame } from "./face-tracker";
import { GestureDemo, HandGlyph, poseShape, type DemoKind } from "./hand-art";
import { TiltDemo } from "./hand-side";
import type { StageStep } from "./llama-stage";
import { SensorView } from "./sensor-view";

const LlamaStage = lazy(() => import("./llama-stage"));

type StepText = Record<CalibrationStep | "done", { title: string; text: string }>;
interface GuideItem {
  kind: DemoKind;
  title: string;
  text: string;
}

const copy = defineCopy({
  es: {
    steps: {
      hand: {
        title: "Mostrá la mano",
        text: "Poné la mano abierta frente a la cámara, con la palma hacia la pantalla, y dejala quieta un momento.",
      },
      right: {
        title: "Deslizá a la derecha",
        text: "Con la mano abierta, movela hacia tu derecha, como pasando una página.",
      },
      left: {
        title: "Deslizá a la izquierda",
        text: "Ahora hacia tu izquierda. Con un movimiento corto y decidido alcanza.",
      },
      "tilt-down": {
        title: "Bajá las puntas de la mano",
        text: "Con la palma hacia la pantalla, inclinala un poco hacia adelante, solo con la muñeca: así se baja. Si la dejás inclinada, sigue bajando.",
      },
      "tilt-up": {
        title: "Ahora subí las puntas",
        text: "Al revés: llevá las puntas hacia vos, como si la palma mirara al techo. Así se sube.",
      },
      pinch: {
        title: "Hacé la pinza",
        text: "Juntá la punta del pulgar con la del índice: así se elige lo que está marcado.",
      },
      fist: {
        title: "Cerrá el puño y sostenelo",
        text: "Cerralo y dejalo quieto un segundo: es «volver». Si cerrás la mano al pasar, no pasa nada.",
      },
      sections: {
        title: "Dos manos: cambiar de sección",
        text: "Mostrá las dos manos abiertas y deslizalas juntas hacia un costado. Es opcional.",
      },
      done: {
        title: "¡Listo!",
        text: "Los gestos quedaron ajustados a tu movimiento. Esta es la guía; la volvés a ver desde el panel.",
      },
    } satisfies StepText,
    /** La guía del final: todos los gestos, cada uno con su demostración. */
    guide: [
      { kind: "right", title: "A los costados", text: "Mano abierta o índice: deslizala." },
      {
        kind: "tilt",
        title: "Bajar y subir",
        text: "Inclinala: las puntas hacia la pantalla bajan; hacia vos, suben.",
      },
      { kind: "pinch", title: "Elegir", text: "Pinza: juntá el pulgar con el índice." },
      { kind: "fist", title: "Volver", text: "Puño quieto un segundo." },
      { kind: "sections", title: "Cambiar de sección", text: "Dos manos abiertas, al costado." },
    ] satisfies readonly GuideItem[],
    noHand: "No veo tu mano",
    swipe: "Al costado alcanza con mover la mano un",
    swipeTail: "del cuadro de la cámara; para bajar y subir, con inclinarla unos",
    start: "Empezar",
    finish: "Terminar sin este",
    skip: "Saltear",
    kicker: "Calibrar gestos",
    complete: "Completo",
    step: (index: number, total: number): string => `Paso ${index} de ${total}`,
    close: "Cerrar el tutorial",
    stepsLabel: "Pasos",
    you: "Vos",
    nice: "¡Bien!",
    doThis: "Hacé esto",
    sensor: "Así te ve el sensor",
    avatar: "Sos la llama: mové la cabeza y las manos",
    play: "Jugar: atrapá el aura",
    gameKicker: "Minijuego",
  },
  en: {
    steps: {
      hand: {
        title: "Show your hand",
        text: "Hold your open hand in front of the camera, palm facing the screen, and keep it still for a moment.",
      },
      right: {
        title: "Swipe right",
        text: "With your hand open, move it to your right, like turning a page.",
      },
      left: {
        title: "Swipe left",
        text: "Now to your left. A short, decisive movement is enough.",
      },
      "tilt-down": {
        title: "Tip your fingers down",
        text: "Palm facing the screen, tilt it slightly forward, just from the wrist: that scrolls down. Keep it tilted and it keeps scrolling.",
      },
      "tilt-up": {
        title: "Now tip them up",
        text: "The other way: bring your fingertips toward you, as if your palm faced the ceiling. That scrolls up.",
      },
      pinch: {
        title: "Pinch",
        text: "Touch the tip of your thumb to the tip of your index finger: that picks the highlighted item.",
      },
      fist: {
        title: "Make a fist and hold it",
        text: "Close it and keep it still for a second: that's “back”. Closing your hand in passing does nothing.",
      },
      sections: {
        title: "Two hands: change section",
        text: "Show both open hands and swipe them together to one side. This one is optional.",
      },
      done: {
        title: "All set!",
        text: "Gestures are now tuned to how you move. This is the guide; you can open it again from the panel.",
      },
    },
    guide: [
      { kind: "right", title: "Sideways", text: "Open hand or index finger: swipe it." },
      {
        kind: "tilt",
        title: "Down and up",
        text: "Tilt it: fingertips toward the screen go down; toward you, up.",
      },
      { kind: "pinch", title: "Pick", text: "Pinch: touch your thumb to your index finger." },
      { kind: "fist", title: "Back", text: "Hold a fist still for a second." },
      { kind: "sections", title: "Change section", text: "Two open hands, to the side." },
    ],
    noHand: "I can't see your hand",
    swipe: "To the side, moving your hand",
    swipeTail: "of the camera frame is enough; to scroll, tilting it about",
    start: "Start",
    finish: "Finish without this one",
    skip: "Skip",
    kicker: "Calibrate gestures",
    complete: "Complete",
    step: (index, total) => `Step ${index} of ${total}`,
    close: "Close the tutorial",
    stepsLabel: "Steps",
    you: "You",
    nice: "Nice!",
    doThis: "Do this",
    sensor: "How the sensor sees you",
    avatar: "You're the llama: move your head and hands",
    play: "Play: catch the aura",
    gameKicker: "Minigame",
  },
});

const ACTION_KEY = "gesture-tutorial:action";
const CLOSE_KEY = "gesture-tutorial:close";

const FOOTER = "mx-auto flex w-full max-w-4xl flex-col gap-3 px-[max(1.25rem,var(--safe-x))]";
const FOOTER_BOTTOM = "pb-[max(1.25rem,env(safe-area-inset-bottom),var(--safe-y))]";

export interface GestureTutorialProps {
  view: CalibrationView;
  /** Escenario de la demostración: ahí se dibuja la mano de quien usa la app. */
  stageRef: RefObject<HTMLDivElement | null>;
  /** Umbrales resultantes (en el final). */
  result: SwipeThresholds | null;
  reduce: boolean;
  onSkip: () => void;
  onClose: () => void;
}

/**
 * Tutorial y calibración de los gestos, a pantalla completa. Cada paso muestra la mano
 * dibujada haciendo el gesto y se completa haciéndolo de verdad (o se saltea); los
 * deslizamientos miden cuánto mueve la mano cada persona y el tutorial aprende cómo hace
 * cada pose. Arriba a la izquierda queda la cámara como la ve el sensor (infrarrojo, con la
 * cara y las manos marcadas).
 *
 * Donde hay 3D, quien usa la app aparece como una llama que copia su cabeza, con sus manos
 * en 3D, y la demostración pasa a un recuadro ("Hacé esto"). Sin 3D (o con movimiento
 * reducido) queda la demostración grande con la mano dibujada donde la cámara la ve. Al
 * final queda la guía con todos los gestos y un minijuego para practicar el puntero.
 *
 * En TV se maneja con el control: el foco queda encerrado en el tutorial y Back lo cierra.
 */
export function GestureTutorial({
  view,
  stageRef,
  result,
  reduce,
  onSkip,
  onClose,
}: GestureTutorialProps) {
  const titleId = useId();
  const textId = useId();
  const tv = useDeviceTier() === "tv";
  const locale = useLocale();
  const t = copy[locale];
  const g = gestureCopy[locale];
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: boundaryRef, focusKey } = useFocusable<HTMLDivElement>({
    focusKey: "gesture-tutorial",
    focusable: tv,
    isFocusBoundary: true,
    trackChildren: false,
  });
  const { step } = view;
  const stepText = t.steps[step];
  const done = step === "done";
  const [playing, setPlaying] = useState(false);
  // 3D: la versión 2D es la base y la escena aparece encima cuando cargó.
  const sceneMode = useSceneMode("key");
  const [sceneFailed, setSceneFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const show3d = sceneMode === "3d" && !sceneFailed;
  const scene3d = show3d && sceneReady;
  const face = useRef<FaceFrame | null>(null);
  const onFace = useCallback((frame: FaceFrame) => {
    face.current = frame;
  }, []);
  // En el juego, la llama festeja cada aura atrapada.
  const [caught, setCaught] = useState(false);
  const caughtTimer = useRef(0);
  const onCatch = useCallback(() => {
    setCaught(true);
    window.clearTimeout(caughtTimer.current);
    caughtTimer.current = window.setTimeout(() => setCaught(false), 450);
  }, []);
  useEffect(() => () => window.clearTimeout(caughtTimer.current), []);

  const scene = (stageStep: StageStep, celebrating: boolean): ReactNode =>
    show3d && (
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 [mask-image:linear-gradient(black_82%,transparent)] transition-opacity duration-700",
          sceneReady ? "opacity-100" : "opacity-0",
        )}
      >
        <SceneBoundary onError={() => setSceneFailed(true)}>
          <Suspense fallback={null}>
            <LlamaStage
              step={stageStep}
              progress={view.progress}
              celebrating={celebrating}
              tilt={view.tilt}
              face={face}
              pose={view.pose}
              onReady={() => setSceneReady(true)}
            />
          </Suspense>
        </SceneBoundary>
      </div>
    );
  const seen = view.hands === 0 ? t.noHand : view.hands === 2 ? g.seeTwo : g.see(g.pose[view.pose]);

  // Modal: la página de atrás no se mueve, el foco entra al tutorial y vuelve al cerrar.
  useEffect(() => {
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousKey = tv ? SpatialNavigation.getCurrentFocusKey() : null;
    if (tv) void setFocus(ACTION_KEY);
    else sectionRef.current?.focus({ preventScroll: true });
    return () => {
      root.style.overflow = overflow;
      if (previousKey) void setFocus(previousKey);
      else previous?.focus({ preventScroll: true });
    };
  }, [tv]);

  // Escape y Back (también del control remoto) cierran.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || remoteAction(event) !== "back") return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  // En la TV el botón principal cambia de lugar al llegar a la guía: el foco lo sigue.
  useEffect(() => {
    if (tv && done && !playing) void setFocus(ACTION_KEY);
  }, [tv, done, playing]);

  const heading = (
    <motion.div
      key={step}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="flex flex-col gap-2"
    >
      <h2
        id={titleId}
        className="flex items-center gap-3 font-display text-headline font-semibold text-balance"
      >
        {done && (
          <span className="grid size-[1.1em] shrink-0 place-items-center rounded-full bg-brand-teal text-black shadow-[0_0_32px_rgb(0_221_179/0.55)]">
            <Check aria-hidden className="size-[0.7em]" strokeWidth={3} />
          </span>
        )}
        {stepText.title}
      </h2>
      <p id={textId} className="max-w-2xl text-lead text-pretty text-text-secondary">
        {stepText.text}
      </p>
      {done && result && (
        <p className="text-body text-text-secondary">
          {t.swipe}{" "}
          <strong className="text-text-primary">{Math.round(result.swipeX * 100)} %</strong>{" "}
          {t.swipeTail} <strong className="text-text-primary">{Math.round(result.tilt)}°</strong>.
        </p>
      )}
    </motion.div>
  );

  const actions = (
    <div className="flex flex-wrap items-center gap-3">
      {!done && (
        <span
          role="status"
          className={cn(
            "inline-flex h-11 items-center gap-2 rounded-full px-4 text-body font-medium",
            view.hands === 0
              ? "bg-amber-400/10 text-amber-200 ring-1 ring-amber-300/25"
              : "bg-brand-teal/10 text-brand-teal ring-1 ring-brand-teal/30",
          )}
        >
          {view.hands === 0 ? (
            <span aria-hidden className="size-2.5 rounded-full bg-amber-300" />
          ) : (
            <span aria-hidden className="h-6">
              <HandGlyph shape={poseShape(view.pose)} />
            </span>
          )}
          {seen}
        </span>
      )}
      {done && (
        <FocusableButton
          focusKey="gesture-tutorial:play"
          remember={false}
          onClick={() => setPlaying(true)}
          className={cn(
            "ml-auto inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-body font-semibold text-text-primary ring-1 ring-white/20 transition-colors hover:bg-white/10",
            focusGlow,
          )}
        >
          <Gamepad2 aria-hidden className="size-5 text-brand-teal" />
          {t.play}
        </FocusableButton>
      )}
      <FocusableButton
        focusKey={ACTION_KEY}
        remember={false}
        onClick={done ? onClose : onSkip}
        className={cn(
          !done && "ml-auto",
          "inline-flex min-h-12 items-center rounded-full px-7 text-body font-semibold transition-[transform,background-color,color] duration-(--duration-fast)",
          done
            ? "bg-brand-teal text-black shadow-[0_0_28px_rgb(0_221_179/0.45)] hover:[transform:scale(1.03)] active:[transform:scale(0.95)]"
            : "text-text-secondary ring-1 ring-white/15 hover:bg-white/8 hover:text-text-primary focus-visible:text-text-primary",
          focusGlow,
          "tv:focus-visible:[transform:scale(1.06)]",
        )}
      >
        {done ? t.start : step === "sections" ? t.finish : t.skip}
      </FocusableButton>
    </div>
  );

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
      className="fixed inset-0 z-[150] flex flex-col overflow-hidden bg-[#030809] text-text-primary outline-none"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_55%_at_50%_42%,rgb(0_221_179/0.16),transparent_70%),radial-gradient(45%_40%_at_85%_100%,rgb(123_92_255/0.14),transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgb(0_221_179/0.05)_1px,transparent_1px),linear-gradient(90deg,rgb(0_221_179/0.05)_1px,transparent_1px)] [mask-image:radial-gradient(80%_70%_at_50%_45%,black,transparent)] [background-size:56px_56px] opacity-60"
      />

      <FocusContext.Provider value={focusKey}>
        <div ref={boundaryRef} className="relative flex min-h-0 flex-1 flex-col">
          <header className="flex items-center gap-4 px-[max(1.25rem,var(--safe-x))] pt-[max(1rem,env(safe-area-inset-top),var(--safe-y))]">
            <p className="text-caption font-semibold tracking-[0.18em] text-brand-teal uppercase">
              {playing ? t.gameKicker : t.kicker}
            </p>
            {!playing && (
              <p className="text-caption text-text-secondary tabular-nums">
                {done ? t.complete : t.step(view.index + 1, view.total)}
              </p>
            )}
            <FocusableButton
              focusKey={CLOSE_KEY}
              remember={false}
              onClick={onClose}
              aria-label={t.close}
              className={cn(
                "ml-auto grid size-11 place-items-center rounded-full text-text-secondary transition-colors hover:bg-white/10 hover:text-text-primary focus-visible:bg-white/10 focus-visible:text-text-primary",
                focusGlow,
              )}
            >
              <X aria-hidden className="size-6" />
            </FocusableButton>
          </header>

          <ol
            aria-label={t.stepsLabel}
            className="mt-3 flex gap-1.5 px-[max(1.25rem,var(--safe-x))]"
          >
            {Array.from({ length: view.total }, (_, i) => (
              <li
                key={i}
                aria-current={i === view.index && !done ? "step" : undefined}
                className={cn(
                  "h-1 flex-1 rounded-full transition-colors duration-300",
                  i < view.index || done
                    ? "bg-brand-teal"
                    : i === view.index
                      ? "bg-brand-teal/45"
                      : "bg-white/12",
                )}
              />
            ))}
          </ol>

          {playing ? (
            <CatchGameView
              reduce={reduce}
              onCatch={onCatch}
              onExit={onClose}
              backdrop={scene("game", caught)}
            />
          ) : done ? (
            // La guía y el texto se desplazan en un celular chico; "Empezar" queda pegado abajo,
            // siempre a la vista (y dentro de la zona: se llega a él y se recorre con teclado).
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              <Guide reduce={reduce} />
              <div className={cn(FOOTER, "pb-2")}>{heading}</div>
              <div className="sticky bottom-0 bg-linear-to-t from-[#030809] from-60% to-transparent">
                <footer className={cn(FOOTER, FOOTER_BOTTOM, "pt-4")}>{actions}</footer>
              </div>
            </div>
          ) : (
            <>
              <Stage
                stageRef={stageRef}
                step={step}
                progress={view.progress}
                celebrating={view.celebrating}
                pose={view.pose}
                hands={view.hands}
                tilt={view.tilt}
                reduce={reduce}
                scene={scene(step, view.celebrating !== null)}
                scene3d={scene3d}
                onFace={onFace}
              />
              <footer className={cn(FOOTER, FOOTER_BOTTOM, "pt-2")}>
                {heading}
                {actions}
              </footer>
            </>
          )}
        </div>
      </FocusContext.Provider>
    </motion.section>
  );
}

/** Tamaño de la mano de la demostración a pantalla completa. */
const STAGE_VARS = {
  "--hand": "min(34vh, 52vw)",
  "--arrow": "clamp(2.25rem, 7vmin, 5rem)",
} as CSSProperties;

interface StageProps {
  stageRef: RefObject<HTMLDivElement | null>;
  step: CalibrationStep;
  progress: number;
  celebrating: CalibrationStep | null;
  pose: Pose;
  hands: number;
  tilt: number;
  reduce: boolean;
  /** La escena 3D de fondo (la llama), si el dispositivo la soporta. */
  scene: ReactNode;
  /** La escena ya se ve: la demostración pasa a un recuadro. */
  scene3d: boolean;
  onFace: (frame: FaceFrame) => void;
}

/** La demostración en un recuadro, cuando el escenario es la escena 3D. */
const PIP_VARS = { "--hand": "56%", "--arrow": "1.5rem" } as CSSProperties;

/**
 * El escenario de un paso: la llama en 3D (o la demostración grande), la cámara como la ve
 * el sensor, la mano de quien usa la app y el festejo.
 */
function Stage({
  stageRef,
  step,
  progress,
  celebrating,
  pose,
  hands,
  tilt,
  reduce,
  scene,
  scene3d,
  onFace,
}: StageProps) {
  const t = copy[useLocale()];
  const held = step === "hand" || step === "fist";
  const tilting = step === "tilt-down" || step === "tilt-up";
  return (
    <div
      ref={stageRef}
      data-scene={scene3d ? "3d" : "2d"}
      className="relative min-h-0 flex-1 overflow-hidden"
      style={STAGE_VARS}
    >
      {scene}

      {/* La cámara como la ve el sensor: infrarrojo, con la cara y las manos marcadas. */}
      <figure className="absolute top-3 left-[max(1.25rem,var(--safe-x))] z-10 m-0 flex w-[clamp(7.5rem,24vmin,17rem)] flex-col gap-1.5">
        <SensorView
          hud={false}
          onFace={onFace}
          className="aspect-[4/3] w-full rounded-2xl shadow-[0_0_32px_rgb(0_221_179/0.2)] ring-1 ring-brand-teal/35"
        />
        <figcaption className="text-[0.6875rem] font-semibold tracking-[0.14em] text-brand-teal/90 uppercase">
          {scene3d ? t.avatar : t.sensor}
        </figcaption>
      </figure>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          aria-hidden
          className={
            scene3d
              ? "glass absolute right-[max(1.25rem,var(--safe-x))] bottom-2 z-10 aspect-[4/3] w-[clamp(8.5rem,30vmin,20rem)] overflow-hidden rounded-2xl"
              : "absolute inset-0"
          }
          style={scene3d ? PIP_VARS : undefined}
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
        >
          {tilting ? (
            // Inclinar se ve de costado: la mano dibujada copia la inclinación de la tuya.
            <TiltDemo
              kind={step === "tilt-down" ? "down" : "up"}
              reduce={reduce}
              live={hands > 0 ? { delta: tilt, reach: MIN_TILT } : null}
            />
          ) : (
            <GestureDemo kind={step} reduce={reduce} progress={held ? progress : undefined} />
          )}
          {scene3d && (
            <span className="absolute top-2 left-3 text-[0.6875rem] font-semibold tracking-[0.14em] text-white/70 uppercase">
              {t.doThis}
            </span>
          )}
        </motion.div>
      </AnimatePresence>

      {/* La mano de quien usa la app: la mueve placeGhosts en cada cuadro (de costado, en
          los pasos de inclinar, la dibuja la demostración). */}
      {(tilting || scene3d ? [] : [0, 1]).map((i) => (
        <div
          key={i}
          data-ghost
          aria-hidden
          className="pointer-events-none absolute opacity-0 transition-[opacity,left,top] duration-100 ease-linear data-[mirrored=true]:[&_svg]:[transform:scaleX(-1)]"
          style={{ left: "50%", top: "50%", height: "calc(var(--hand) * 0.5)" }}
        >
          <div
            className="flex h-full flex-col items-center gap-1"
            style={{ transform: "translate(-50%, -50%)" }}
          >
            <HandGlyph shape={poseShape(pose)} tone="muted" className="min-h-0 flex-1" />
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.6875rem] font-semibold tracking-wide text-white/75 uppercase">
              {t.you}
            </span>
          </div>
        </div>
      ))}

      <AnimatePresence>
        {celebrating && (
          <motion.div
            key={celebrating}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className={cn(
              "absolute inset-0 z-20 grid place-items-center",
              // Con la llama festejando no se tapa la escena.
              scene3d ? "bg-[#030809]/25" : "bg-[#030809]/70 backdrop-blur-sm",
            )}
          >
            <motion.span
              initial={reduce ? false : { scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 16 }}
              className="flex flex-col items-center gap-3"
            >
              <span className="grid size-28 place-items-center rounded-full bg-brand-teal text-black shadow-[0_0_64px_rgb(0_221_179/0.6)]">
                <Check aria-hidden className="size-16" strokeWidth={3} />
              </span>
              <span className="font-display text-title font-semibold">{t.nice}</span>
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const CARD_VARS = { "--hand": "58%", "--arrow": "1.75rem" } as CSSProperties;

/** La guía del final, con todos los gestos animados. */
function Guide({ reduce }: { reduce: boolean }) {
  const guide = copy[useLocale()].guide;
  return (
    // `my-auto` (y no `items-center`) centra sin dejar fuera de alcance lo que no entra.
    <div className="relative flex flex-1 flex-col px-[max(1.25rem,var(--safe-x))] py-3">
      <ul className="mx-auto my-auto grid w-full max-w-6xl grid-cols-2 gap-x-3 gap-y-4 tv:grid-cols-5 tv:gap-6 desktop:grid-cols-5">
        {guide.map(({ kind, title, text }, i) => (
          <motion.li
            key={kind}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduce ? 0 : 0.06 * i, duration: 0.3 }}
            className="flex flex-col gap-1.5"
          >
            <div
              aria-hidden
              className="relative h-[clamp(5.5rem,15vh,15rem)] overflow-hidden rounded-2xl bg-white/[0.03] ring-1 ring-white/8 tv:h-[clamp(8rem,26vh,16rem)] desktop:h-[clamp(8rem,24vh,15rem)]"
              style={CARD_VARS}
            >
              <GestureDemo kind={kind} reduce={reduce} />
            </div>
            <p className="font-display text-lead leading-tight font-semibold">{title}</p>
            <p className="text-caption text-text-secondary">{text}</p>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
