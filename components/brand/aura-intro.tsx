"use client";

import { AnimatePresence, motion } from "motion/react";
import { lazy, Suspense, useEffect, useId, useState, useSyncExternalStore } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { SceneBoundary, useSceneMode } from "@/components/three";
import { INTRO_STORAGE_KEY, INTRO_TIMING, type IntroPlan } from "@/lib/brand/intro";
import { easing } from "@/lib/motion/tokens";
import { playSound, unlockSound } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";

import { AURA_GRADIENT, AURA_LOGO, FLOW_INK } from "./aura-logo";

const FLOW = Object.values(AURA_LOGO.flow.strokes);
const AURA = Object.values(AURA_LOGO.strokes);
const { ring, stroke, flow } = AURA_LOGO;

const ease = easing.emphasized;

const IntroParticles = lazy(() => import("@/components/three/intro-particles"));

/** Cuándo arrancó la intro: la escena 3D lo lee en cada cuadro para ir sincronizada. */
const introClock = { start: 0 };
const introElapsed = () => (performance.now() - introClock.start) / 1000;

const subscribeNothing = () => () => {};
/** La decisión del script de arranque; el servidor (y la hidratación) asumen que corre. */
const readIntro = () => document.documentElement.dataset.intro ?? "skip";
const serverIntro = () => "play";
const readKind = (): IntroPlan => {
  const kind = document.documentElement.dataset.introKind;
  return kind === "short" || kind === "still" || kind === "skip" ? kind : "full";
};
const serverKind = (): IntroPlan => "full";

/**
 * Libera el scroll de la página. Mientras corre la intro, el CSS (`html[data-intro="play"]`)
 * lo bloquea reservando el espacio de la barra (`scrollbar-gutter: stable`), así que al
 * soltarlo nada se mueve. Si la página es corta y no va a tener barra, esa reserva se quita
 * cuando la capa todavía tapa todo: tampoco se ve un salto.
 */
function settleScrollbarGutter() {
  const root = document.documentElement;
  if (root.scrollHeight <= root.clientHeight) root.style.scrollbarGutter = "auto";
}

function releaseScroll() {
  const root = document.documentElement;
  root.dataset.intro = "done";
  root.style.scrollbarGutter = "";
}

/**
 * Pantalla de carga de marca. Aparece en CADA carga completa de la página (también al
 * recargar): entera la primera vez de la sesión (~2,4 s) y corta después (~1,1 s). El
 * wordmark "flow aura" se escribe trazo por trazo, el play salta y un barrido de luz lo
 * recorre antes de abrirse hacia la app. Mientras está visible, la página de atrás no se
 * puede scrollear. Cualquier tecla, toque o "Saltar" la corta. El script de arranque
 * (`introBootScript`) decide antes del primer pintado cuál corre: con movimiento reducido,
 * el logo quieto con un fundido; en tests (o con `flow-aura:intro = "off"`), ninguna.
 */
