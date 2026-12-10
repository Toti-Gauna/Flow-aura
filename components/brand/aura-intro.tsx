"use client";

import { AnimatePresence, motion } from "motion/react";
import { lazy, Suspense, useEffect, useId, useState, useSyncExternalStore } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { SceneBoundary, useSceneMode } from "@/components/three";
import { INTRO_STORAGE_KEY, introParticles } from "@/lib/brand/intro";
import { easing } from "@/lib/motion/tokens";
import { cn } from "@/lib/utils/cn";

import { AURA_LOGO, AURA_TEAL } from "./aura-logo";

/** Segundos hasta que arranca la salida (si nadie la saltea antes). */
const HOLD = 3.1;
const PARTICLES = introParticles(36);
const LETTERS = Object.values(AURA_LOGO.strokes);
/** Vértices del wireframe: los nodos que aparecen mientras se dibuja la construcción. */
const NODES: readonly (readonly [number, number])[] = [
  [52, 54],
  [83, 85],
  [52, 116],
  [21, 85],
  [83, 54],
  [83, 116],
  [118, 54],
  [146, 116],
  [174, 54],
  [174, 116],
  [210, 116],
  [210, 54],
  [244, 54],
  [306, 54],
  [337, 85],
  [306, 116],
  [275, 85],
  [337, 116],
];
/** Líneas guía de la construcción (línea base, altura de x, ascendentes y diagonales). */
const GUIDES = [
  "M-2000 127 H2400",
  "M-2000 44 H2400",
  "M-2000 85 H2400",
  "M120 -1400 L520 1600",
  "M-400 900 L760 -700",
] as const;

const ease = easing.emphasized;

const IntroParticles = lazy(() => import("@/components/three/intro-particles"));

/** Cuándo arrancó la intro: la escena 3D lo lee en cada cuadro para ir sincronizada. */
const introClock = { start: 0 };
const introElapsed = () => (performance.now() - introClock.start) / 1000;

const subscribeNothing = () => () => {};
/** La decisión del script de arranque; el servidor (y la hidratación) asumen que corre. */
const readIntro = () => document.documentElement.dataset.intro ?? "skip";
const serverIntro = () => "play";
const { ring, stroke } = AURA_LOGO;

/**
 * Intro de marca al entrar (una vez por sesión): las líneas guía y el wireframe del logo se
 * dibujan con sus nodos, el trazo se engorda hasta el logo lleno, el play salta, un barrido
 * de luz lo recorre entre partículas y todo se abre hacia la app. Cualquier tecla, toque o
 * "Saltar" la corta. El script de arranque (`introBootScript`) decide antes del primer
 * pintado si corre: con movimiento reducido, ya vista o en tests, ni aparece.
 */
