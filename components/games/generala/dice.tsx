"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import { usePrefersReducedMotion } from "@/components/motion";
import { cn } from "@/lib/utils/cn";

/**
 * Dados de los juegos de mesa (los usan la Generala y el Ludo).
 *
 * - `DieFace`: una cara plana con sus puntos (el celular y las tablas).
 * - `Die3D`: un cubo de verdad (CSS 3D) que gira hasta mostrar el valor: el dado de la tele.
 * - `useTumble`: mientras "rueda", muestra caras al azar y después el valor real.
 *
 * Sin sombras: el volumen sale del degradé de cada cara, un filo claro y la perspectiva.
 */

/** Puntos de cada cara en una grilla de 3×3 (0…8, por filas). */
const PIPS: Readonly<Record<number, readonly number[]>> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const FACE_SURFACE =
  "bg-[linear-gradient(145deg,#ffffff_0%,#eef0fa_38%,#c3c6dc_100%)] inset-ring inset-ring-white/70";

function Pips({ value, color }: { value: number; color?: string }) {
  const on = PIPS[value] ?? [];
  return (
    <span aria-hidden className="grid size-full grid-cols-3 grid-rows-3 p-[14%]">
      {Array.from({ length: 9 }, (_, cell) => (
        <span key={cell} className="grid place-items-center">
          {on.includes(cell) ? (
            <span
              className="size-[72%] rounded-full"
              style={{
                background: `radial-gradient(circle at 35% 30%, color-mix(in oklab, ${color ?? "#3a3a55"} 70%, white) 0%, ${color ?? "#16161f"} 55%, color-mix(in oklab, ${color ?? "#0b0b12"} 70%, black) 100%)`,
              }}
            />
          ) : null}
        </span>
      ))}
    </span>
  );
}

export interface DieFaceProps {
  /** 1…6; `null` dibuja la cara vacía (todavía no se tiró). */
  value: number | null;
  /** Color de los puntos (por defecto, tinta oscura). */
  pip?: string;
  className?: string;
  style?: CSSProperties;
}

/** Cara plana de un dado. El tamaño lo da `className` (`size-16`…). */
export function DieFace({ value, pip, className, style }: DieFaceProps) {
  return (
    <span
      className={cn(
        "relative inline-block aspect-square rounded-[22%]",
        value === null ? "bg-white/8 inset-ring inset-ring-white/20" : FACE_SURFACE,
        className,
      )}
      style={style}
    >
      {value === null ? null : <Pips value={value} color={pip} />}
    </span>
  );
}

/** Giro del cubo (grados) que deja cada cara al frente. */
const FACE_ROTATION: Readonly<Record<number, { x: number; y: number }>> = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: -90 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
  5: { x: 0, y: 90 },
  6: { x: 0, y: 180 },
};

/** Dónde va cada cara del cubo (la mitad del lado se suma como translateZ). */
const FACE_PLACEMENT: readonly { value: number; transform: string }[] = [
  { value: 1, transform: "" },
  { value: 6, transform: "rotateY(180deg)" },
  { value: 2, transform: "rotateY(90deg)" },
  { value: 5, transform: "rotateY(-90deg)" },
  { value: 3, transform: "rotateX(90deg)" },
  { value: 4, transform: "rotateX(-90deg)" },
];

export const DIE_ROLL_MS = 900;

export interface Die3DProps {
  value: number;
  /** Cambia en cada tiro: el cubo da unas vueltas antes de mostrar el valor. */
  rollKey: number;
  /** Este dado no se tira (guardado): no gira aunque cambie `rollKey`. */
  still?: boolean;
  /** Variación entre dados (índice): cada uno gira distinto. */
  variant?: number;
  pip?: string;
  /** Lado, en cualquier unidad CSS. */
  size?: string;
  className?: string;
}

