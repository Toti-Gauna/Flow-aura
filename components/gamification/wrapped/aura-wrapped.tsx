"use client";

import { ChevronLeft, ChevronRight, Download, RotateCcw, Share2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useLiveClock } from "@/components/media/live-cards";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, FocusableLink, useTvFocusable } from "@/components/tv";
import { buttonVariants, Skeleton } from "@/components/ui";
import type { DemoTitle } from "@/lib/gamification/demo";
import { useGamification } from "@/lib/gamification/store";
import {
  hourLabel,
  minutesComparison,
  monthName,
  wrappedFrom,
  type WrappedData,
} from "@/lib/gamification/wrapped";
import { useActiveProfile } from "@/lib/profiles";
import { cn } from "@/lib/utils/cn";

import { canvasToBlob, drawShareCard, resolveShareFonts } from "./share-image";

/** Lo mínimo de cada título del catálogo para mostrar el póster. */
export interface WrappedPoster {
  poster: string;
  color: string;
}

export interface AuraWrappedProps {
  posters: Readonly<Record<string, WrappedPoster>>;
  genreNames: Readonly<Record<string, string>>;
  sampleTitles: readonly DemoTitle[];
}

const SLIDES = [
  "intro",
  "tiempo",
  "titulos",
  "generos",
  "horario",
  "meses",
  "aura",
  "resumen",
] as const;
type SlideKey = (typeof SLIDES)[number];

const SLIDE_LABEL: Record<SlideKey, string> = {
  intro: "Tu año en Aura",
  tiempo: "Tu tiempo",
  titulos: "Tus títulos",
  generos: "Tus géneros",
  horario: "Tu horario",
  meses: "Tus meses",
  aura: "Tu Aura",
  resumen: "Tu resumen",
};

/** Cada diapositiva tiñe el fondo con un par de colores propio. */
const SLIDE_GLOW: Record<SlideKey, [string, string]> = {
  intro: ["#00ddb3", "#7b5cff"],
  tiempo: ["#22d3ee", "#00ddb3"],
  titulos: ["#f472b6", "#7b5cff"],
  generos: ["#facc15", "#f472b6"],
  horario: ["#7b5cff", "#22d3ee"],
  meses: ["#00ddb3", "#facc15"],
  aura: ["#a78bfa", "#ffd76a"],
  resumen: ["#00ddb3", "#f472b6"],
};

const number = (value: number) => value.toLocaleString("es-AR");

/**
 * "Tu año en Aura": el resumen del año del perfil en diapositivas a pantalla completa (horas,
 * títulos, géneros, horario, meses y el Aura) y una tarjeta para compartir como imagen. Con
 * pocos datos muestra un ejemplo, avisado como tal.
 */
export function AuraWrapped({ posters, genreNames, sampleTitles }: AuraWrappedProps) {
  const now = useLiveClock();
  const state = useGamification();
  const profile = useActiveProfile();
  const data = useMemo(
    () => (now === null ? null : wrappedFrom(state, { now, genreNames, sampleTitles })),
    [state, now, genreNames, sampleTitles],
  );

  if (now === null) {
    return (
      <div className="fixed inset-0 z-[70] grid place-items-center bg-bg">
        <Skeleton className="h-64 w-80 rounded-3xl" />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="fixed inset-0 z-[70] grid place-items-center bg-bg p-6 text-center">
        <div className="flex max-w-md flex-col items-center gap-4">
          <p className="font-display text-title font-semibold">Todavía no hay un año para contar</p>
          <p className="text-body text-text-secondary">
            Mirá algo y volvé: tu resumen se arma solo con lo que ves.
          </p>
          <FocusableLink
            href="/home"
            focusKey="wrapped:empty-home"
            initialFocus
            className={buttonVariants({ variant: "primary" })}
          >
            Ir al inicio
          </FocusableLink>
        </div>
      </div>
    );
  }
  return <WrappedStory data={data} posters={posters} profileName={profile?.name ?? "Tu perfil"} />;
}

