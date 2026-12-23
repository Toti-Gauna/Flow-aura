"use client";

import { Bot, Hand, Orbit, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { use } from "react";

import type { TalkCopy } from "@/lib/pitch/talk";
import { cn } from "@/lib/utils/cn";

import { CalmContext, Reveal } from "./slide-parts";

/**
 * Piezas visuales grandes del pitch (sin sombras: luz, degradés, color que cambia y
 * movimiento). Con movimiento reducido quedan quietas.
 */

const loop = (calm: boolean, duration: number, delay = 0) =>
  calm ? { duration: 0 } : { duration, delay, repeat: Infinity, ease: "easeInOut" as const };

/* ---------- Portfolio: una vitrina de productos donde Flow Aura cambia de color ---------- */

export function PortfolioShelf({ current, next }: { current: string; next: string }) {
  const calm = use(CalmContext);
  const tiles = [0, 1, 2, 3, 4, 5];
  return (
    <Reveal className="relative mx-auto aspect-[4/3] w-full max-w-[min(100%,calc(62vh*4/3))]">
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-[4%] -z-10 rounded-full bg-[conic-gradient(from_0deg,var(--color-aura-1),var(--color-aura-2),var(--color-aura-3),var(--color-aura-1))] opacity-25 blur-3xl"
        animate={calm ? undefined : { rotate: 360 }}
        transition={calm ? undefined : { duration: 18, repeat: Infinity, ease: "linear" }}
      />
      <div className="grid h-full grid-cols-3 grid-rows-2 gap-3">
        {tiles.map((i) => {
          if (i === 0)
            return (
              <motion.div
                key={i}
                className="relative col-span-2 row-span-1 overflow-hidden rounded-xl p-[2px]"
                animate={
                  calm
                    ? undefined
                    : { filter: ["hue-rotate(0deg)", "hue-rotate(70deg)", "hue-rotate(0deg)"] }
                }
                transition={loop(calm, 6)}
              >
                <span className="absolute inset-0 bg-[linear-gradient(120deg,var(--color-aura-1),var(--color-aura-2),var(--color-aura-3))]" />
                <div className="relative flex h-full flex-col justify-end gap-2 rounded-[0.65rem] bg-[#0b0b14]/80 p-5">
                  <span className="absolute inset-0 bg-[radial-gradient(80%_90%_at_80%_10%,color-mix(in_oklab,var(--color-aura-2)_45%,transparent),transparent)]" />
                  <span className="relative eyebrow text-aura-1">{current}</span>
                  <span className="relative font-display text-[clamp(1.6rem,1rem+2vw,2.6rem)] leading-none font-bold text-text-primary">
                    Flow Aura
                  </span>
                </div>
              </motion.div>
            );
          if (i === 1)
            return (
              <div
                key={i}
                className="relative flex flex-col justify-end gap-1 overflow-hidden rounded-xl bg-white/5 p-4 inset-ring inset-ring-white/12"
              >
                <motion.span
                  aria-hidden
                  className="absolute top-4 right-4 grid size-10 place-items-center rounded-full bg-aura-3/20 text-aura-3"
                  animate={calm ? undefined : { rotate: 360 }}
                  transition={calm ? undefined : { duration: 8, repeat: Infinity, ease: "linear" }}
                >
                  <Orbit className="size-5" />
                </motion.span>
                <span className="text-caption text-text-secondary">{next}</span>
                <span className="font-display text-lead leading-tight font-semibold text-text-primary">
                  Órbita de eventos
                </span>
              </div>
            );
          return (
            <div
              key={i}
              className="relative overflow-hidden rounded-xl bg-white/4 inset-ring inset-ring-white/8"
            >
              <motion.span
                aria-hidden
                className="absolute inset-y-0 -left-1/2 w-1/2 bg-linear-to-r from-transparent via-white/10 to-transparent"
                animate={calm ? undefined : { x: ["0%", "300%"] }}
                transition={loop(calm, 2.6, i * 0.35)}
              />
              <span className="absolute bottom-4 left-4 h-2 w-1/2 rounded-full bg-white/10" />
              <span className="absolute bottom-8 left-4 h-2 w-1/3 rounded-full bg-white/8" />
              <Sparkles aria-hidden className="absolute top-4 right-4 size-4 text-white/25" />
            </div>
          );
        })}
      </div>
    </Reveal>
  );
}

/* ---------- Machine learning: la mano con sus 21 puntos ---------- */

const HAND: readonly [number, number][] = [
  [100, 200],
  [72, 182],
  [52, 158],
  [40, 134],
  [30, 112],
  [80, 128],
  [76, 94],
  [73, 70],
  [71, 48],
  [100, 122],
  [100, 84],
  [100, 58],
  [100, 34],
  [120, 126],
  [124, 92],
  [126, 68],
  [128, 48],
  [138, 136],
  [146, 110],
  [150, 90],
  [154, 72],
];
const BONES: readonly [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
];

export function HandLandmarks({ label }: { label: string }) {
  const calm = use(CalmContext);
  return (
    <div className="relative grid h-36 place-items-center overflow-hidden rounded-lg bg-[#07070e] inset-ring inset-ring-white/8 tv:h-36">
      <span className="absolute inset-0 bg-[radial-gradient(60%_70%_at_50%_60%,color-mix(in_oklab,var(--color-aura-1)_18%,transparent),transparent)]" />
      <motion.span
        aria-hidden
        className="absolute inset-x-0 h-px bg-linear-to-r from-transparent via-aura-1 to-transparent"
        animate={calm ? undefined : { top: ["8%", "92%", "8%"] }}
        transition={loop(calm, 4)}
      />
      <svg viewBox="0 0 200 220" className="relative h-full py-3" aria-hidden>
        {BONES.map(([a, b]) => (
          <line
            key={`${a}-${b}`}
            x1={HAND[a]![0]}
            y1={HAND[a]![1]}
            x2={HAND[b]![0]}
            y2={HAND[b]![1]}
            stroke="var(--color-aura-2)"
            strokeOpacity={0.55}
            strokeWidth={2}
            strokeLinecap="round"
          />
        ))}
        {HAND.map(([x, y], i) => (
          <motion.circle
            key={i}
            cx={x}
            cy={y}
            r={4.2}
            fill="var(--color-aura-1)"
            animate={calm ? undefined : { opacity: [0.35, 1, 0.35], r: [3.4, 5, 3.4] }}
            transition={loop(calm, 1.8, i * 0.07)}
          />
        ))}
      </svg>
      <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-caption font-medium text-aura-1 inset-ring inset-ring-aura-1/40">
        {label}
      </span>
    </div>
  );
}

/* ---------- Machine learning: de la voz a la seña ---------- */

export function VoiceToSign({ word }: { word: string }) {
  const calm = use(CalmContext);
  const bars = Array.from({ length: 22 }, (_, i) => i);
  return (
    <div className="relative flex h-36 items-center gap-4 overflow-hidden rounded-lg bg-[#07070e] px-5 inset-ring inset-ring-white/8 tv:h-36">
      <span className="absolute inset-0 bg-[radial-gradient(60%_70%_at_30%_50%,color-mix(in_oklab,var(--color-aura-3)_16%,transparent),transparent)]" />
      <div className="relative flex h-24 flex-1 items-center gap-1">
        {bars.map((i) => (
          <motion.span
            key={i}
            className="w-1.5 flex-1 rounded-full bg-linear-to-t from-aura-1 to-aura-3"
            style={{ height: `${30 + ((i * 37) % 60)}%` }}
            animate={calm ? undefined : { scaleY: [0.35, 1, 0.5, 0.9, 0.35] }}
            transition={loop(calm, 1.6, i * 0.06)}
          />
        ))}
      </div>
      <motion.span
        className="relative rounded-full bg-white/8 px-4 py-2 font-display text-lead font-semibold text-text-primary inset-ring inset-ring-white/15"
        animate={calm ? undefined : { opacity: [0.4, 1, 1, 0.4] }}
        transition={loop(calm, 3)}
      >
        “{word}”
      </motion.span>
      <motion.span
        className="relative grid size-16 place-items-center rounded-full bg-linear-to-br from-aura-1/30 to-aura-3/30 text-aura-1 inset-ring inset-ring-aura-1/50"
        animate={calm ? undefined : { rotate: [0, -14, 10, 0] }}
        transition={loop(calm, 2.4)}
      >
        <Hand className="size-8" />
      </motion.span>
    </div>
  );
}

/* ---------- Plan: el orquestador pregunta ---------- */

export function ChatWindow({ chat }: { chat: NonNullable<TalkCopy["chat"]> }) {
  return (
    <Reveal className="relative flex flex-col overflow-hidden rounded-xl bg-[#0b0b14] inset-ring inset-ring-white/12">
      <div className="flex items-center gap-3 border-b border-white/8 px-5 py-3">
        <span className="grid size-8 place-items-center rounded-full bg-linear-to-br from-aura-1/40 to-aura-3/40 text-text-primary">
          <Bot className="size-4" />
        </span>
        <span className="font-display text-body font-semibold text-text-primary">{chat.agent}</span>
        <span className="ml-auto text-caption text-text-secondary">{chat.example}</span>
      </div>
      <div className="flex flex-col gap-3 p-5">
        <ChatBubble side="right" delay={0.2}>
          {chat.answer}
        </ChatBubble>
        {chat.questions.map((q, i) => (
          <ChatBubble key={q} side="left" delay={0.9 + i * 0.7}>
            {q}
          </ChatBubble>
        ))}
      </div>
    </Reveal>
  );
}

function ChatBubble({
  side,
  delay,
  children,
}: {
  side: "left" | "right";
  delay: number;
  children: string;
}) {
  const calm = use(CalmContext);
  return (
    <motion.p
      initial={calm ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={calm ? { duration: 0.2 } : { duration: 0.45, delay, ease: [0.2, 0.8, 0.2, 1] }}
      className={cn(
        "max-w-[85%] rounded-2xl px-4 py-2.5 text-body",
        side === "right"
          ? "self-end rounded-br-sm bg-linear-to-r from-aura-1/30 to-aura-3/30 text-text-primary"
          : "self-start rounded-bl-sm bg-white/7 text-text-primary inset-ring inset-ring-white/10",
      )}
    >
      {children}
    </motion.p>
  );
}

/* ---------- Equipo: el plan por lotes ---------- */

export function BatchPlan({ plan }: { plan: NonNullable<TalkCopy["plan"]> }) {
  const calm = use(CalmContext);
  return (
    <Reveal className="relative overflow-hidden rounded-xl bg-[#0b0b14] font-mono text-caption inset-ring inset-ring-white/12">
      <div className="flex items-center gap-2 border-b border-white/8 px-4 py-2.5">
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <span key={c} className="size-2.5 rounded-full" style={{ background: c }} />
        ))}
        <span className="ml-3 text-text-primary">{plan.file}</span>
        <span className="ml-auto font-sans text-text-secondary">{plan.example}</span>
      </div>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="text-aura-1">
            {plan.columns.map((c) => (
              <th key={c} className="px-4 py-2 font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {plan.rows.map((row, i) => (
            <motion.tr
              key={row[0]}
              className="border-t border-white/6 text-text-secondary"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: calm ? 0.2 : 0.4, delay: calm ? 0 : 0.5 + i * 0.18 }}
            >
              <td className="px-4 py-2 text-aura-1">{row[0]}</td>
              <td className="px-4 py-2 font-sans text-body text-text-primary">{row[1]}</td>
              <td className="px-4 py-2">
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5",
                    row[2] === "Opus" ? "bg-aura-3/20 text-aura-3" : "bg-aura-1/15 text-aura-1",
                  )}
                >
                  {row[2]}
                </span>
              </td>
              <td className="px-4 py-2">{row[3]}</td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </Reveal>
  );
}

