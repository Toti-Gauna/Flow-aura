"use client";

import { useEffect, useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { CUADRA_COLORS, SPACE_COUNT, SPACES, type SpaceKind } from "@/lib/games/gran-barrio/board";
import type { BarrioPublicView } from "@/lib/games/gran-barrio/engine";
import { seededRandom } from "@/lib/games/random";

import { copy, money, spaceShort } from "./copy";
import { TokenGlyph } from "./tokens";

/**
 * El tablero de Gran Barrio: un anillo de 28 casilleros alrededor de la plaza, dibujado en SVG
 * como un mapa nocturno. Sin sombras: la profundidad sale de degradados, filos de 1 px y luz.
 * La Plaza queda abajo y se avanza en sentido horario.
 */
const C = 500;
const STEP = 360 / SPACE_COUNT;
const GAP = 0.55;
const R_OUT = 490;
const R_BAND = 470;
const R_IN = 306;
const R_OWNER = 319;

const fix = (value: number) => Math.round(value * 10) / 10;
const polar = (r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [fix(C + r * Math.cos(a)), fix(C + r * Math.sin(a))];
};
const angleOf = (space: number) => 90 + space * STEP;

function ring(r0: number, r1: number, a0: number, a1: number): string {
  const [x0, y0] = polar(r1, a0);
  const [x1, y1] = polar(r1, a1);
  const [x2, y2] = polar(r0, a1);
  const [x3, y3] = polar(r0, a0);
  return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
}

const BAND: Record<Exclude<SpaceKind, "lot">, string> = {
  plaza: "#00ddb3",
  line: "#e2e8f0",
  service: "#94a3b8",
  surprise: "#e879f9",
  siesta: "#818cf8",
};

/** Glifos de los casilleros especiales (caja 24×24, trazo). */
const ICONS: Record<Exclude<SpaceKind, "lot">, string> = {
  plaza: "M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 14v7M8 21h8",
  line: "M7 5h10a2 2 0 0 1 2 2v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a2 2 0 0 1 2-2zM5 11h14M8.5 17v2M15.5 17v2",
  service: "M13 3 6 13h5l-1 8 7-10h-5z",
  surprise: "M12 3l2 6.5 6.5 2.5-6.5 2.5-2 6.5-2-6.5L3.5 12 10 9.5z",
  siesta: "M19 14.5A8 8 0 1 1 9.5 5a6.5 6.5 0 0 0 9.5 9.5z",
};

interface Tile {
  space: number;
  kind: SpaceKind;
  body: string;
  band: string;
  owner: string;
  color: string;
  /** Giro para que el texto se lea derecho. */
  turn: number;
  name: [number, number];
  price: [number, number];
  icon: [number, number];
}

const TILES: readonly Tile[] = SPACES.map((info, space) => {
  const angle = angleOf(space);
  const a0 = angle - STEP / 2 + GAP;
  const a1 = angle + STEP / 2 - GAP;
  const upright = Math.sin((angle * Math.PI) / 180) >= -0.01;
  return {
    space,
    kind: info.kind,
    body: ring(R_IN, R_OUT, a0, a1),
    band: ring(R_BAND, R_OUT, a0, a1),
    owner: ring(R_IN, R_OWNER, a0, a1),
    color: info.kind === "lot" ? CUADRA_COLORS[info.cuadra]! : BAND[info.kind],
    turn: fix(upright ? angle - 90 : angle + 90),
    name: polar(info.kind === "lot" ? 438 : 426, angle),
    price: polar(info.kind === "lot" ? 417 : 405, angle),
    icon: polar(450, angle),
  };
});

/** Dónde va la ficha `k` de las `n` que comparten un casillero. */
function tokenSpot(space: number, k: number, n: number): [number, number] {
  const angle = angleOf(space);
  const perRow = n <= 2 ? n : n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / perRow);
  const row = Math.floor(k / perRow);
  const inRow = Math.min(perRow, n - row * perRow);
  const column = k % perRow;
  const spread = perRow === 3 ? 3.9 : 3.3;
  const offset = (column - (inRow - 1) / 2) * spread;
  const radius = rows === 1 ? 368 : row === 0 ? 384 : 348;
  return polar(radius, angle + offset);
}

/** El plano de la ciudad en el centro: calles, avenidas, el río y luces, siempre igual. */
const CITY = (() => {
  const random = seededRandom(2024);
  const streets: string[] = [];
  for (const tilt of [24, 114]) {
    for (let offset = -280; offset <= 280; offset += 47) {
      const [x0, y0] = rotate(-320, offset, tilt);
      const [x1, y1] = rotate(320, offset, tilt);
      streets.push(`M${x0} ${y0}L${x1} ${y1}`);
    }
  }
  const lights = Array.from({ length: 90 }, () => {
    const r = Math.sqrt(random()) * 285;
    const a = random() * Math.PI * 2;
    return {
      x: fix(C + r * Math.cos(a)),
      y: fix(C + r * Math.sin(a)),
      r: fix(0.9 + random() * 1.4),
      o: fix(0.25 + random() * 0.5),
      warm: random() < 0.7,
    };
  });
  return { streets: streets.join(""), lights };
})();