export function AuraIntro() {
  const id = useId().replace(/:/g, "");
  const intro = useSyncExternalStore(subscribeNothing, readIntro, serverIntro);
  const kind = useSyncExternalStore(subscribeNothing, readKind, serverKind);
  const [finished, setFinished] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [skipped, setSkipped] = useState(false);
  const scene = useSceneMode("extra");
  const locale = useLocale();
  const [sceneReady, setSceneReady] = useState(false);

  const plan = kind === "skip" ? "full" : kind;
  const timing = INTRO_TIMING[plan];
  /** Escala del tiempo de la coreografía: la corta es la misma, comprimida; quieta, sin dibujo. */
  const k = plan === "full" ? 1 : plan === "short" ? 0.42 : 0;
  const still = plan === "still";

  useEffect(() => {
    // Durante la hidratación `intro` todavía es la suposición del servidor ("play"): manda
    // lo que decidió el script de arranque, que ya está en <html>.
    if (intro !== "play" || readIntro() !== "play") return;
    introClock.start = performance.now();
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Sin sessionStorage, la próxima carga vuelve a mostrar la intro completa: no es grave.
    }
    if (plan === "full" && readKind() === "full") {
      // La firma sonora solo suena si el navegador ya deja reproducir audio (autoplay).
      unlockSound();
      playSound("intro");
    }
    const end = () => {
      settleScrollbarGutter();
      setPlaying(false);
    };
    const timer = window.setTimeout(end, timing.hold * 1000);
    const skip = (event: Event) => {
      // La tecla que saltea no llega a la app (no mueve el foco de la TV ni scrollea).
      event.preventDefault();
      event.stopPropagation();
      setSkipped(true);
      end();
    };
    window.addEventListener("keydown", skip, { capture: true });
    window.addEventListener("pointerdown", skip, { capture: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", skip, { capture: true });
      window.removeEventListener("pointerdown", skip, { capture: true });
    };
  }, [intro, plan, timing.hold]);

  if (intro !== "play" || finished) return null;

  const exit = skipped ? Math.min(0.25, timing.exit) : timing.exit;

  return (
    <AnimatePresence
      onExitComplete={() => {
        // Lista: suelta el scroll y, si el layout se vuelve a montar, no se repite.
        releaseScroll();
        setFinished(true);
      }}
    >
      {playing && (
        <motion.div
          key="intro"
          data-intro-kind={plan}
          className="aura-intro fixed inset-0 z-[200] grid touch-none place-items-center overflow-hidden overscroll-none bg-[#030305]"
          exit={{ opacity: 0, transition: { duration: exit, ease: easing.exit } }}
        >
          {/* Luz ambiente detrás del logo: degradés radiales (sin blur ni sombras). */}
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(42%_38%_at_50%_50%,rgb(0_221_179/0.22),transparent_70%),radial-gradient(60%_50%_at_72%_58%,rgb(123_92_255/0.16),transparent_72%),radial-gradient(50%_44%_at_26%_44%,rgb(34_211_238/0.1),transparent_70%)]"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.25 * k, duration: 1.2 * k, ease }}
          />
          <div aria-hidden className="relative grid w-[min(74vw,680px)] place-items-center">
            <motion.svg
              viewBox={AURA_LOGO.viewBox}
              className="relative w-full overflow-visible"
              exit={still ? undefined : { scale: 1.12 }}
              transition={{ duration: exit, ease: easing.exit }}
            >
              <defs>
                <linearGradient
                  id={`${id}-aura`}
                  gradientUnits="userSpaceOnUse"
                  x1="355"
                  y1="60"
                  x2="692"
                  y2="110"
                >
                  <stop offset="0%" stopColor={AURA_GRADIENT[0]} />
                  <stop offset="52%" stopColor={AURA_GRADIENT[1]} />
                  <stop offset="100%" stopColor={AURA_GRADIENT[2]} />
                </linearGradient>
                <linearGradient id={`${id}-sweep`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="white" stopOpacity="0" />
                  <stop offset="50%" stopColor="white" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="white" stopOpacity="0" />
                </linearGradient>
                <mask
                  id={`${id}-mask`}
                  maskUnits="userSpaceOnUse"
                  x="-20"
                  y="-20"
                  width="742"
                  height="180"
                >
                  <g fill="none" stroke="white" strokeLinecap="round" strokeLinejoin="round">
                    {FLOW.map((d) => (
                      <path key={d} d={d} strokeWidth={flow.stroke} />
                    ))}
                    {AURA.map((d) => (
                      <path key={d} d={d} strokeWidth={stroke} />
                    ))}
                    <circle cx={ring.cx} cy={ring.cy} r={ring.r} strokeWidth={ring.stroke} />
                  </g>
                </mask>
              </defs>

              {/* "flow": se escribe trazo por trazo. */}
              <g
                fill="none"
                stroke={FLOW_INK}
                strokeWidth={flow.stroke}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {FLOW.map((d, i) => (
                  <motion.path
                    key={d}
                    d={d}
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{
                      pathLength: { delay: (0.05 + i * 0.07) * k, duration: 0.55 * k, ease },
                      opacity: { delay: (0.05 + i * 0.07) * k, duration: 0.12 * k },
                    }}
                  />
                ))}
              </g>

              {/* "aura": el anillo se cierra y las letras se escriben con el degradé. */}
              <g
                fill="none"
                stroke={`url(#${id}-aura)`}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <motion.circle
                  cx={ring.cx}
                  cy={ring.cy}
                  r={ring.r}
                  strokeWidth={ring.stroke}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{
                    pathLength: { delay: 0.3 * k, duration: 0.6 * k, ease },
                    opacity: { delay: 0.3 * k, duration: 0.12 * k },
                  }}
                />
                {AURA.map((d, i) => (
                  <motion.path
                    key={d}
                    d={d}
                    strokeWidth={stroke}
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{
                      pathLength: { delay: (0.4 + i * 0.06) * k, duration: 0.5 * k, ease },
                      opacity: { delay: (0.4 + i * 0.06) * k, duration: 0.12 * k },
                    }}
                  />
                ))}
              </g>
              <motion.path
                d={AURA_LOGO.play}
                fill={`url(#${id}-aura)`}
                stroke={`url(#${id}-aura)`}
                strokeWidth={5}
                strokeLinejoin="round"
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={
                  still
                    ? { duration: 0 }
                    : {
                        scale: { delay: 0.8 * k, type: "spring", stiffness: 420, damping: 15 },
                        opacity: { delay: 0.8 * k, duration: 0.1 },
                      }
                }
              />

              {/* Barrido de luz, recortado a la forma del logo. */}
              {!still && (
                <g mask={`url(#${id}-mask)`}>
                  <motion.rect
                    y={-20}
                    width={130}
                    height={180}
                    fill={`url(#${id}-sweep)`}
                    initial={{ x: -160 }}
                    animate={{ x: 760 }}
                    transition={{ delay: 1.05 * k, duration: 0.75 * k, ease: easing.standard }}
                  />
                </g>
              )}
            </motion.svg>
          </div>

          {scene === "3d" && plan === "full" && (
            <div
              aria-hidden
              className={cn(
                "absolute inset-0 transition-opacity duration-300",
                sceneReady ? "opacity-100" : "opacity-0",
              )}
            >
              <SceneBoundary onError={() => setSceneReady(false)}>
                <Suspense fallback={null}>
                  <IntroParticles elapsed={introElapsed} onReady={() => setSceneReady(true)} />
                </Suspense>
              </SceneBoundary>
            </div>
          )}
          <motion.button
            type="button"
            data-sound="off"
            onClick={() => {
              setSkipped(true);
              settleScrollbarGutter();
              setPlaying(false);
            }}
            className="glass-subtle absolute right-[max(var(--safe-x),1.5rem)] bottom-[max(var(--safe-y),1.5rem)] rounded-full px-4 py-2 text-caption font-medium text-text-secondary hover:text-text-primary"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 * k }}
          >
            {locale === "en" ? "Skip intro" : "Saltar intro"}
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