export function BigStat({ value, label, text }: { value: string; label: string; text: string }) {
  const calm = use(CalmContext);
  return (
    <Reveal className="relative flex flex-col justify-center gap-2 overflow-hidden rounded-xl p-6 inset-ring inset-ring-aura-1/40">
      <motion.span
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(135deg,color-mix(in_oklab,var(--color-aura-1)_22%,transparent),transparent_60%,color-mix(in_oklab,var(--color-aura-3)_22%,transparent))]"
        animate={
          calm
            ? undefined
            : { filter: ["hue-rotate(0deg)", "hue-rotate(60deg)", "hue-rotate(0deg)"] }
        }
        transition={loop(calm, 6)}
      />
      <p className="text-aura font-display text-[clamp(3.5rem,2rem+5vw,6rem)] leading-none font-bold tracking-[-0.04em]">
        {value} <span className="text-[0.45em] tracking-normal">{label}</span>
      </p>
      <p className="text-body text-text-secondary">{text}</p>
    </Reveal>
  );
}

/* ---------- Tráiler: un editor con pistas y cabezal ---------- */

const CLIPS: readonly (readonly [number, number])[][] = [
  [
    [0, 22],
    [24, 30],
    [56, 20],
    [78, 22],
  ],
  [
    [6, 14],
    [28, 18],
    [50, 12],
    [66, 26],
  ],
  [[0, 100]],
  [
    [10, 4],
    [27, 4],
    [44, 5],
    [61, 4],
    [80, 5],
  ],
];

