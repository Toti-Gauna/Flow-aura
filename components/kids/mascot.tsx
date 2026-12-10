"use client";

import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { useCopy } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { useTvFocusable } from "@/components/tv";
import { defineCopy } from "@/lib/i18n/copy";
import { spring } from "@/lib/motion/tokens";

const copy = defineCopy({
  es: {
    phrases: [
      "¡Hola! Soy Auri. ¿Qué miramos hoy?",
      "¡Me encantan los dibujitos de colores!",
      "¿Sabías que las ballenas cantan?",
      "¡Elegí uno y lo guardamos en tu lista!",
      "¡Choque de cinco!",
      "Hoy tengo ganas de aventuras.",
    ],
    label: "Auri, la mascota. Tocala para saludar",
  },
  en: {
    phrases: [
      "Hi! I'm Auri. What are we watching today?",
      "I love colorful cartoons!",
      "Did you know whales sing?",
      "Pick one and we'll save it to your list!",
      "High five!",
      "I'm in the mood for adventures today.",
    ],
    label: "Auri, the mascot. Tap to say hi",
  },
});

/** Cuánto siguen los ojos al puntero (px dentro del ojo). */
const LOOK_RANGE = 5;
const BLINK_EVERY_MS = 3800;

/**
 * Auri, la mascota de Kids: mira al puntero, parpadea y salta de alegría al tocarla (o con
 * OK en TV), con una frase nueva cada vez. Con movimiento reducido se queda quieta y solo
 * cambia la frase.
 */
export function Mascot({ greeting }: { greeting?: string }) {
  const reduce = usePrefersReducedMotion();
  const t = useCopy(copy);
  const [phrase, setPhrase] = useState<string>(greeting ?? t.phrases[0] ?? "");
  const [hops, setHops] = useState(0);
  const [blink, setBlink] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const lookX = useSpring(useMotionValue(0), spring.smooth);
  const lookY = useSpring(useMotionValue(0), spring.smooth);
  const { ref } = useTvFocusable<HTMLButtonElement>({ focusKey: "kids:mascot" });

  useEffect(() => {
    if (reduce) return;
    const onPointerMove = (event: PointerEvent) => {
      const rect = svg.current?.getBoundingClientRect();
      if (!rect) return;
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      const distance = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, distance / 300);
      lookX.set((dx / distance) * LOOK_RANGE * reach);
      lookY.set((dy / distance) * LOOK_RANGE * reach);
    };
    window.addEventListener("pointermove", onPointerMove);
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [reduce, lookX, lookY]);

  useEffect(() => {
    if (reduce) return;
    let timeout: ReturnType<typeof setTimeout>;
    const interval = setInterval(() => {
      setBlink(true);
      timeout = setTimeout(() => setBlink(false), 140);
    }, BLINK_EVERY_MS);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [reduce]);

  const cheer = () => {
    setHops((value) => value + 1);
    setPhrase((current) => {
      const options = t.phrases.filter((item) => item !== current);
      return options[Math.floor(Math.random() * options.length)] ?? current;
    });
  };

  return (
    <div className="flex items-end gap-3">
      <button
        ref={ref}
        type="button"
        onClick={cheer}
        aria-label={t.label}
        className="group/mascot shrink-0 rounded-full outline-offset-4 data-[focused=true]:outline-4 data-[focused=true]:outline-[#ffd166]"
      >
        <motion.svg
          ref={svg}
          key={hops}
          viewBox="0 0 120 120"
          aria-hidden
          className="size-28 drop-shadow-[0_12px_24px_rgba(255,120,80,0.35)] tv:size-40 desktop:size-36"
          initial={reduce || hops === 0 ? false : { y: 0, scaleY: 1 }}
          animate={
            reduce || hops === 0
              ? undefined
              : { y: [0, 6, -26, 0], scaleY: [1, 0.86, 1.06, 1], rotate: [0, -4, 4, 0] }
          }
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          <defs>
            <radialGradient id="auri-body" cx="40%" cy="35%" r="70%">
              <stop offset="0%" stopColor="#ffe08a" />
              <stop offset="55%" stopColor="#ffb347" />
              <stop offset="100%" stopColor="#ff7a59" />
            </radialGradient>
          </defs>
          {/* Antenas con estrellitas */}
          <path
            d="M44 26 Q38 10 30 8"
            stroke="#ff7a59"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M76 26 Q82 10 90 8"
            stroke="#ff7a59"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="30" cy="8" r="6" fill="#4cc9f0" />
          <circle cx="90" cy="8" r="6" fill="#f72585" />
          {/* Cuerpo */}
          <path
            d="M60 22 C92 22 108 46 108 72 C108 98 88 112 60 112 C32 112 12 98 12 72 C12 46 28 22 60 22 Z"
            fill="url(#auri-body)"
          />
          {/* Cachetes */}
          <ellipse cx="34" cy="80" rx="9" ry="6" fill="#ff5d8f" opacity="0.45" />
          <ellipse cx="86" cy="80" rx="9" ry="6" fill="#ff5d8f" opacity="0.45" />
          {/* Ojos */}
          {[44, 76].map((cx) => (
            <g key={cx}>
              <ellipse cx={cx} cy="62" rx="12" ry={blink ? 1.5 : 14} fill="#fff" />
              {!blink && (
                <motion.g style={{ x: lookX, y: lookY }}>
                  <circle cx={cx} cy="63" r="7" fill="#1d1b38" />
                  <circle cx={cx + 2.5} cy="60" r="2.4" fill="#fff" />
                </motion.g>
              )}
            </g>
          ))}
          {/* Sonrisa */}
          <path
            d="M48 88 Q60 100 72 88"
            stroke="#1d1b38"
            strokeWidth="4"
            fill={hops > 0 ? "#ff5d8f" : "none"}
            strokeLinecap="round"
          />
        </motion.svg>
      </button>
      <AnimatePresence mode="wait">
        <motion.p
          key={phrase}
          aria-live="polite"
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={reduce ? { duration: 0.1 } : spring.snappy}
          className="relative mb-10 max-w-64 origin-bottom-left rounded-3xl rounded-bl-md bg-white px-5 py-3 text-lead font-semibold text-[#1d1b38] shadow-lg"
        >
          {phrase}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
