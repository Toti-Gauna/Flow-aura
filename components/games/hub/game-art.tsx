import type { CSSProperties } from "react";

import { cn } from "@/lib/utils/cn";

import { FALLBACK_GAME_ICON, GAME_ICONS } from "./icons";

/** Animación del barrido de luz de las tarjetas (una sola regla, la comparten todas). */
export const GAME_ART_CSS = `
@keyframes game-sweep {
  0%, 62% { transform: translateX(-160%) skewX(-18deg); }
  100% { transform: translateX(360%) skewX(-18deg); }
}
.game-sweep { animation: game-sweep 7s cubic-bezier(0.2, 0, 0, 1) infinite; }
@media (prefers-reduced-motion: reduce) { .game-sweep { animation: none; opacity: 0; } }
`;

/** Fondo generado con los dos colores del juego: dos focos de luz sobre un degradé. */
export function gameGradient([from, to]: readonly [string, string]): string {
  return [
    `radial-gradient(90% 120% at 92% 0%, ${to} 0%, transparent 62%)`,
    `radial-gradient(80% 110% at 0% 100%, ${from} 0%, transparent 68%)`,
    `linear-gradient(135deg, color-mix(in oklab, ${from} 70%, #07070b), color-mix(in oklab, ${to} 55%, #07070b))`,
  ].join(", ");
}

/**
 * Arte de un juego: degradé con sus dos colores, anillos de luz, el ícono gigante y un
 * barrido de luz lento. Con textura (`art`), la imagen va encima del degradé (que queda de
 * respaldo mientras carga). Decorativo: no se anuncia.
 */
export function GameArt({
  colors,
  icon,
  art,
  delay = 0,
  size = "card",
  className,
}: {
  colors: readonly [string, string];
  icon: string;
  art?: string;
  /** Desfase del barrido, en segundos (para que las tarjetas no brillen todas a la vez). */
  delay?: number;
  size?: "card" | "hero";
  className?: string;
}) {
  const Icon = GAME_ICONS[icon] ?? FALLBACK_GAME_ICON;
  const hero = size === "hero";
  return (
    <span
      aria-hidden
      className={cn("absolute inset-0 overflow-hidden", className)}
      style={{ backgroundImage: gameGradient(colors) }}
    >
      {art ? (
        <span
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${JSON.stringify(art)})` }}
        />
      ) : (
        <>
          {/* Anillos de luz concéntricos detrás del ícono. */}
          <span
            className={cn(
              "absolute rounded-full opacity-60",
              hero
                ? "-top-[30%] -right-[8%] aspect-square h-[160%]"
                : "-top-[45%] -right-[30%] aspect-square h-[150%]",
            )}
            style={{
              backgroundImage:
                "repeating-radial-gradient(circle, rgb(255 255 255 / 0.16) 0 1px, transparent 1px 12%)",
              maskImage: "radial-gradient(circle, black 20%, transparent 70%)",
            }}
          />
          <Icon
            strokeWidth={hero ? 0.9 : 1.1}
            className={cn(
              "absolute text-white/85",
              hero
                ? "top-1/2 right-[6%] size-[min(48%,22rem)] -translate-y-1/2 -rotate-6 max-sm:top-[30%] max-sm:right-[-6%] max-sm:size-[62%] max-sm:opacity-60"
                : "top-[22%] right-[5%] size-[40%] -rotate-6 transition-transform duration-(--duration-slow) ease-(--ease-emphasized) group-hover/game:scale-110 group-hover/game:-rotate-3 group-focus-visible/game:scale-110 group-data-[focused=true]/game:scale-110",
            )}
          />
        </>
      )}
      <span
        className="game-sweep absolute inset-y-0 left-0 w-1/3 bg-linear-to-r from-transparent via-white/22 to-transparent mix-blend-overlay lite:hidden"
        style={{ animationDelay: `${delay}s` } as CSSProperties}
      />
    </span>
  );
}