/** Dado en 3D: seis caras con sus puntos sobre un cubo que rueda hasta el valor. */
export function Die3D({
  value,
  rollKey,
  still = false,
  variant = 0,
  pip,
  size = "6rem",
  className,
}: Die3DProps) {
  const reduce = usePrefersReducedMotion();
  // Vueltas acumuladas: siempre gira hacia adelante, también si sale el mismo número.
  const [spin, setSpin] = useState({ key: rollKey, x: 0, y: 0 });
  if (spin.key !== rollKey) {
    setSpin(
      still || reduce
        ? { ...spin, key: rollKey }
        : {
            key: rollKey,
            x: spin.x + 360 * (1 + ((rollKey + variant) % 2)),
            y: spin.y + 360 * (1 + ((rollKey + variant * 3) % 3)),
          },
    );
  }
  const face = FACE_ROTATION[value] ?? FACE_ROTATION[1]!;
  const half = `calc(${size} / 2)`;
  return (
    <span
      role="img"
      aria-label={String(value)}
      className={cn("inline-block", className)}
      style={{ width: size, height: size, perspective: `calc(${size} * 5)` }}
    >
      <span
        className="block size-full [transform-style:preserve-3d]"
        style={{ transform: "rotateX(-16deg) rotateY(-18deg)" }}
      >
        <span
          className="relative block size-full [transform-style:preserve-3d] motion-reduce:transition-none"
          style={{
            transform: `rotateX(${face.x + spin.x}deg) rotateY(${face.y + spin.y}deg)`,
            transition: `transform ${DIE_ROLL_MS + variant * 70}ms cubic-bezier(0.16, 0.84, 0.3, 1)`,
          }}
        >
          {/* Núcleo oscuro: tapa las rendijas de las esquinas redondeadas. */}
          {FACE_PLACEMENT.map((placement) => (
            <span
              key={`core-${placement.value}`}
              aria-hidden
              className="absolute inset-[6%] bg-[#9a9db8]"
              style={{ transform: `${placement.transform} translateZ(calc(${half} * 0.86))` }}
            />
          ))}
          {FACE_PLACEMENT.map((placement) => (
            <span
              key={placement.value}
              aria-hidden
              className={cn(
                "absolute inset-0 rounded-[16%] [backface-visibility:hidden]",
                FACE_SURFACE,
              )}
              style={{ transform: `${placement.transform} translateZ(${half})` }}
            >
              <Pips value={placement.value} color={pip} />
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}

const TUMBLE_MS = 700;
const TUMBLE_TICK_MS = 70;

/**
 * Para el celular: cuando cambia `seq` (hubo un tiro), devuelve caras al azar por un rato y
 * después las reales. `rolling` avisa que todavía está rodando (para no mostrar opciones
 * antes de que la tele termine de animar). `moving[i] === false` deja quieto ese dado.
 */
export function useTumble(
  seq: number,
  values: readonly number[],
  moving?: readonly boolean[],
): { faces: readonly number[]; rolling: boolean } {
  const reduce = usePrefersReducedMotion();
  const [tumble, setTumble] = useState<{ seq: number; faces: number[] | null }>({
    seq,
    faces: null,
  });
  if (tumble.seq !== seq) {
    // Tiro nuevo: arranca con caras cambiadas (sin azar en el render) y el efecto las mueve.
    setTumble({
      seq,
      faces: reduce
        ? null
        : values.map((value, index) =>
            moving?.[index] === false ? value : ((value + seq + index) % 6) + 1,
          ),
    });
  }
  const latest = useRef({ values, moving });
  useEffect(() => {
    latest.current = { values, moving };
  });
  // El valor con el que se montó no rueda (una recarga muestra el dado ya tirado).
  const mounted = useRef(seq);
  useEffect(() => {
    if (reduce || mounted.current === seq) return;
    const interval = setInterval(() => {
      const { values: now, moving: free } = latest.current;
      setTumble({
        seq,
        faces: now.map((value, index) =>
          free?.[index] === false ? value : 1 + Math.floor(Math.random() * 6),
        ),
      });
    }, TUMBLE_TICK_MS);
    const stop = setTimeout(() => {
      clearInterval(interval);
      mounted.current = seq;
      setTumble({ seq, faces: null });
    }, TUMBLE_MS);
    return () => {
      clearInterval(interval);
      clearTimeout(stop);
    };
  }, [seq, reduce]);
  const active = tumble.seq === seq ? tumble.faces : null;
  return { faces: active ?? values, rolling: tumble.seq !== seq || active !== null };
}
