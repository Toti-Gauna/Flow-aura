"use client";

import { useId } from "react";

import {
  HOME_PROGRESS,
  STAR_INDEXES,
  START_INDEXES,
  TRACK,
  YARD,
  laneCells,
  rotateCell,
  tokenCell,
  type Cell,
  type Seat,
} from "@/lib/games/ludo/board";
import type { LudoPlayer } from "@/lib/games/ludo/engine";
import { cn } from "@/lib/utils/cn";

/**
 * Tablero de Ludo en SVG: vidrio oscuro, pasillos de color con luz propia y fichas como
 * discos brillantes numerados (1…4, para elegirlas desde el celular). Sin sombras ni
 * filtros: el volumen sale de degradés, filos de 1px y luminancia.
 */
const UNIT = 10;
const SIZE = 150;
const SEATS: readonly Seat[] = [0, 1, 2, 3];
const NEUTRAL = "#5d5d78";

const center = (cell: Cell) => ({ x: cell.col * UNIT + UNIT / 2, y: cell.row * UNIT + UNIT / 2 });

/** Estrella de 5 puntas centrada en (0,0). */
const STAR = (() => {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? 2.7 : 1.15;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    points.push(
      `${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`,
    );
  }
  return points.join(" ");
})();

/** Corrimiento de las fichas que comparten casilla. */
const STACK: Readonly<Record<number, readonly [number, number][]>> = {
  2: [
    [-2.1, 0],
    [2.1, 0],
  ],
  3: [
    [-2.1, 1.6],
    [2.1, 1.6],
    [0, -2],
  ],
  4: [
    [-2.1, -2.1],
    [2.1, -2.1],
    [-2.1, 2.1],
    [2.1, 2.1],
  ],
};

export interface LudoBoardProps {
  players: readonly LudoPlayer[];
  /** Avance que se dibuja de cada ficha (durante una animación va paso a paso). */
  tokens: Readonly<Record<string, readonly number[]>>;
  /** Id de quien juega (su esquina y su triángulo brillan más). */
  turn: string | null;
  /** Fichas de quien juega que se pueden mover (laten). */
  movable: readonly number[];
  /** Duración de cada paso de una ficha, en ms. */
  stepMs: number;
  label: string;
  className?: string;
}

