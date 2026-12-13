"use client";

import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { FocusableButton } from "@/components/tv";
import { cn } from "@/lib/utils/cn";

/**
 * Piezas comunes de los juegos de sala donde la tele es la autoridad (Gran Barrio y
 * Sabelotodo): el estado de la partida que sobrevive a recargar la tele, el reloj, las opciones
 * de la sala de espera y el podio final.
 */

/**
 * Estado de la partida en la pantalla grande. Vive en un ref (las entradas de los celulares
 * llegan fuera del render y se aplican en orden) y se refleja en un `useState` para pintar.
 * Cada cambio se guarda en `sessionStorage` con el código de la sala: si la tele se recarga,
 * la sala se recupera (`useSalaHost`) y la partida sigue donde estaba.
 */
export function useHostGame<S>(
  slug: string,
  code: string | null,
  valid: (value: unknown) => value is S,
): [S | null, (change: (state: S | null) => S | null) => void] {
  const [state, setState] = useState<S | null>(null);
  const ref = useRef<S | null>(null);
  const restored = useRef(false);
  const key = code ? `flow-aura:${slug}:${code}` : null;

  useEffect(() => {
    if (!key || restored.current) return;
    restored.current = true;
    try {
      const saved: unknown = JSON.parse(window.sessionStorage.getItem(key) ?? "null");
      if (valid(saved) && ref.current === null) {
        ref.current = saved;
        // La partida guardada solo existe en el navegador de la tele.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setState(saved);
      }
    } catch {
      // Sin almacenamiento o dato roto: partida nueva.
    }
  }, [key, valid]);

  const update = useCallback(
    (change: (state: S | null) => S | null) => {
      const next = change(ref.current);
      if (next === ref.current) return;
      ref.current = next;
      setState(next);
      if (!key) return;
      try {
        if (next === null) window.sessionStorage.removeItem(key);
        else window.sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Ver arriba.
      }
    },
    [key],
  );
  return [state, update];
}

/**
 * Milisegundos que faltan para `deadline`. En el celular, `at` es la hora de la tele cuando
 * publicó el estado: así el reloj no depende de que los dos relojes estén en hora.
 */
export function useRemaining(deadline: number | null, at?: number): number {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (deadline === null) return;
    const end = at === undefined ? deadline : Date.now() + (deadline - at);
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 200);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [deadline, at]);
  return deadline === null ? 0 : left;
}

/** Vibración corta del celular al tocar (si el navegador la tiene). */
export function buzz(pattern: number | number[] = 12): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Sin vibración.
  }
}

export interface Choice<T extends string | number> {
  value: T;
  label: string;
}

/** Opción de la sala de espera: una fila de píldoras, navegable con el control remoto. */
export function OptionGroup<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly Choice<T>[];
  onChange(value: T): void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <p className="eyebrow">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <FocusableButton
              key={option.value}
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={cn(
                "min-h-11 rounded-full px-4 text-body font-semibold transition-[background-color,color,transform] duration-(--duration-fast) ease-(--ease-spring) active:scale-[0.96]",
                selected
                  ? "bg-aura-1/24 text-text-primary inset-ring inset-ring-aura-1/70"
                  : "glass-flat text-text-secondary hover:text-text-primary",
              )}
            >
              {option.label}
            </FocusableButton>
          );
        })}
      </div>
    </div>
  );
}

/** Barra de tiempo que se vacía (solo `transform`). */
export function TimeBar({
  left,
  total,
  className,
}: {
  left: number;
  total: number;
  className?: string;
}) {
  const ratio = total > 0 ? Math.min(1, Math.max(0, left / total)) : 0;
  return (
    <div
      aria-hidden
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-white/10", className)}
    >
      <div
        className={cn(
          "h-full origin-left rounded-full transition-transform duration-200 ease-linear",
          ratio < 0.25 ? "bg-warning" : "bg-aura",
        )}
        style={{ transform: `scaleX(${ratio})` }}
      />
    </div>
  );
}

export interface PodiumEntry {
  id: string;
  name: string;
  color: string;
  /** Lo que se muestra debajo del nombre (puntos, patrimonio). */
  score: string;
  /** Detalle chico (opcional). */
  note?: string;
}

const STEP_HEIGHT = ["h-44", "h-32", "h-24"];
const MEDAL = [
  "from-[#ffe9a3] to-[#f5b83d]",
  "from-[#eef2f7] to-[#a9b4c4]",
  "from-[#f3c9a5] to-[#c47f4d]",
];

/** Podio final: los tres primeros en escalones de luz y el resto en una lista. */
export function Podium({
  entries,
  icon,
}: {
  entries: readonly PodiumEntry[];
  icon?: (entry: PodiumEntry) => ReactNode;
}) {
  const reduce = usePrefersReducedMotion();
  const top = entries.slice(0, 3);
  // En pantalla: 2.º, 1.º, 3.º.
  const order = [1, 0, 2].filter((place) => top[place]);
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <ol className="flex items-end justify-center gap-4">
        {order.map((place) => {
          const entry = top[place]!;
          return (
            <motion.li
              key={entry.id}
              data-place={place + 1}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : 0.25 + (2 - place) * 0.35, duration: 0.5 }}
              className="flex w-40 flex-col items-center gap-3 tv:w-52"
            >
              <span
                className="grid size-16 place-items-center rounded-full text-title font-bold text-bg ring-2 ring-white/30"
                style={{ backgroundColor: entry.color }}
              >
                {icon ? icon(entry) : entry.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="flex flex-col items-center text-center leading-tight">
                <span className="max-w-full truncate font-display text-lead font-semibold">
                  {entry.name}
                </span>
                <span className="text-body font-semibold text-text-secondary tabular-nums">
                  {entry.score}
                </span>
              </span>
              <span
                className={cn(
                  "flex w-full items-start justify-center rounded-t-lg bg-linear-to-b pt-3 inset-ring inset-ring-white/15",
                  place === 0 ? "from-aura-1/45 to-aura-1/5" : "from-white/16 to-white/3",
                  STEP_HEIGHT[place],
                )}
              >
                <span
                  className={cn(
                    "grid size-10 place-items-center rounded-full bg-linear-to-b font-display text-lead font-bold text-bg",
                    MEDAL[place],
                  )}
                >
                  {place + 1}
                </span>
              </span>
            </motion.li>
          );
        })}
      </ol>
      {entries.length > 3 ? (
        <ol start={4} className="flex w-full max-w-md flex-col gap-1.5">
          {entries.slice(3).map((entry, index) => (
            <li
              key={entry.id}
              className="glass-flat flex items-center gap-3 rounded-full py-1.5 pr-5 pl-2 text-body"
            >
              <span className="w-6 text-center font-semibold text-text-secondary tabular-nums">
                {index + 4}
              </span>
              <span
                aria-hidden
                className="size-3 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              <span className="min-w-0 flex-1 truncate font-semibold">{entry.name}</span>
              <span className="text-text-secondary tabular-nums">{entry.score}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
