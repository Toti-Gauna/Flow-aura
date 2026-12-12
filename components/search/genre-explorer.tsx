"use client";

import { motion, useMotionValue, useSpring } from "motion/react";
import Image from "next/image";
import type { PointerEvent } from "react";

import { useAuraFocus } from "@/components/aura";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { useTvFocusable } from "@/components/tv";
import { auraGlow, auraPlaceholder, auraStyle, type AuraPalette } from "@/lib/aura";
import { useDeviceTier } from "@/lib/device";
import { plural } from "@/lib/i18n/format";
import { spring } from "@/lib/motion/tokens";

export interface GenreTile {
  id: string;
  name: string;
  /** Arte del título más popular del género. */
  image: string;
  palette: AuraPalette;
  count: number;
}

/** Inclinación máxima de la tarjeta siguiendo al puntero. */
const MAX_TILT_DEG = 10;

/** "Explorar por género": tarjetas 3D que se inclinan con el puntero y tiñen la página. */
export function GenreExplorer({
  genres,
  onSelect,
}: {
  genres: readonly GenreTile[];
  onSelect: (id: string) => void;
}) {
  const locale = useLocale();
  return (
    <section aria-labelledby="genre-explorer" className="flex flex-col gap-4">
      <h2 id="genre-explorer" className="section-title text-text-primary">
        {locale === "en" ? "Browse by genre" : "Explorar por género"}
      </h2>
      <ul
        data-focus-row
        className="grid grid-cols-2 gap-3 [perspective:1000px] sm:grid-cols-3 tv:grid-cols-3 tv:gap-6 desktop:grid-cols-4 desktop:gap-5"
      >
        {genres.map((genre, index) => (
          <li key={genre.id}>
            <GenreCard genre={genre} preload={index < 8} onSelect={() => onSelect(genre.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function GenreCard({
  genre,
  preload,
  onSelect,
}: {
  genre: GenreTile;
  preload: boolean;
  onSelect: () => void;
}) {
  const reduce = usePrefersReducedMotion();
  const locale = useLocale();
  const count = `${genre.count} ${plural(
    locale,
    genre.count,
    locale === "en" ? { one: "title", other: "titles" } : { one: "título", other: "títulos" },
  )}`;
  const desktop = useDeviceTier() === "desktop";
  const tint = useAuraFocus(genre.palette);
  const { ref } = useTvFocusable<HTMLButtonElement>({
    focusKey: `genres:${genre.id}`,
    onEnterPress: onSelect,
  });
  const rotateX = useSpring(useMotionValue(0), spring.smooth);
  const rotateY = useSpring(useMotionValue(0), spring.smooth);
  const tilt = desktop && !reduce;

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (!tilt) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    rotateY.set(x * MAX_TILT_DEG * 2);
    rotateX.set(-y * MAX_TILT_DEG * 2);
  }

  function reset() {
    rotateX.set(0);
    rotateY.set(0);
  }

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={onSelect}
      onPointerMove={onPointerMove}
      onPointerEnter={tint.hover}
      onPointerLeave={() => {
        reset();
        tint.leave();
      }}
      onFocus={tint.focus}
      onBlur={tint.leave}
      style={{ ...auraStyle(genre.palette), rotateX, rotateY, transformStyle: "preserve-3d" }}
      whileHover={reduce ? undefined : { scale: 1.04 }}
      whileTap={reduce ? undefined : { scale: 0.97 }}
      transition={spring.snappy}
      aria-label={`${genre.name}, ${count}`}
      className="group/genre card-edge relative block aspect-[16/10] w-full overflow-hidden rounded-lg text-left shadow-depth-sm ring-aura-1 outline-none focus-visible:shadow-glow-md focus-visible:ring-2 data-[focused=true]:scale-[1.06] data-[focused=true]:shadow-glow-md data-[focused=true]:ring-2 motion-safe:transition-[box-shadow,scale]"
    >
      <Image
        src={genre.image}
        alt=""
        fill
        preload={preload}
        sizes="(min-width: 1280px) 22vw, (min-width: 640px) 30vw, 48vw"
        placeholder={auraPlaceholder(genre.palette)}
        className="object-cover opacity-70 transition-opacity duration-(--duration-base) group-hover/genre:opacity-90"
      />
      <span
        aria-hidden
        className="absolute inset-0 mix-blend-screen"
        style={{ backgroundImage: auraGlow(genre.palette, 0.5) }}
      />
      <span
        aria-hidden
        className="absolute inset-0 bg-linear-to-t from-bg/90 via-bg/30 to-transparent"
      />
      <span
        className="absolute inset-x-4 bottom-3 flex [transform:translateZ(40px)] flex-col"
        aria-hidden
      >
        <span className="font-display text-lead font-semibold text-text-primary desktop:text-[1.5rem]">
          {genre.name}
        </span>{" "}
        <span className="text-caption text-text-secondary">{count}</span>
      </span>
    </motion.button>
  );
}