export function LudoBoard({
  players,
  tokens,
  turn,
  movable,
  stepMs,
  label,
  className,
}: LudoBoardProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const bySeat = new Map(players.map((player) => [player.seat, player]));
  const colorOf = (seat: Seat) => bySeat.get(seat)?.color ?? NEUTRAL;
  const turnSeat = players.find((player) => player.id === turn)?.seat ?? null;

  // Cuántas fichas hay en cada casilla (para abrirlas en abanico).
  const placed = players.flatMap((player) =>
    (tokens[player.id] ?? []).map((progress, token) => {
      const cell = tokenCell(player.seat, token, progress);
      const shared = progress > YARD && progress < HOME_PROGRESS;
      return { player, token, progress, cell, key: shared ? `${cell.col},${cell.row}` : null };
    }),
  );
  const groups = new Map<string, number>();
  const order = new Map<string, number>();
  for (const item of placed) {
    if (!item.key) continue;
    order.set(`${item.player.id}:${item.token}`, groups.get(item.key) ?? 0);
    groups.set(item.key, (groups.get(item.key) ?? 0) + 1);
  }
  // Las de quien juega van arriba.
  const drawn = [...placed].sort(
    (a, b) => Number(a.player.id === turn) - Number(b.player.id === turn),
  );

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={label}
      className={cn("block aspect-square select-none", className)}
    >
      <defs>
        <linearGradient id={`${uid}-base`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1c1c2e" />
          <stop offset="0.5" stopColor="#11111c" />
          <stop offset="1" stopColor="#0a0a12" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.42" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.22" />
        </linearGradient>
        <radialGradient id={`${uid}-gloss`} cx="0.35" cy="0.28" r="0.75">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.22" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="0.6" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.38" />
        </radialGradient>
        {SEATS.map((seat) => {
          const color = colorOf(seat);
          return (
            <g key={seat}>
              <radialGradient id={`${uid}-yard-${seat}`} cx="0.5" cy="0.5" r="0.75">
                <stop offset="0" stopColor={color} stopOpacity="0.5" />
                <stop offset="0.65" stopColor={color} stopOpacity="0.2" />
                <stop offset="1" stopColor={color} stopOpacity="0.08" />
              </radialGradient>
              <linearGradient id={`${uid}-lane-${seat}`} x1="0" y1="0" x2="1" y2="1">
                <stop
                  offset="0"
                  style={{ stopColor: `color-mix(in oklab, ${color} 72%, white)` }}
                />
                <stop offset="1" stopColor={color} />
              </linearGradient>
            </g>
          );
        })}
      </defs>

      <rect
        x="0.4"
        y="0.4"
        width={SIZE - 0.8}
        height={SIZE - 0.8}
        rx="7"
        fill={`url(#${uid}-base)`}
      />

      {/* Casas de espera: una por esquina. */}
      {SEATS.map((seat) => {
        const taken = bySeat.has(seat);
        const color = colorOf(seat);
        const origin = rotateCell({ col: 2.5, row: 2.5 }, seat);
        const { x, y } = center(origin);
        const active = turnSeat === seat;
        return (
          <g key={seat} opacity={taken ? 1 : 0.45}>
            <rect
              x={x - 27}
              y={y - 27}
              width="54"
              height="54"
              rx="9"
              fill={`url(#${uid}-yard-${seat})`}
              stroke={color}
              strokeOpacity={active ? 0.95 : 0.4}
              strokeWidth={active ? 0.9 : 0.4}
              className="transition-[stroke-opacity,stroke-width] duration-(--duration-slow)"
            />
            <rect
              x={x - 17.5}
              y={y - 17.5}
              width="35"
              height="35"
              rx="8"
              fill="#07070b"
              fillOpacity="0.55"
              stroke="#ffffff"
              strokeOpacity="0.14"
              strokeWidth="0.3"
            />
            {[0, 1, 2, 3].map((token) => {
              const slot = center(tokenCell(seat, token, YARD));
              return (
                <circle
                  key={token}
                  cx={slot.x}
                  cy={slot.y}
                  r="4.6"
                  fill={color}
                  fillOpacity="0.14"
                  stroke={color}
                  strokeOpacity="0.55"
                  strokeWidth="0.35"
                />
              );
            })}
          </g>
        );
      })}

      {/* Pista. */}
      {TRACK.map((cell, index) => {
        const startSeat = START_INDEXES.indexOf(index);
        const star = STAR_INDEXES.includes(index);
        const { x, y } = center(cell);
        const color = startSeat >= 0 ? colorOf(startSeat as Seat) : null;
        return (
          <g key={index}>
            <rect
              x={x - 4.55}
              y={y - 4.55}
              width="9.1"
              height="9.1"
              rx="2.2"
              fill={color ? `url(#${uid}-lane-${startSeat})` : "#ffffff"}
              fillOpacity={color ? 0.92 : star ? 0.1 : 0.055}
              stroke="#ffffff"
              strokeOpacity={color ? 0.5 : 0.13}
              strokeWidth="0.3"
            />
            {star || color ? (
              <polygon
                points={STAR}
                transform={`translate(${x} ${y})`}
                fill={color ? "#07070b" : "#ffffff"}
                fillOpacity={color ? 0.42 : 0.5}
              />
            ) : null}
          </g>
        );
      })}

      {/* Pasillos de color y triángulos de llegada. */}
      {SEATS.map((seat) => {
        const taken = bySeat.has(seat);
        const active = turnSeat === seat;
        const corners = [
          rotateCell({ col: 5.5, row: 5.5 }, seat),
          rotateCell({ col: 5.5, row: 8.5 }, seat),
          { col: 7, row: 7 },
        ]
          .map(center)
          .map((p) => `${p.x},${p.y}`)
          .join(" ");
        return (
          <g key={seat} opacity={taken ? 1 : 0.28}>
            {laneCells(seat).map((cell, index) => {
              const { x, y } = center(cell);
              return (
                <rect
                  key={index}
                  x={x - 4.55}
                  y={y - 4.55}
                  width="9.1"
                  height="9.1"
                  rx="2.2"
                  fill={`url(#${uid}-lane-${seat})`}
                  fillOpacity={0.55 + index * 0.09}
                  stroke="#ffffff"
                  strokeOpacity="0.4"
                  strokeWidth="0.3"
                />
              );
            })}
            <polygon
              points={corners}
              fill={`url(#${uid}-lane-${seat})`}
              fillOpacity={active ? 1 : 0.78}
              stroke="#07070b"
              strokeWidth="0.7"
              strokeLinejoin="round"
              className="transition-[fill-opacity] duration-(--duration-slow)"
            />
          </g>
        );
      })}
      <circle
        cx="75"
        cy="75"
        r="2.6"
        fill="#07070b"
        stroke="#ffffff"
        strokeOpacity="0.5"
        strokeWidth="0.3"
      />

      <rect
        x="0.4"
        y="0.4"
        width={SIZE - 0.8}
        height={SIZE - 0.8}
        rx="7"
        fill="none"
        stroke={`url(#${uid}-rim)`}
        strokeWidth="0.5"
      />

      {/* Fichas. */}
      {drawn.map(({ player, token, progress, cell, key }) => {
        const count = key ? (groups.get(key) ?? 1) : 1;
        const offset =
          count > 1
            ? STACK[Math.min(4, count)]![(order.get(`${player.id}:${token}`) ?? 0) % 4]!
            : [0, 0];
        const { x, y } = center(cell);
        const home = progress >= HOME_PROGRESS;
        const scale = home ? 0.62 : count > 1 ? 0.74 : 1;
        const pulse = player.id === turn && movable.includes(token);
        return (
          <g
            key={`${player.id}:${token}`}
            data-token={`${player.id}:${token}`}
            data-progress={progress}
            style={{
              transform: `translate(${x + offset[0]!}px, ${y + offset[1]!}px) scale(${scale})`,
              transition: `transform ${progress === YARD ? stepMs * 3 : stepMs}ms var(--ease-standard)`,
            }}
          >
            {pulse ? (
              <circle
                r="5.6"
                fill="none"
                stroke="#ffffff"
                strokeWidth="0.7"
                className="animate-pulse motion-reduce:animate-none"
              />
            ) : null}
            <circle r="4" fill={player.color} />
            <circle r="4" fill={`url(#${uid}-gloss)`} />
            <circle r="4" fill="none" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="0.45" />
            <circle
              r="2.5"
              fill="#07070b"
              fillOpacity="0.28"
              stroke="#ffffff"
              strokeOpacity="0.35"
              strokeWidth="0.25"
            />
            <text
              y="1.25"
              textAnchor="middle"
              fontSize="3.5"
              fontWeight="800"
              fill="#ffffff"
              className="font-display"
            >
              {token + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