function WrappedStory({
  data,
  posters,
  profileName,
}: {
  data: WrappedData;
  posters: Readonly<Record<string, WrappedPoster>>;
  profileName: string;
}) {
  const reduce = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const slide = SLIDES[index] ?? "intro";
  const last = index === SLIDES.length - 1;

  const go = (delta: number) => {
    const next = Math.min(SLIDES.length - 1, Math.max(0, index + delta));
    if (next === index) return;
    setDirection(delta);
    setIndex(next);
  };
  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  });

  // Teclado (fuera de TV; en TV las flechas las maneja el escenario con foco).
  const { ref: stageRef, tv } = useTvFocusable<HTMLDivElement>({
    focusKey: "wrapped:stage",
    initialFocus: true,
    remember: false,
    onEnterPress: () => goRef.current(1),
    onArrowPress: (arrow) => {
      if (arrow === "left" || arrow === "right") {
        goRef.current(arrow === "right" ? 1 : -1);
        return false;
      }
      return true;
    },
  });
  useEffect(() => {
    if (tv) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      if (event.key === "ArrowRight") goRef.current(1);
      else if (event.key === "ArrowLeft") goRef.current(-1);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tv]);

  const [glowA, glowB] = SLIDE_GLOW[slide];
  return (
    <div className="fixed inset-0 z-[70] overflow-hidden bg-[#06070b] text-text-primary">
      {/* Fondo: dos auras que cambian de color con cada diapositiva. */}
      <div
        aria-hidden
        className="absolute inset-0 transition-[background] duration-700"
        style={{
          background: `radial-gradient(70% 55% at 15% 15%, ${glowA}55, transparent 70%), radial-gradient(60% 55% at 90% 85%, ${glowB}4d, transparent 70%)`,
        }}
      />

      {/* Avance y cerrar. */}
      <div className="absolute inset-x-0 top-0 z-20 flex flex-col gap-3 px-[max(env(safe-area-inset-left),1rem)] pt-[max(env(safe-area-inset-top),0.75rem)] tv:px-(--safe-x) tv:pt-(--safe-y)">
        <div aria-hidden className="flex gap-1.5">
          {SLIDES.map((key, position) => (
            <span key={key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
              <span
                className={cn(
                  "block h-full rounded-full bg-white transition-[width] duration-500",
                  position <= index ? "w-full" : "w-0",
                )}
              />
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-caption font-semibold tracking-wide text-white/75 uppercase">
            Tu año en Aura · {data.year}
            {data.sample && (
              <span className="ml-2 rounded-full bg-white/15 px-2 py-0.5 text-white normal-case">
                Ejemplo
              </span>
            )}
          </p>
          <FocusableLink
            href="/aura"
            focusKey="wrapped:close"
            aria-label="Cerrar y volver a Tu Aura"
            className="grid size-10 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20 data-[focused=true]:ring-2 data-[focused=true]:ring-aura-1"
          >
            <X aria-hidden className="size-5" />
          </FocusableLink>
        </div>
      </div>

      {/* Escenario: tocar a la izquierda vuelve, a la derecha avanza. */}
      <div
        ref={stageRef}
        role="group"
        aria-roledescription="diapositiva"
        aria-label={`${SLIDE_LABEL[slide]} (${index + 1} de ${SLIDES.length})`}
        className="absolute inset-0 z-10 outline-none"
      >
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={slide}
            custom={direction}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 60 * direction }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -60 * direction }}
            transition={{ duration: reduce ? 0.15 : 0.45, ease: [0.2, 0, 0, 1] }}
            className={cn(
              "absolute inset-0 flex items-center justify-center overflow-hidden px-6 pt-20 tv:px-(--safe-x) tv:pt-32",
              "pb-24 tv:pb-28",
            )}
          >
            {last ? (
              <div className="flex w-full max-w-xl flex-col items-center gap-4">
                <SummaryCard data={data} profileName={profileName} />
                <ShareActions data={data} profileName={profileName} onRestart={() => go(-index)} />
              </div>
            ) : (
              <SlideBody slide={slide} data={data} posters={posters} profileName={profileName} />
            )}
          </motion.div>
        </AnimatePresence>
        {!last && (
          <>
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              onClick={() => go(-1)}
              className="absolute inset-y-16 left-0 w-[30%] cursor-w-resize"
            />
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              onClick={() => go(1)}
              className="absolute inset-y-16 right-0 w-[70%] cursor-e-resize"
            />
          </>
        )}
      </div>

      {/* Flechas (mouse); en celulares se toca el escenario, en TV se usa el control. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),1.25rem)] z-20 flex items-center justify-center gap-4 tv:bottom-(--safe-y)">
        <button
          type="button"
          aria-label="Anterior"
          disabled={index === 0}
          onClick={() => go(-1)}
          className="pointer-events-auto grid size-11 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20 disabled:opacity-30"
        >
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <span className="text-caption text-white/70 tabular-nums">
          {index + 1} / {SLIDES.length}
        </span>
        <button
          type="button"
          aria-label="Siguiente"
          disabled={last}
          onClick={() => go(1)}
          className="pointer-events-auto grid size-11 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20 disabled:opacity-30"
        >
          <ChevronRight aria-hidden className="size-5" />
        </button>
      </div>
    </div>
  );
}

function Kicker({ children }: { children: ReactNode }) {
  return (
    <p className="text-lead font-semibold tracking-wide text-white/80 uppercase">{children}</p>
  );
}

function BigNumber({ value, unit }: { value: string; unit: string }) {
  return (
    <p className="flex flex-wrap items-baseline justify-center gap-x-4 font-display leading-none font-bold">
      <span className="text-[clamp(5rem,22vw,12rem)] tracking-tight">{value}</span>
      <span className="text-[clamp(1.75rem,6vw,3.5rem)]">{unit}</span>
    </p>
  );
}

function SlideBody({
  slide,
  data,
  posters,
  profileName,
}: {
  slide: SlideKey;
  data: WrappedData;
  posters: Readonly<Record<string, WrappedPoster>>;
  profileName: string;
}) {
  switch (slide) {
    case "intro":
      return (
        <div className="flex max-w-3xl flex-col items-center gap-6 text-center">
          <span
            aria-hidden
            className="size-32 animate-orb-breathe rounded-full tv:size-36"
            style={{
              background: `radial-gradient(circle at 35% 30%, #ffffffcc, ${data.tier.colors[0]} 35%, ${data.tier.colors[1]} 65%, ${data.tier.colors[2]})`,
              boxShadow: `0 0 80px ${data.tier.colors[0]}88`,
            }}
          />
          <Kicker>{profileName}</Kicker>
          <h1 className="font-display text-[clamp(3rem,10vw,6.5rem)] leading-[0.95] font-bold tracking-tight">
            Tu año en Aura
          </h1>
          <p className="font-display text-[clamp(2.5rem,8vw,5rem)] leading-none font-bold text-white/85">
            {data.year}
          </p>
          <p className="max-w-md text-body text-text-secondary">
            {data.sample
              ? "Todavía no hay datos tuyos suficientes: esto es un ejemplo de cómo se va a ver."
              : "Lo que miraste, cuándo y cómo, en un repaso de un minuto."}
          </p>
        </div>
      );
    case "tiempo":
      return (
        <div className="flex max-w-3xl flex-col items-center gap-6 text-center">
          <Kicker>Este año pasaste</Kicker>
          <BigNumber value={number(data.hours)} unit={data.hours === 1 ? "hora" : "horas"} />
          <p className="text-lead text-white/85">
            en {number(data.days)} {data.days === 1 ? "día" : "días"} con Aura.{" "}
            {minutesComparison(data.minutes + data.liveMinutes)}
          </p>
          <div className="grid w-full max-w-xl grid-cols-3 gap-3">
            <Stat value={number(data.episodes)} label="episodios" />
            <Stat value={number(data.movies)} label="películas" />
            <Stat value={number(Math.round(data.liveMinutes / 60))} label="horas en vivo" />
          </div>
        </div>
      );
    case "titulos":
      return <TitlesSlide data={data} posters={posters} />;
    case "generos":
      return (
        <div className="flex w-full max-w-2xl flex-col gap-6">
          <Kicker>Tu género del año</Kicker>
          <p className="font-display text-[clamp(2.75rem,9vw,5.5rem)] leading-none font-bold">
            {data.genres[0]?.name ?? "Variado"}
          </p>
          <ul className="flex flex-col gap-3">
            {data.genres.map((genre, position) => (
              <li key={genre.id} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3 text-body">
                  <span className="font-semibold">{genre.name}</span>
                  <span className="text-white/70 tabular-nums">
                    {Math.round(genre.share * 100)}%
                  </span>
                </div>
                <span className="h-3 overflow-hidden rounded-full bg-white/10">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${Math.max(4, genre.share * 100)}%`,
                      backgroundColor: ["#facc15", "#f472b6", "#22d3ee", "#a78bfa", "#00ddb3"][
                        position
                      ],
                    }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </div>
      );
    case "horario":
      return <HoursSlide data={data} />;
    case "meses":
      return <MonthsSlide data={data} />;
    case "aura":
      return (
        <div className="flex w-full max-w-3xl flex-col items-center gap-6 text-center">
          <Kicker>Tu Aura</Kicker>
          <p className="font-display text-[clamp(2.75rem,9vw,5.5rem)] leading-none font-bold">
            Nivel {data.level}
          </p>
          <p
            className="rounded-full px-4 py-1 text-lead font-semibold text-black"
            style={{
              background: `linear-gradient(90deg, ${data.tier.colors[0]}, ${data.tier.colors[1]})`,
            }}
          >
            {data.tier.name}
          </p>
          <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat value={number(data.achievements)} label="logros" />
            <Stat value={number(data.cards)} label="cartas" />
            <Stat value={number(data.bestStreak)} label="días de mejor racha" />
            <Stat value={number(data.rounds)} label="rondas de Aura Flow" />
            <Stat value={number(data.parties)} label="Watch Parties" />
            <Stat value={number(data.ratings)} label="calificaciones" />
          </div>
        </div>
      );
    case "resumen":
      return null;
  }
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-2xl border border-white/10 bg-white/6 px-3 py-4">
      <span className="font-display text-title font-bold tabular-nums tv:text-headline">
        {value}
      </span>
      <span className="text-caption text-white/70">{label}</span>
    </div>
  );
}

function TitlesSlide({
  data,
  posters,
}: {
  data: WrappedData;
  posters: Readonly<Record<string, WrappedPoster>>;
}) {
  const [top, ...rest] = data.titles;
  if (!top) {
    return <p className="text-lead text-white/80">Todavía no hay títulos este año.</p>;
  }
  const topPoster = posters[top.slug];
  return (
    <div className="flex w-full max-w-4xl flex-col gap-5 sm:gap-6">
      <Kicker>Lo que más miraste</Kicker>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5 sm:gap-6">
        <div
          className="relative aspect-[2/3] w-28 overflow-hidden rounded-2xl bg-white/10 shadow-[0_24px_60px_rgb(0_0_0/0.5)] sm:w-40"
          style={{ boxShadow: topPoster ? `0 0 60px ${topPoster.color}66` : undefined }}
        >
          {topPoster && (
            <Image src={topPoster.poster} alt="" fill sizes="16rem" className="object-cover" />
          )}
          <span className="absolute top-2 left-2 grid size-9 place-items-center rounded-full bg-black/70 font-display font-bold">
            1
          </span>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <p className="font-display text-[clamp(1.75rem,6vw,3.75rem)] leading-tight font-bold">
            {top.name}
          </p>
          <p className="text-lead text-white/80">{formatMinutes(top.minutes)} juntos.</p>
        </div>
      </div>
      {rest.length > 0 && (
        <ol className="grid gap-2 sm:grid-cols-2" start={2}>
          {rest.map((title, position) => {
            const poster = posters[title.slug];
            return (
              <li
                key={title.slug}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/6 p-1.5 pr-4 sm:p-2"
              >
                <span className="w-6 text-center font-display font-bold text-white/70">
                  {position + 2}
                </span>
                <span className="relative aspect-[2/3] w-8 shrink-0 overflow-hidden rounded-lg bg-white/10 sm:w-10">
                  {poster && (
                    <Image
                      src={poster.poster}
                      alt=""
                      fill
                      sizes="2.5rem"
                      className="object-cover"
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">{title.name}</span>
                <span className="text-caption text-white/70 tabular-nums">
                  {formatMinutes(title.minutes)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 6) / 10;
  return `${hours.toLocaleString("es-AR")} h`;
}

function HoursSlide({ data }: { data: WrappedData }) {
  const max = Math.max(1, ...data.byHour);
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <Kicker>Tu horario</Kicker>
      <p className="font-display text-[clamp(2.5rem,8vw,5rem)] leading-none font-bold">
        {data.persona.name}
      </p>
      <p className="text-lead text-white/85">
        {data.persona.detail} Tu hora pico: {hourLabel(data.peakHour)}.
      </p>
      <div
        role="img"
        aria-label={`Minutos por hora del día; el pico es de ${hourLabel(data.peakHour)}`}
        className="flex h-40 items-end gap-1 tv:h-56"
      >
        {data.byHour.map((minutes, hour) => (
          <span
            key={hour}
            className={cn(
              "flex-1 rounded-t-md",
              hour === data.peakHour ? "bg-white" : "bg-white/30",
            )}
            style={{ height: `${Math.max(3, (minutes / max) * 100)}%` }}
          />
        ))}
      </div>
      <div aria-hidden className="flex justify-between text-caption text-white/60 tabular-nums">
        <span>0 h</span>
        <span>6 h</span>
        <span>12 h</span>
        <span>18 h</span>
        <span>23 h</span>
      </div>
    </div>
  );
}

function MonthsSlide({ data }: { data: WrappedData }) {
  const max = Math.max(1, ...data.byMonth);
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <Kicker>Tu mejor mes</Kicker>
      <p className="font-display text-[clamp(2.75rem,9vw,5.5rem)] leading-none font-bold capitalize">
        {monthName(data.bestMonth)}
      </p>
      <p className="text-lead text-white/85">
        {formatMinutes(data.byMonth[data.bestMonth] ?? 0)} de Aura en un solo mes.
      </p>
      <div
        role="img"
        aria-label={`Minutos por mes; el mejor fue ${monthName(data.bestMonth)}`}
        className="flex h-40 items-end gap-2 tv:h-56"
      >
        {data.byMonth.map((minutes, month) => (
          <span
            key={month}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
          >
            <span
              className={cn(
                "w-full rounded-t-md",
                month === data.bestMonth ? "bg-white" : "bg-white/30",
              )}
              style={{ height: `${Math.max(3, (minutes / max) * 100)}%` }}
            />
            <span aria-hidden className="text-[0.65rem] text-white/60 uppercase">
              {monthName(month).slice(0, 1)}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

function SummaryCard({ data, profileName }: { data: WrappedData; profileName: string }) {
  const [a, b, c] = data.tier.colors;
  const rows: [string, string][] = [
    ["Lo más visto", data.titles[0]?.name ?? "—"],
    ["Tu género", data.genres[0]?.name ?? "—"],
    ["Tu horario", data.persona.name],
    ["Nivel", `${data.level} · ${data.tier.name}`],
    ["Mejor racha", `${data.bestStreak} ${data.bestStreak === 1 ? "día" : "días"}`],
  ];
  return (
    <figure
      aria-label="Tu resumen del año"
      className="relative flex w-full max-w-[22rem] flex-col gap-2 overflow-hidden rounded-3xl border border-white/15 bg-[#06070b] p-5 shadow-[0_30px_80px_rgb(0_0_0/0.55)] sm:aspect-[4/5] sm:w-[min(22rem,46dvh)] sm:gap-3 sm:p-6"
      style={{
        backgroundImage: `radial-gradient(70% 50% at 15% 10%, ${a}88, transparent 70%), radial-gradient(60% 45% at 95% 40%, ${b}77, transparent 70%), radial-gradient(70% 50% at 35% 100%, ${c}77, transparent 70%)`,
      }}
    >
      <p className="text-caption font-semibold tracking-wide text-white/75 uppercase">
        Tu año en Aura
      </p>
      <p className="-mt-2 font-display text-[3rem] leading-none font-bold">{data.year}</p>
      <p className="truncate text-body text-white/80">{profileName}</p>
      <p className="font-display text-[3.25rem] leading-none font-bold">
        {number(data.hours)}
        <span className="ml-2 text-title">{data.hours === 1 ? "hora" : "horas"}</span>
      </p>
      <dl className="mt-2 flex flex-col sm:mt-auto">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-baseline gap-2 border-t border-white/15 py-1.5"
          >
            <dt className="text-[0.65rem] tracking-wide text-white/60 uppercase">{label}</dt>
            <dd className="truncate font-display text-body font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {data.sample && (
        <figcaption className="text-[0.65rem] text-white/60">
          Ejemplo con datos de muestra
        </figcaption>
      )}
    </figure>
  );
}

type ShareStatus = "idle" | "working" | "shared" | "saved" | "error";

function ShareActions({
  data,
  profileName,
  onRestart,
}: {
  data: WrappedData;
  profileName: string;
  onRestart: () => void;
}) {
  const [status, setStatus] = useState<ShareStatus>("idle");

  const render = async (): Promise<File | null> => {
    await document.fonts.ready;
    const canvas = document.createElement("canvas");
    drawShareCard(canvas, data, profileName, resolveShareFonts());
    const blob = await canvasToBlob(canvas);
    return blob ? new File([blob], `aura-${data.year}.png`, { type: "image/png" }) : null;
  };

  const download = (file: File) => {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const share = async () => {
    setStatus("working");
    try {
      const file = await render();
      if (!file) throw new Error("sin imagen");
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Mi año en Aura ${data.year}` });
        setStatus("shared");
      } else {
        download(file);
        setStatus("saved");
      }
    } catch (cause) {
      setStatus(cause instanceof DOMException && cause.name === "AbortError" ? "idle" : "error");
    }
  };

  const save = async () => {
    setStatus("working");
    const file = await render();
    if (file) {
      download(file);
      setStatus("saved");
    } else {
      setStatus("error");
    }
  };

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="flex flex-wrap justify-center gap-2">
        <FocusableButton
          focusKey="wrapped:share"
          disabled={status === "working"}
          onClick={() => void share()}
          className={buttonVariants({ variant: "primary" })}
        >
          <Share2 aria-hidden />
          Compartir
        </FocusableButton>
        <FocusableButton
          focusKey="wrapped:download"
          aria-label="Guardar la imagen"
          disabled={status === "working"}
          onClick={() => void save()}
          className={buttonVariants({ variant: "secondary" })}
        >
          <Download aria-hidden />
          Guardar
        </FocusableButton>
        <FocusableButton
          focusKey="wrapped:restart"
          onClick={onRestart}
          className={cn(buttonVariants({ variant: "ghost" }), "max-sm:px-3")}
        >
          <RotateCcw aria-hidden />
          <span className="max-sm:sr-only">Ver de nuevo</span>
        </FocusableButton>
      </div>
      <p role="status" className="min-h-5 text-caption text-white/75">
        {status === "working"
          ? "Armando la imagen…"
          : status === "shared"
            ? "¡Listo!"
            : status === "saved"
              ? "Imagen guardada."
              : status === "error"
                ? "No se pudo armar la imagen. Probá de nuevo."
                : ""}
      </p>
    </div>
  );
}