function rotate(x: number, y: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [fix(C + x * Math.cos(a) - y * Math.sin(a)), fix(C + x * Math.sin(a) + y * Math.cos(a))];
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Textura opcional del tablero: si `public/textures/manifest.json` lista `gran-barrio-board`,
 * devuelve la URL de `gran-barrio-board.webp`; si no, `null` (se ve el tablero dibujado).
 */
export function useBoardTexture(): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${BASE}/textures/manifest.json`, { signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<unknown>) : null))
      .then((manifest) => {
        const available = (manifest as { available?: unknown } | null)?.available;
        if (Array.isArray(available) && available.includes("gran-barrio-board")) {
          setUrl(`${BASE}/textures/gran-barrio-board.webp`);
        }
      })
      .catch(() => {
        // Sin manifiesto: tablero dibujado.
      });
    return () => controller.abort();
  }, []);
  return url;
}

export interface BoardProps {
  view: BarrioPublicView;
  /** Casillero donde se DIBUJA cada ficha (va caminando hasta el real). */
  shown: readonly number[];
  texture: string | null;
  className?: string;
}

export function Board({ view, shown, texture, className }: BoardProps) {
  const locale = useLocale();
  const t = copy[locale];
  const mortgaged = new Set(view.mortgaged);
  const current = view.players[view.current];
  const focus =
    view.phase === "over" ? -1 : (view.auction?.space ?? shown[view.current] ?? current?.pos ?? -1);

  const crowd = new Map<number, number[]>();
  view.players.forEach((player, index) => {
    if (player.out) return;
    const space = shown[index] ?? player.pos;
    crowd.set(space, [...(crowd.get(space) ?? []), index]);
  });

  return (
    <svg viewBox="0 0 1000 1000" role="img" aria-label={t.board} className={className}>
      <defs>
        <radialGradient id="gb-night" cx="50%" cy="42%" r="60%">
          <stop offset="0" stopColor="#1b2247" />
          <stop offset="0.6" stopColor="#0d1026" />
          <stop offset="1" stopColor="#07070b" />
        </radialGradient>
        <radialGradient id="gb-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0.6" stopColor="#00ddb3" stopOpacity="0" />
          <stop offset="0.86" stopColor="#7b5cff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#00ddb3" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gb-tile" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.11" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.04" />
        </linearGradient>
        <clipPath id="gb-centre">
          <circle cx={C} cy={C} r="298" />
        </clipPath>
        <clipPath id="gb-disc">
          <circle cx={C} cy={C} r="494" />
        </clipPath>
        <pattern
          id="gb-hatch"
          width="9"
          height="9"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(40)"
        >
          <rect width="9" height="9" fill="#07070b" fillOpacity="0.55" />
          <rect width="2" height="9" fill="#ffffff" fillOpacity="0.22" />
        </pattern>
      </defs>

      <circle cx={C} cy={C} r="499" fill="url(#gb-halo)" />
      <circle cx={C} cy={C} r="494" fill="#0a0b14" />
      {texture ? (
        <g clipPath="url(#gb-disc)">
          <image
            href={texture}
            x="6"
            y="6"
            width="988"
            height="988"
            preserveAspectRatio="xMidYMid slice"
          />
          <circle cx={C} cy={C} r="298" fill="#07070b" fillOpacity="0.5" />
        </g>
      ) : (
        <g clipPath="url(#gb-centre)">
          <circle cx={C} cy={C} r="298" fill="url(#gb-night)" />
          <path
            d="M180 640C330 560 420 660 540 600S760 470 840 520"
            fill="none"
            stroke="#38bdf8"
            strokeOpacity="0.13"
            strokeWidth="38"
            strokeLinecap="round"
          />
          <path d={CITY.streets} stroke="#9cc4ff" strokeOpacity="0.09" strokeWidth="1.4" />
          <path
            d={`M${rotate(-320, -45, 24).join(" ")}L${rotate(320, -45, 24).join(" ")}M${rotate(-320, 96, 114).join(" ")}L${rotate(320, 96, 114).join(" ")}`}
            stroke="#00ddb3"
            strokeOpacity="0.2"
            strokeWidth="3"
          />
          {CITY.lights.map((light, index) => (
            <circle
              key={index}
              cx={light.x}
              cy={light.y}
              r={light.r}
              fill={light.warm ? "#ffd9a0" : "#9fd8ff"}
              fillOpacity={light.o}
            />
          ))}
        </g>
      )}
      <circle cx={C} cy={C} r="298" fill="none" stroke="#ffffff" strokeOpacity="0.14" />

      {TILES.map((tile) => {
        const info = SPACES[tile.space]!;
        const owner = view.players[view.owner[tile.space] ?? -1];
        const level = view.level[tile.space] ?? 0;
        const isMortgaged = mortgaged.has(tile.space);
        const active = tile.space === focus;
        return (
          <g key={tile.space} data-space={tile.space} data-owner={owner?.id}>
            <path
              d={tile.body}
              fill={texture ? "#07070b" : "#10121f"}
              fillOpacity={texture ? 0.62 : 1}
            />
            <path d={tile.body} fill="url(#gb-tile)" />
            {owner ? <path d={tile.body} fill={owner.color} fillOpacity={0.16} /> : null}
            <path d={tile.band} fill={tile.color} fillOpacity={info.kind === "lot" ? 0.95 : 0.7} />
            {owner ? <path d={tile.owner} fill={owner.color} /> : null}
            {info.kind === "lot" ? (
              Array.from({ length: level }, (_, pip) => {
                const [x, y] = polar(457, angleOf(tile.space) + (pip - (level - 1) / 2) * 1.9);
                return <circle key={pip} cx={x} cy={y} r="5" fill="#ffffff" />;
              })
            ) : (
              <g
                transform={`translate(${tile.icon[0]} ${tile.icon[1]}) rotate(${tile.turn}) translate(-11 -11) scale(0.92)`}
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.9"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={ICONS[info.kind as Exclude<SpaceKind, "lot">]} />
              </g>
            )}
            <text
              x={tile.name[0]}
              y={tile.name[1]}
              transform={`rotate(${tile.turn} ${tile.name[0]} ${tile.name[1]})`}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="15"
              fontWeight="700"
              fill="#f5f5fa"
              fillOpacity="0.95"
            >
              {spaceShort(tile.space)}
            </text>
            <text
              x={tile.price[0]}
              y={tile.price[1]}
              transform={`rotate(${tile.turn} ${tile.price[0]} ${tile.price[1]})`}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="13"
              fontWeight="600"
              fill="#f5f5fa"
              fillOpacity="0.6"
            >
              {info.price > 0
                ? money(locale, info.price)
                : info.kind === "plaza"
                  ? `+${money(locale, 200)}`
                  : info.kind === "siesta"
                    ? "Zzz"
                    : "?"}
            </text>
            {isMortgaged ? <path d={tile.body} fill="url(#gb-hatch)" /> : null}
            <path
              d={tile.body}
              fill="none"
              stroke={active && current ? current.color : "#ffffff"}
              strokeOpacity={active ? 0.95 : 0.13}
              strokeWidth={active ? 3 : 1}
              className="transition-[stroke-opacity] duration-(--duration-base)"
            />
          </g>
        );
      })}

      {view.players.map((player, index) => {
        if (player.out) return null;
        const space = shown[index] ?? player.pos;
        const group = crowd.get(space) ?? [index];
        const [x, y] = tokenSpot(space, group.indexOf(index), group.length);
        const scale = group.length > 4 ? 0.82 : 1;
        const turn = index === view.current && view.phase !== "over";
        return (
          <g
            key={player.id}
            data-token={player.id}
            style={{ transform: `translate(${x}px, ${y}px) scale(${scale})` }}
            className="transition-transform duration-(--duration-fast) ease-(--ease-standard) motion-reduce:transition-none"
            color="#07070b"
          >
            {turn ? (
              <circle
                r="24"
                fill="none"
                stroke={player.color}
                strokeWidth="2.5"
                className="motion-safe:animate-pulse"
              />
            ) : null}
            <circle
              r="18"
              fill={player.color}
              stroke="#ffffff"
              strokeOpacity="0.9"
              strokeWidth="2"
            />
            <g transform="translate(-11.5 -11.5) scale(0.96)" opacity={player.asleep ? 0.45 : 1}>
              <TokenGlyph token={player.token} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Las fichas caminan: devuelve el casillero donde se dibuja cada una, avanzando de a uno
 * hasta el real (los saltos y el movimiento reducido van directo).
 */
export function useWalkingTokens(view: BarrioPublicView, reduce: boolean): number[] {
  const [shown, setShown] = useState<number[]>(() => view.players.map((player) => player.pos));
  const { players } = view;
  useEffect(() => {
    const step = () =>
      setShown((previous) => {
        let moved = previous.length !== players.length;
        const next = players.map((player, index) => {
          const at = previous[index] ?? player.pos;
          if (at === player.pos) return at;
          moved = true;
          return player.jump || reduce ? player.pos : (at + 1) % SPACE_COUNT;
        });
        return moved ? next : previous;
      });
    const first = setTimeout(step, 0);
    const timer = setInterval(step, 190);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [players, reduce]);
  return shown;
}