export function EditorTimeline({ editor }: { editor: NonNullable<TalkCopy["editor"]> }) {
  const calm = use(CalmContext);
  return (
    <Reveal className="relative overflow-hidden rounded-xl bg-[#0b0b14] inset-ring inset-ring-white/12">
      <div className="flex items-center gap-2 border-b border-white/8 px-4 py-2.5 font-mono text-caption">
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <span key={c} className="size-2.5 rounded-full" style={{ background: c }} />
        ))}
        <span className="ml-3 text-text-primary">{editor.title}</span>
      </div>
      <div className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2 p-4">
        <span />
        <div className="flex justify-between font-mono text-[0.7rem] text-text-secondary">
          {["00:00", "00:15", "00:30", "00:45", "01:00"].map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        {editor.tracks.map((track, ti) => (
          <div key={track} className="contents">
            <span className="self-center text-caption text-text-secondary">{track}</span>
            <div className="relative h-8 rounded-md bg-white/4">
              {(CLIPS[ti] ?? []).map(([left, width], ci) => (
                <motion.span
                  key={ci}
                  className={cn(
                    "absolute inset-y-1 rounded",
                    ti === 0 && "bg-linear-to-r from-aura-1/70 to-aura-2/70",
                    ti === 1 && "bg-linear-to-r from-aura-2/70 to-aura-3/70",
                    ti === 2 &&
                      "bg-[repeating-linear-gradient(90deg,color-mix(in_oklab,var(--color-aura-1)_55%,transparent)_0_3px,transparent_3px_6px)]",
                    ti === 3 && "bg-aura-3/80",
                  )}
                  style={{ left: `${left}%`, width: `${width}%` }}
                  initial={{ scaleX: 0, originX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{
                    duration: calm ? 0.2 : 0.5,
                    delay: calm ? 0 : 0.4 + ti * 0.15 + ci * 0.08,
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-10 right-4 left-[calc(6rem+1.75rem)]">
        <motion.span
          aria-hidden
          className="absolute inset-y-0 w-0.5 bg-white"
          animate={calm ? undefined : { left: ["0%", "100%"] }}
          transition={calm ? undefined : { duration: 7, repeat: Infinity, ease: "linear" }}
        >
          <span className="absolute -top-1 -left-1.5 size-3.5 rotate-45 rounded-sm bg-white" />
        </motion.span>
      </div>
    </Reveal>
  );
}

/* ---------- Cierre: el próximo producto, en órbita ---------- */

export function OrbitTeaser({ next }: { next: { eyebrow: string; title: string; text: string } }) {
  const calm = use(CalmContext);
  return (
    <Reveal className="relative flex flex-col items-center gap-3 overflow-hidden rounded-xl p-6 text-center inset-ring inset-ring-aura-3/40">
      <span className="absolute inset-0 -z-10 bg-[radial-gradient(70%_60%_at_50%_30%,color-mix(in_oklab,var(--color-aura-3)_25%,transparent),transparent)]" />
      <div className="relative size-36 tv:size-28">
        <span className="absolute inset-[38%] rounded-full bg-linear-to-br from-aura-1 to-aura-3" />
        {[0, 1, 2].map((r) => (
          <motion.span
            key={r}
            aria-hidden
            className="absolute rounded-full border border-white/15"
            style={{ inset: `${r * 14}%` }}
            animate={calm ? undefined : { rotate: 360 }}
            transition={
              calm ? undefined : { duration: 6 + r * 3, repeat: Infinity, ease: "linear" }
            }
          >
            <span
              className="absolute -top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-full"
              style={{
                background: ["var(--color-aura-1)", "var(--color-aura-2)", "var(--color-aura-3)"][
                  r
                ],
              }}
            />
          </motion.span>
        ))}
      </div>
      <p className="eyebrow text-aura-3">{next.eyebrow}</p>
      <p className="font-display text-[clamp(1.5rem,1rem+1.5vw,2.25rem)] leading-tight font-bold text-text-primary">
        {next.title}
      </p>
      <p className="text-caption text-text-secondary">{next.text}</p>
    </Reveal>
  );
}
