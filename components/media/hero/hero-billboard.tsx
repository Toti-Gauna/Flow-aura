"use client";

import { Info, Volume2, VolumeX } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { usePageAura } from "@/components/aura";
import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { PlayButton } from "@/components/player/play-button";
import { FocusableButton, FocusableLink } from "@/components/tv";
import { Badge, buttonVariants, iconButtonVariants } from "@/components/ui";
import { auraGlow, auraPlaceholder } from "@/lib/aura";
import type { Title } from "@/lib/content/types";
import { useCapability, useDeviceTier } from "@/lib/device";
import { defineCopy } from "@/lib/i18n/copy";
import { plural } from "@/lib/i18n/format";
import { durationSec, easing } from "@/lib/motion/tokens";
import { cn } from "@/lib/utils/cn";

import { useGenreNames } from "../catalog-context";
import { TYPE_LABEL, topQuality } from "../format";
import { MyListButton } from "../library-actions";
import { isPlayableVideo, trailerDelay, useTrailerPolicy } from "../trailer-policy";
import { TrailerVideo } from "../trailer-video";
import { MaskReveal } from "./mask-reveal";

/** Duración de cada destacado. */
export const HERO_SLIDE_MS = 8000;
/** El trailer reemplaza al arte a los 3 s. */
export const HERO_TRAILER_MS = 3000;

export interface HeroBillboardProps {
  titles: readonly Title[];
}

const subscribeNothing = () => () => {};
const isClient = () => true;
const isServer = () => false;

/**
 * Billboard de la Home. Rota los destacados cada 8 s (barra de progreso; se pausa con hover,
 * foco, sonido activado, pestaña oculta o fuera de pantalla). Fondo en capas con parallax
 * (scroll y mouse), título con reveal por máscara y trailer en crossfade a los 3 s según el
 * tier del equipo. La página toma el aura del destacado.
 */
const copy = defineCopy({
  es: {
    carousel: "carrusel",
    featured: "Destacados",
    details: "Ver ficha",
    unmute: "Activar sonido del trailer",
    mute: "Silenciar trailer",
    seasons: { one: "temporada", other: "temporadas" },
    new: "Nuevo",
    choose: "Elegir destacado",
    slide: (index: number, count: number, name: string) =>
      `Destacado ${index} de ${count}: ${name}`,
  },
  en: {
    carousel: "carousel",
    featured: "Featured",
    details: "View details",
    unmute: "Turn on trailer sound",
    mute: "Mute trailer",
    seasons: { one: "season", other: "seasons" },
    new: "New",
    choose: "Choose a featured title",
    slide: (index: number, count: number, name: string) => `Featured ${index} of ${count}: ${name}`,
  },
});

