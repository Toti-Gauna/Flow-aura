"use client";

import { Lock, Star } from "lucide-react";
import Image from "next/image";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { DecorativeText } from "@/components/ui";
import { RARITY, type CollectibleCard as Card } from "@/lib/collectibles";
import type { Locale } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils/cn";

/** Inclinación máxima siguiendo el puntero (grados). */
const TILT = 14;

/**
 * Inclinación y brillo según el puntero (variables CSS sobre la carta, sin re-render): la
 * carta gira hacia el puntero y la lámina y el reflejo se mueven con él.
 */
function tiltToPointer(event: ReactPointerEvent<HTMLElement>) {
  if (event.pointerType === "touch") return;
  const element = event.currentTarget;
  const rect = element.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  element.style.setProperty("--rx", `${((x - 0.5) * TILT * 2).toFixed(2)}deg`);
  element.style.setProperty("--ry", `${((0.5 - y) * TILT * 2).toFixed(2)}deg`);
  element.style.setProperty("--px", `${(x * 100).toFixed(1)}%`);
  element.style.setProperty("--py", `${(y * 100).toFixed(1)}%`);
}

function resetTilt(event: ReactPointerEvent<HTMLElement>) {
  for (const name of ["--rx", "--ry", "--px", "--py"]) {
    event.currentTarget.style.removeProperty(name);
  }
}

export function cardLabel(card: Card, locale: Locale): string {
  const rarity = RARITY[card.rarity].label[locale].toLowerCase();
  if (locale === "en") {
    return card.collected
      ? `Card ${card.number} of ${card.total}: ${card.title.name}, ${rarity}`
      : `Card ${card.number} of ${card.total}, ${rarity}, not collected yet`;
  }
  return card.collected
    ? `Carta ${card.number} de ${card.total}: ${card.title.name}, ${rarity}`
    : `Carta ${card.number} de ${card.total}, ${rarity}, sin conseguir`;
}

/**
 * Cara de una carta coleccionable: marco del color de la rareza, póster, número y estrellas.
 * Las raras en adelante tienen lámina holográfica que se mueve con la inclinación. Sin
 * conseguir: silueta apagada con candado.
 */
export function CardFace({ card, size = "md" }: { card: Card; size?: "md" | "lg" }) {
  const rarity = RARITY[card.rarity];
  const locale = useLocale();
  const [a, b, c] = rarity.frame;
  const large = size === "lg";
  return (
    <span
      className="absolute inset-0 overflow-hidden rounded-[7%/5%] p-[5%] shadow-[0_18px_50px_-18px_rgb(0_0_0/0.9)]"
      style={{ backgroundImage: `linear-gradient(145deg, ${a}, ${b} 55%, ${c})` }}
    >
      <span className="relative flex size-full flex-col overflow-hidden rounded-[5%/3.5%] bg-bg">
        <span className="relative flex-1">
          <Image
            src={card.title.images.poster}
            alt=""
            fill
            sizes={large ? "22rem" : "12rem"}
            className={cn(
              "object-cover",
              !card.collected && "[transform:scale(1.1)] opacity-25 blur-md grayscale",
            )}
          />
          <span className="absolute inset-x-0 top-0 flex items-center justify-between bg-linear-to-b from-bg/85 to-transparent px-[7%] pt-[5%] pb-[10%]">
            <DecorativeText
              text={`#${String(card.number).padStart(2, "0")}`}
              className={cn(
                "font-display font-bold tabular-nums",
                large ? "text-lead" : "text-caption",
              )}
            />
            <span className="flex gap-0.5" style={{ color: a }}>
              {Array.from({ length: rarity.stars }, (_, index) => (
                <Star
                  key={index}
                  aria-hidden
                  className={cn("fill-current", large ? "size-4" : "size-2.5")}
                />
              ))}
            </span>
          </span>
          {!card.collected && (
            <span className="absolute inset-0 grid place-items-center">
              <span className="grid size-12 place-items-center rounded-full bg-bg/70 ring-1 ring-white/15">
                <Lock aria-hidden className="size-5 text-text-secondary" />
              </span>
            </span>
          )}
        </span>
        <span
          className={cn(
            "flex flex-col gap-0.5 bg-surface-1 px-[7%] py-[6%]",
            large ? "text-body" : "text-caption",
          )}
        >
          <span className="truncate font-display font-semibold text-text-primary">
            {card.collected ? card.title.name : "???"}
          </span>{" "}
          <span className="truncate text-[0.8em] tracking-[0.08em] uppercase" style={{ color: a }}>
            {rarity.label[locale]}
          </span>
        </span>
      </span>
      {card.collected && rarity.foil && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-45 mix-blend-color-dodge transition-[background-position] duration-150"
          style={{
            backgroundImage:
              "repeating-linear-gradient(115deg, #ff4d8d 0%, #ffd76a 8%, #4dffb8 16%, #4dc3ff 24%, #b04dff 32%, #ff4d8d 40%)",
            backgroundSize: "240% 240%",
            backgroundPosition: "var(--px, 50%) var(--py, 50%)",
          }}
        />
      )}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 mix-blend-overlay"
        style={{
          backgroundImage:
            "radial-gradient(circle at var(--px, 30%) var(--py, 20%), rgb(255 255 255 / 0.55), transparent 50%)",
        }}
      />
    </span>
  );
}

/**
 * Carta en 3D: perspectiva con inclinación hacia el puntero; con el control remoto, la
 * carta enfocada se balancea sola. `children` es el contenedor interactivo (botón o link).
 */
export function TiltCard({
  card,
  size = "md",
  className,
  children,
}: {
  card: Card;
  size?: "md" | "lg";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span
      onPointerMove={tiltToPointer}
      onPointerLeave={resetTilt}
      className={cn(
        "relative block aspect-[5/7] [transform:perspective(900px)_rotateX(var(--ry,0deg))_rotateY(var(--rx,0deg))] transition-transform duration-200 ease-out [transform-style:preserve-3d]",
        className,
      )}
    >
      <CardFace card={card} size={size} />
      {children}
    </span>
  );
}
