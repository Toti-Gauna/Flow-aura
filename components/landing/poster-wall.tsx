import Image from "next/image";

import { cn } from "@/lib/utils/cn";

const COLUMNS = 7;

/**
 * Pared de pósters inclinada (versión 2D de la landing, y fondo mientras carga la 3D): siete
 * columnas que se deslizan en sentidos opuestos. Con movimiento reducido o en `lite`, quieta.
 */
export function PosterWall({
  posters,
  className,
}: {
  posters: readonly string[];
  className?: string;
}) {
  const columns = Array.from({ length: COLUMNS }, (_, column) =>
    Array.from(
      { length: 5 },
      (_, row) => posters[(column * 5 + row) % Math.max(1, posters.length)],
    ),
  );
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div className="absolute inset-[-25%_-15%] grid [transform:perspective(1400px)_rotateX(26deg)_rotateZ(-10deg)] grid-cols-7 gap-3 sm:gap-5">
        {columns.map((column, index) => (
          <div key={index} className="overflow-hidden">
            <div
              className="flex animate-poster-drift flex-col gap-3 motion-reduce:animate-none sm:gap-5 lite:animate-none"
              style={{
                animationDuration: `${60 + (index % 3) * 18}s`,
                animationDirection: index % 2 === 0 ? "normal" : "reverse",
              }}
            >
              {[...column, ...column].map((src, row) =>
                src ? (
                  <div
                    key={row}
                    className="relative aspect-[2/3] overflow-hidden rounded-lg bg-surface-2 opacity-70 ring-1 ring-white/10"
                  >
                    <Image src={src} alt="" fill sizes="14vw" className="object-cover" />
                  </div>
                ) : null,
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