export function HeroBillboard({ titles }: HeroBillboardProps) {
  const t = useCopy(copy);
  const [index, setIndex] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [muted, setMuted] = useState(true);
  const [trailerFor, setTrailerFor] = useState<number | null>(null);
  const [visibleFor, setVisibleFor] = useState<number | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const reduce = usePrefersReducedMotion();
  const device = useDeviceTier();
  const lite = useCapability() === "lite";
  const policy = useTrailerPolicy();
  const title = titles[index] ?? titles[0];

  usePageAura(title?.palette ?? null);

  const paused = engaged || hidden || !muted;
  // La barra arranca recién al hidratar: si terminara antes, nadie escucharía su `animationend`.
  const hydrated = useSyncExternalStore(subscribeNothing, isClient, isServer);
  const autoRotate = hydrated && titles.length > 1 && !reduce;
  const trailerWait =
    title && isPlayableVideo(title.previewUrl)
      ? trailerDelay(
          policy === "long-focus" && !engaged ? "never" : policy,
          HERO_TRAILER_MS,
          HERO_TRAILER_MS,
        )
      : null;

  const trailerOn = trailerWait !== null && !hidden && trailerFor === index;
  const trailerVisible = trailerOn && visibleFor === index;
  const playable = title !== undefined && !title.comingSoon && title.streamUrl !== null;

  useEffect(() => {
    if (trailerWait === null || hidden) return;
    const timer = setTimeout(() => setTrailerFor(index), trailerWait);
    return () => clearTimeout(timer);
  }, [index, trailerWait, hidden]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let offscreen = false;
    const update = () => setHidden(offscreen || document.visibilityState === "hidden");
    const observer = new IntersectionObserver(([entry]) => {
      offscreen = !entry?.isIntersecting;
      update();
    });
    observer.observe(section);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  if (!title) return null;
  const go = (next: number) => setIndex((next + titles.length) % titles.length);

  return (
    <section
      ref={sectionRef}
      aria-roledescription={t.carousel}
      aria-label={t.featured}
      data-focus-row
      onPointerEnter={(event) => event.pointerType === "mouse" && setEngaged(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setEngaged(false)}
      onFocus={() => setEngaged(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setEngaged(false);
      }}
      className="relative isolate -mt-[max(env(safe-area-inset-top),1rem)] h-[72svh] min-h-[28rem] overflow-hidden tv:-mt-(--safe-y) tv:-mr-(--safe-x) tv:-ml-[calc(var(--tv-nav-collapsed)+1.5rem)] tv:h-[66vh] tv:min-h-0 desktop:-mt-20 desktop:h-[min(88vh,60rem)]"
    >
      <HeroBackdrop
        title={title}
        parallax={!reduce && !lite && device !== "tv"}
        pointer={device === "desktop"}
        preload={index === 0}
      >
        {trailerWait !== null && title.previewUrl && (
          <TrailerVideo
            key={title.slug}
            src={title.previewUrl}
            active={trailerOn}
            muted={muted}
            onPlaying={() => setVisibleFor(index)}
            onError={() => setVisibleFor(null)}
            className="absolute inset-0 size-full"
          />
        )}
      </HeroBackdrop>

      {/* El arte se funde con el lienzo: abajo (hacia los rails), a la izquierda (texto) y
          arriba (navegación). */}
      <div aria-hidden className="absolute inset-0 scrim-canvas" />

      <div className="relative flex h-full flex-col justify-end gap-5 px-(--page-inset) pb-20 tv:pr-(--safe-x) tv:pb-14 tv:pl-[calc(var(--tv-nav-collapsed)+1.5rem)] desktop:pb-28">
        <AnimatePresence mode="wait">
          <HeroCopy key={title.slug} title={title} reduce={reduce} />
        </AnimatePresence>
        <div className="flex flex-wrap items-center gap-3">
          {playable && <PlayButton title={title} focusKey="hero:play" initialFocus />}
          <FocusableLink
            href={`/title/${title.slug}`}
            focusKey="hero:primary"
            initialFocus={!playable}
            className={cn(
              buttonVariants({ variant: playable ? "secondary" : "primary" }),
              "data-[focused=true]:shadow-glow-lg",
            )}
          >
            <Info aria-hidden />
            {t.details}
          </FocusableLink>
          <MyListButton title={title} focusKey="hero:my-list" />
          {trailerVisible && (
            <FocusableButton
              focusKey="hero:mute"
              aria-label={muted ? t.unmute : t.mute}
              aria-pressed={!muted}
              onClick={() => setMuted((value) => !value)}
              className={cn(iconButtonVariants({ variant: "secondary" }), "ml-auto")}
            >
              {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
            </FocusableButton>
          )}
        </div>
        {titles.length > 1 && (
          <HeroProgress
            count={titles.length}
            index={index}
            names={titles.map((item) => item.name)}
            running={autoRotate && !paused}
            animated={autoRotate}
            onSelect={go}
            onDone={() => go(index + 1)}
          />
        )}
      </div>
    </section>
  );
}

function HeroCopy({ title, reduce }: { title: Title; reduce: boolean }) {
  const genres = useGenreNames(title.genres, 2);
  const quality = topQuality(title);
  const t = useCopy(copy);
  const locale = useLocale();
  const meta = [
    String(title.year),
    TYPE_LABEL[locale][title.type],
    title.type === "series"
      ? `${title.seasonCount} ${plural(locale, title.seasonCount, t.seasons)}`
      : title.durationMinutes
        ? `${Math.floor(title.durationMinutes / 60)} h ${title.durationMinutes % 60} min`
        : null,
    ...genres,
  ].filter(Boolean);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: reduce ? 0 : -8 }}
      transition={{
        duration: reduce ? durationSec.reduced : durationSec.base,
        ease: easing.standard,
      }}
      className="flex max-w-2xl flex-col gap-4 tv:max-w-[60%]"
    >
      <div className="flex flex-wrap items-center gap-2">
        {title.isNew && <Badge variant="new">{t.new}</Badge>}
        <Badge>{title.maturity}</Badge>
        {quality && <Badge variant="quality">{quality}</Badge>}
      </div>
      <h2 className="font-display text-display font-semibold tracking-tight text-balance text-text-primary drop-shadow-[0_6px_32px_rgb(0_0_0/0.55)] tv:text-headline">
        {title.images.logo ? (
          <HeroLogo src={title.images.logo} name={title.name} reduce={reduce} />
        ) : (
          <MaskReveal text={title.name} />
        )}
      </h2>
      <ul className="flex flex-wrap items-center gap-2">
        {meta.map((item) => (
          <li
            key={item}
            className="glass-subtle inline-flex min-h-7 items-center rounded-full px-3 text-caption font-medium text-text-primary"
          >
            {item}
          </li>
        ))}
      </ul>
      {title.tagline && (
        <p className="font-display text-lead font-medium text-aura-1">{title.tagline}</p>
      )}
      <p className="line-clamp-2 max-w-xl text-body text-text-primary/85 mobile:line-clamp-3">
        {title.synopsis}
      </p>
    </motion.div>
  );
}

/**
 * Logo oficial del título (TMDB) en lugar del nombre: entra con un barrido de máscara de
 * izquierda a derecha y un desenfoque que se aclara, con una sombra suave para leerse sobre
 * cualquier fondo.
 */