export function AuraIntro() {
  const id = useId().replace(/:/g, "");
  const intro = useSyncExternalStore(subscribeNothing, readIntro, serverIntro);
  const [finished, setFinished] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [skipped, setSkipped] = useState(false);
  const scene = useSceneMode("extra");
  const locale = useLocale();
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    if (intro !== "play") return;
    introClock.start = performance.now();
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Sin sessionStorage, la intro vuelve a correr en la próxima carga: no es grave.
    }
    const timer = window.setTimeout(() => setPlaying(false), HOLD * 1000);
    const skip = (event: Event) => {
      // La tecla que saltea no llega a la app (no mueve el foco de la TV).
      event.preventDefault();
      event.stopPropagation();
      setSkipped(true);
      setPlaying(false);
    };
    window.addEventListener("keydown", skip, { capture: true });
    window.addEventListener("pointerdown", skip, { capture: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", skip, { capture: true });
      window.removeEventListener("pointerdown", skip, { capture: true });
    };
  }, [intro]);

  if (intro !== "play" || finished) return null;

  return (
    <AnimatePresence
      onExitComplete={() => {
        // Vista: si el shell se vuelve a montar (por ejemplo, al volver de Kids), no se repite.
        document.documentElement.dataset.intro = "done";
        setFinished(true);
      }}
    >
      {playing && (
        <motion.div
          key="intro"
          className="aura-intro fixed inset-0 z-[200] grid place-items-center overflow-hidden bg-[#030305]"
          exit={{
            opacity: 0,
            transition: { duration: skipped ? 0.25 : 0.7, ease: easing.exit },
          }}
        >
          <div aria-hidden className="relative grid w-[min(74vw,680px)] place-items-center">
            {/* Resplandor teal detrás del logo. */}
            <motion.div
              className="absolute inset-[-40%] rounded-full bg-[radial-gradient(closest-side,rgb(0_221_179/0.45),transparent)] blur-2xl lite:blur-none"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: [0, 0.9, 0.45], scale: [0.6, 1.15, 1] }}
              transition={{ delay: 1.15, duration: 1.6, ease, times: [0, 0.45, 1] }}
            />
            {/* Partículas que salen del play (con la escena 3D, las partículas son las de ella). */}
            <div
              className={cn("absolute top-1/2 left-[14.4%] lite:hidden", sceneReady && "hidden")}
            >
              {PARTICLES.map((particle, i) => (
                <motion.span
                  key={i}
                  className="absolute rounded-full bg-[#7affe6] shadow-[0_0_8px_#00ddb3]"
                  style={{ width: particle.size, height: particle.size }}
                  initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
                  animate={{
                    x: Math.cos(particle.angle) * particle.distance,
                    y: Math.sin(particle.angle) * particle.distance * 0.7,
                    opacity: [0, 1, 0],
                    scale: [0.4, 1, 0.6],
                  }}
                  transition={{
                    delay: 1.45 + particle.delay,
                    duration: 1.3,
                    ease: easing.standard,
                  }}
                />
              ))}
            </div>
            <motion.svg
              viewBox={AURA_LOGO.viewBox}
              className="relative w-full overflow-visible"
              exit={{ scale: 1.35, filter: "blur(8px)" }}
              transition={{ duration: 0.7, ease: easing.exit }}
            >
              <defs>
                <linearGradient
                  id={`${id}-fill`}
                  gradientUnits="userSpaceOnUse"
                  x1="0"
                  y1="10"
                  x2="0"
                  y2="130"
                >
                  <stop offset="0%" stopColor="#3ff5cf" />
                  <stop offset="55%" stopColor={AURA_TEAL} />
                  <stop offset="100%" stopColor="#00b894" />
                </linearGradient>
                <linearGradient
                  id={`${id}-ring`}
                  gradientUnits="userSpaceOnUse"
                  x1="20"
                  y1="50"
                  x2="87"
                  y2="122"
                >
                  <stop offset="0%" stopColor="#6dffe6" />
                  <stop offset="45%" stopColor={AURA_TEAL} />
                  <stop offset="100%" stopColor="#00594b" />
                </linearGradient>
                <linearGradient id={`${id}-sweep`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="white" stopOpacity="0" />
                  <stop offset="50%" stopColor="white" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="white" stopOpacity="0" />
                </linearGradient>
                <mask
                  id={`${id}-mask`}
                  maskUnits="userSpaceOnUse"
                  x="-20"
                  y="-20"
                  width="400"
                  height="180"
                >
                  <g fill="none" stroke="white" strokeLinecap="round" strokeLinejoin="round">
                    {LETTERS.map((d) => (
                      <path key={d} d={d} strokeWidth={stroke} />
                    ))}
                    <circle cx={ring.cx} cy={ring.cy} r={ring.r} strokeWidth={ring.stroke} />
                  </g>
                </mask>
              </defs>

              {/* Construcción: guías y wireframe con nodos. */}
              <motion.g
                fill="none"
                stroke={AURA_TEAL}
                strokeLinecap="round"
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ delay: 1.35, duration: 0.5 }}
              >
                {GUIDES.map((d, i) => (
                  <motion.path
                    key={d}
                    d={d}
                    strokeWidth={0.6}
                    strokeOpacity={0.35}
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ delay: i * 0.06, duration: 0.8, ease }}
                  />
                ))}
                {LETTERS.map((d, i) => (
                  <motion.path
                    key={d}
                    d={d}
                    strokeWidth={1.4}
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ delay: 0.15 + i * 0.1, duration: 0.7, ease }}
                  />
                ))}
                <motion.circle
                  cx={ring.cx}
                  cy={ring.cy}
                  r={ring.r}
                  strokeWidth={1.4}
                  initial={{ pathLength: 0, rotate: -90 }}
                  animate={{ pathLength: 1 }}
                  transition={{ delay: 0.35, duration: 0.8, ease }}
                />
                {NODES.map(([cx, cy], i) => (
                  <motion.circle
                    key={`${cx}-${cy}`}
                    cx={cx}
                    cy={cy}
                    r={2.6}
                    fill="#030305"
                    strokeWidth={1.2}
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{
                      delay: 0.3 + i * 0.035,
                      type: "spring",
                      stiffness: 500,
                      damping: 22,
                    }}
                  />
                ))}
              </motion.g>

              {/* Relleno: el trazo se engorda hasta el logo. */}
              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                {LETTERS.map((d, i) => (
                  <motion.path
                    key={d}
                    d={d}
                    stroke={`url(#${id}-fill)`}
                    initial={{ strokeWidth: 1.4, opacity: 0 }}
                    animate={{ strokeWidth: stroke, opacity: 1 }}
                    transition={{ delay: 1.0 + i * 0.05, duration: 0.6, ease }}
                  />
                ))}
                <motion.circle
                  cx={ring.cx}
                  cy={ring.cy}
                  r={ring.r}
                  stroke={`url(#${id}-ring)`}
                  initial={{ strokeWidth: 1.4, opacity: 0 }}
                  animate={{ strokeWidth: ring.stroke, opacity: 1 }}
                  transition={{ delay: 1.05, duration: 0.6, ease }}
                />
              </g>
              <motion.path
                d={AURA_LOGO.play}
                fill={`url(#${id}-fill)`}
                stroke={`url(#${id}-fill)`}
                strokeWidth={5}
                strokeLinejoin="round"
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 1.35, type: "spring", stiffness: 420, damping: 14 }}
              />

              {/* Barrido de luz, recortado a la forma del logo. */}
              <g mask={`url(#${id}-mask)`}>
                <motion.rect
                  y={-20}
                  width={70}
                  height={180}
                  fill={`url(#${id}-sweep)`}
                  initial={{ x: -120 }}
                  animate={{ x: 420 }}
                  transition={{ delay: 1.75, duration: 0.85, ease: easing.standard }}
                />
              </g>
            </motion.svg>

            <motion.p
              className="absolute top-full mt-6 flex gap-[0.55em] text-sm font-semibold tracking-[0.5em] text-text-secondary uppercase"
              initial="hidden"
              animate="shown"
              transition={{ delayChildren: 1.95, staggerChildren: 0.06 }}
            >
              {"streaming".split("").map((letter, i) => (
                <motion.span
                  key={i}
                  variants={{
                    hidden: { opacity: 0, y: 10, filter: "blur(4px)" },
                    shown: { opacity: 1, y: 0, filter: "blur(0px)" },
                  }}
                  transition={{ duration: 0.5, ease }}
                >
                  {letter}
                </motion.span>
              ))}
            </motion.p>
          </div>

          {scene === "3d" && (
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
            onClick={() => {
              setSkipped(true);
              setPlaying(false);
            }}
            className="absolute right-[max(var(--safe-x),1.5rem)] bottom-[max(var(--safe-y),1.5rem)] rounded-full border border-white/15 px-4 py-2 text-caption text-text-secondary backdrop-blur hover:text-text-primary"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            {locale === "en" ? "Skip intro" : "Saltar intro"}
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