function HeroLogo({ src, name, reduce }: { src: string; name: string; reduce: boolean }) {
  return (
    <motion.span
      className="block"
      initial={
        reduce
          ? { opacity: 0 }
          : { opacity: 0, clipPath: "inset(0 100% 0 0)", filter: "blur(10px)" }
      }
      animate={
        reduce ? { opacity: 1 } : { opacity: 1, clipPath: "inset(0 0% 0 0)", filter: "blur(0px)" }
      }
      transition={{
        duration: reduce ? durationSec.reduced : 0.9,
        ease: easing.emphasized,
        delay: 0.1,
      }}
    >
      <Image
        src={src}
        alt={name}
        width={500}
        height={200}
        className="h-auto max-h-28 w-auto max-w-[min(30rem,80vw)] object-contain object-left drop-shadow-[0_4px_24px_rgb(0_0_0/0.65)] tv:max-h-36 desktop:max-h-40"
      />
    </motion.span>
  );
}

/**
 * Fondo en tres capas: arte (se mueve lento), luz del aura (a contramano) y viñeta. Con
 * scroll el arte baja más despacio que la página; en desktop además sigue al mouse.
 */
function HeroBackdrop({
  title,
  parallax,
  pointer,
  preload,
  children,
}: {
  title: Title;
  parallax: boolean;
  pointer: boolean;
  preload: boolean;
  children?: React.ReactNode;
}) {
  const { scrollY } = useScroll();
  const scrollShift = useTransform(scrollY, [0, 800], [0, parallax ? 160 : 0]);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const artX = useSpring(
    useTransform(mouseX, (v) => v * 14),
    { stiffness: 80, damping: 20 },
  );
  const artY = useSpring(
    useTransform(mouseY, (v) => v * 10),
    { stiffness: 80, damping: 20 },
  );
  const glowX = useSpring(
    useTransform(mouseX, (v) => v * -24),
    { stiffness: 60, damping: 18 },
  );
  const glowY = useSpring(
    useTransform(mouseY, (v) => v * -16),
    { stiffness: 60, damping: 18 },
  );

  useEffect(() => {
    if (!parallax || !pointer) return;
    const onMove = (event: PointerEvent) => {
      mouseX.set(event.clientX / window.innerWidth - 0.5);
      mouseY.set(event.clientY / window.innerHeight - 0.5);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [parallax, pointer, mouseX, mouseY]);

  return (
    <motion.div aria-hidden style={{ y: scrollShift }} className="absolute inset-0 -z-10">
      <AnimatePresence initial={false}>
        <motion.div
          key={title.slug}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: durationSec.cinematic, ease: easing.standard }}
          className="absolute inset-0"
        >
          <motion.div
            style={parallax ? { x: artX, y: artY } : undefined}
            className="absolute -inset-6"
          >
            <Image
              src={title.images.backdrop}
              alt=""
              fill
              sizes="100vw"
              preload={preload}
              placeholder={auraPlaceholder(title.palette)}
              className="object-cover object-[70%_center] motion-safe:animate-hero-drift"
            />
            {children}
          </motion.div>
          <motion.div
            style={{
              backgroundImage: auraGlow(title.palette, 0.5),
              ...(parallax ? { x: glowX, y: glowY } : {}),
            }}
            className="absolute -inset-10 mix-blend-screen"
          />
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

/**
 * Indicador de destacados: un segmento por título; el activo se llena en 8 s y al terminar
 * pasa al siguiente. Cada segmento es un botón (también navegable en TV).
 */
function HeroProgress({
  count,
  index,
  names,
  running,
  animated,
  onSelect,
  onDone,
}: {
  count: number;
  index: number;
  names: readonly string[];
  running: boolean;
  animated: boolean;
  onSelect: (index: number) => void;
  onDone: () => void;
}) {
  const t = useCopy(copy);
  return (
    <div role="group" aria-label={t.choose} className="flex items-center gap-1.5 pt-1">
      {Array.from({ length: count }, (_, i) => (
        <FocusableButton
          key={i}
          focusKey={`hero:slide-${i}`}
          remember={false}
          aria-label={t.slide(i + 1, count, names[i] ?? "")}
          aria-current={i === index ? "true" : undefined}
          onClick={() => onSelect(i)}
          className="group/dot flex h-6 items-center rounded-full px-0.5 outline-offset-2"
        >
          <span
            className={cn(
              "relative block h-1 overflow-hidden rounded-full bg-white/28 transition-[width,background-color] duration-(--duration-base) group-hover/dot:bg-white/50 group-data-[focused=true]/dot:bg-white/50",
              i === index ? "w-14 tv:w-16" : "w-5 tv:w-6",
            )}
          >
            {i === index && (
              <span
                key={index}
                onAnimationEnd={onDone}
                style={
                  animated
                    ? {
                        animation: `hero-progress ${HERO_SLIDE_MS}ms linear forwards`,
                        animationPlayState: running ? "running" : "paused",
                      }
                    : undefined
                }
                className={cn(
                  "absolute inset-0 origin-left rounded-full bg-aura",
                  animated ? "scale-x-0" : "scale-x-100",
                )}
              />
            )}
          </span>
        </FocusableButton>
      ))}
    </div>
  );
}
