"use client";

import { RotateCcw, Star, Trophy } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { GAMES_HUB_HREF, GameShell } from "@/components/games/hub/game-shell";
import { browserStorage, notifyStored, useStoredString } from "@/components/games/hub/use-stored";
import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton, FocusableLink } from "@/components/tv";
import { setFocus } from "@/components/tv/spatial";
import { buttonVariants } from "@/components/ui/button";
import { useDeviceTier } from "@/lib/device";
import {
  createGame,
  DEFAULT_MEMORIA_SIZE,
  flip,
  formatClock,
  hasPendingMiss,
  hideMiss,
  isFaceUp,
  isMatched,
  MEMORIA_BEST_KEY,
  MEMORIA_SIZES,
  memoriaSize,
  pairsOf,
  readMemoriaBest,
  saveMemoriaRecord,
  score,
  stars,
  type MemoriaSizeId,
  type MemoriaState,
} from "@/lib/games/memoria";
import { findGame } from "@/lib/games/registry";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";

import { memoriaCopy } from "./copy";
import { MemoriaCard, type MemoriaTitle } from "./memoria-card";

export type { MemoriaTitle };

/** Cuánto quedan a la vista dos cartas que no coincidieron. */
const MISS_MS = 950;

const GAME = findGame("memoria") ?? {
  name: { es: "Memoria", en: "Memory" },
  colors: ["#f472b6", "#7b5cff"] as const,
  icon: "LayoutGrid",
};

const BURST_CSS = `
@keyframes memoria-burst {
  from { transform: scale(0.2); opacity: 0.75; }
  to { transform: scale(2.6); opacity: 0; }
}
@keyframes memoria-pop {
  0% { transform: scale(0.4) rotate(-20deg); opacity: 0; }
  70% { transform: scale(1.15) rotate(4deg); opacity: 1; }
  100% { transform: scale(1) rotate(0); opacity: 1; }
}
.memoria-burst { animation: memoria-burst 1.8s cubic-bezier(0.05, 0.7, 0.1, 1) infinite; }
.memoria-pop { animation: memoria-pop 520ms cubic-bezier(0.2, 0, 0, 1) both; }
@media (prefers-reduced-motion: reduce) {
  .memoria-burst { animation: none; opacity: 0; }
  .memoria-pop { animation: none; }
}
`;

interface Win {
  moves: number;
  seconds: number;
  improved: boolean;
}

/**
 * Memoria: tablero de parejas con los pósters del catálogo. Tres tamaños, jugadas, reloj y la
 * mejor marca de cada tamaño guardada en el navegador. Se juega con mouse, toque, teclado
 * (Tab o flechas + Enter) y con el control en TV. Las reglas viven en `lib/games/memoria`.
 */
export function MemoriaScreen({ titles }: { titles: readonly MemoriaTitle[] }) {
  const locale = useLocale();
  const t = memoriaCopy[locale];
  const tv = useDeviceTier() === "tv";
  const [sizeId, setSizeId] = useState<MemoriaSizeId>(DEFAULT_MEMORIA_SIZE);
  // El mazo se reparte con la primera carta: hasta entonces todas están boca abajo y no hay
  // nada al azar en el HTML del servidor.
  const [game, setGame] = useState<MemoriaState | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [win, setWin] = useState<Win | null>(null);
  const [message, setMessage] = useState("");
  /** Número de partida: con otro mazo las cartas se montan de nuevo (imagen incluida). */
  const [round, setRound] = useState(0);
  const startedAt = useRef(0);
  const gridRef = useRef<HTMLDivElement>(null);
  const againRef = useRef<HTMLButtonElement>(null);

  const size = memoriaSize(sizeId);
  const pairs = pairsOf(size);
  const bySlug = useMemo(() => new Map(titles.map((title) => [title.slug, title])), [titles]);
  const keys = useMemo(() => titles.map((title) => title.slug), [titles]);
  const stored = useStoredString(MEMORIA_BEST_KEY);
  const best = useMemo(
    () => readMemoriaBest({ getItem: () => stored, setItem: () => undefined }),
    [stored],
  );
  const record = best[sizeId];
  const playing = game?.status === "playing";
  const pendingMiss = game ? hasPendingMiss(game) : false;

  // Reloj: corre desde la primera carta hasta ganar.
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt.current) / 1000));
    }, 250);
    return () => window.clearInterval(id);
  }, [playing]);

  // Dos cartas que no coincidieron se tapan solas al rato.
  useEffect(() => {
    if (!pendingMiss) return;
    const id = window.setTimeout(() => setGame((current) => current && hideMiss(current)), MISS_MS);
    return () => window.clearTimeout(id);
  }, [pendingMiss, game?.moves]);

  // Al ganar, el foco va a "Jugar de nuevo".
  useEffect(() => {
    if (!win) return;
    if (tv) void setFocus("memoria:again");
    else againRef.current?.focus();
  }, [win, tv]);

  const restart = useCallback((next?: MemoriaSizeId) => {
    if (next) setSizeId(next);
    setGame(null);
    setSeconds(0);
    setWin(null);
    setMessage("");
    setRound((value) => value + 1);
  }, []);

  const onFlip = (index: number) => {
    const current = game ?? createGame(keys, sizeId, Math.random);
    const { state, result } = flip(current, index);
    if (result === "ignored") return;
    if (!game) startedAt.current = Date.now();
    setGame(state);
    const title = bySlug.get(state.cards[index]!.pair);
    if (result === "first") {
      playSound("tick");
    } else if (result === "miss") {
      playSound("back");
      setMessage(t.miss);
    } else {
      setMessage(t.match(title?.name ?? ""));
      if (result === "match") {
        playSound("success");
      } else {
        const elapsed = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
        const saved = saveMemoriaRecord(browserStorage(), sizeId, {
          moves: state.moves,
          seconds: elapsed,
        });
        if (saved.improved) notifyStored();
        setSeconds(elapsed);
        setWin({ moves: state.moves, seconds: elapsed, improved: saved.improved });
        playSound("coin");
      }
    }
  };

  /** Flechas: mueven el foco por la grilla (en TV lo hace la navegación espacial). */
  const onCardKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (tv) return;
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      event.key
    ];
    const grid = gridRef.current;
    if (!delta || !grid) return;
    const buttons = [...grid.querySelectorAll<HTMLButtonElement>("button[data-card]")];
    const from = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (from < 0) return;
    const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    const col = (from % cols) + delta[0]!;
    const row = Math.floor(from / cols) + delta[1]!;
    if (col < 0 || col >= cols) return;
    const target = buttons[row * cols + col];
    if (!target) return;
    event.preventDefault();
    target.focus();
  };

  if (titles.length < pairsOf(MEMORIA_SIZES[0]!)) {
    return (
      <GameShell game={GAME}>
        <p className="m-auto max-w-md text-center text-lead text-text-secondary">{t.notEnough}</p>
      </GameShell>
    );
  }

  const found = game?.matched.length ?? 0;
  const count = size.cols * size.rows;

  return (
    <GameShell game={GAME} className="gap-4 sm:gap-5">
      <style>{BURST_CSS}</style>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div role="group" aria-label={t.size} className="glass-flat flex gap-1 rounded-full p-1">
          {MEMORIA_SIZES.filter((option) => pairsOf(option) <= titles.length).map((option) => (
            <FocusableButton
              key={option.id}
              focusKey={`memoria:size:${option.id}`}
              aria-pressed={option.id === sizeId}
              aria-label={t.sizeLabel(option.cols, option.rows, pairsOf(option))}
              onClick={() => restart(option.id)}
              className={cn(
                "h-10 min-w-14 rounded-full px-4 text-body font-semibold text-text-secondary tabular-nums outline-none",
                "transition-[background-color,color,transform] duration-(--duration-fast)",
                "hover:text-text-primary aria-pressed:bg-white/16 aria-pressed:text-text-primary aria-pressed:inset-ring aria-pressed:inset-ring-white/25",
                "data-[focused=true]:scale-[1.08] data-[focused=true]:bg-white data-[focused=true]:text-bg",
              )}
            >
              {option.cols}×{option.rows}
            </FocusableButton>
          ))}
        </div>
        <dl className="flex flex-wrap items-center gap-2 text-caption">
          <Stat label={t.moves} value={String(game?.moves ?? 0)} testId="memoria-moves" />
          <Stat label={t.time} value={formatClock(seconds)} />
          <Stat
            label={t.best}
            value={record ? t.bestValue(record.moves, formatClock(record.seconds)) : t.noBest}
            icon
          />
        </dl>
        <FocusableButton
          focusKey="memoria:restart"
          onClick={() => restart()}
          className={cn(
            buttonVariants({ variant: "secondary", size: "sm" }),
            "gap-2 data-[focused=true]:scale-[1.06] data-[focused=true]:ring-2 data-[focused=true]:ring-white",
          )}
        >
          <RotateCcw aria-hidden />
          {t.restart}
        </FocusableButton>
      </div>

      <p className="text-caption text-text-secondary">{game ? t.pairs(found, pairs) : t.hint}</p>

      <div
        ref={gridRef}
        role="group"
        aria-label={t.board}
        data-size={sizeId}
        style={
          {
            "--cols": size.cols,
            "--cols-narrow": size.narrowCols,
            // Ancho que hace entrar todas las filas en la pantalla (cartas 2:3).
            "--fit": (size.cols * 2) / (size.rows * 3),
          } as React.CSSProperties
        }
        className={cn(
          "[container-type:inline-size] mx-auto grid w-full grid-cols-[repeat(var(--cols-narrow),minmax(0,1fr))] gap-2",
          "sm:max-w-[min(100%,calc((100dvh-15rem)*var(--fit)))] sm:grid-cols-[repeat(var(--cols),minmax(0,1fr))] sm:gap-3",
          "tv:max-w-[min(100%,calc((100dvh-2*var(--safe-y)-11rem)*var(--fit)))]",
        )}
      >
        {Array.from({ length: count }, (_, index) => {
          const card = game?.cards[index];
          const title = card ? bySlug.get(card.pair) : undefined;
          const matched = Boolean(game && card && isMatched(game, card));
          const faceUp = Boolean(game && card && isFaceUp(game, card));
          const name = title?.name ?? "";
          return (
            <MemoriaCard
              key={`${round}:${index}`}
              index={index}
              title={title}
              faceUp={faceUp}
              matched={matched}
              missed={pendingMiss && faceUp && !matched}
              label={
                matched
                  ? t.cardFound(index + 1, name)
                  : faceUp
                    ? t.cardUp(index + 1, name)
                    : t.cardDown(index + 1)
              }
              initialFocus={index === 0}
              onFlip={onFlip}
              onKeyDown={onCardKeyDown}
            />
          );
        })}
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {message}
      </p>

      {win && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/65 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="memoria-won"
            className="glass-strong relative flex w-full max-w-md flex-col items-center gap-5 overflow-hidden rounded-xl p-7 text-center sm:p-9"
          >
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
            >
              {[0, 0.6, 1.2].map((delay) => (
                <span
                  key={delay}
                  className="memoria-burst absolute top-16 left-1/2 -ml-24 size-48 rounded-full border border-aura-1/60 opacity-0"
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}
            </span>
            <p
              role="img"
              aria-label={t.stars(stars(pairs, win.moves))}
              className="flex items-end gap-2"
            >
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  aria-hidden
                  style={{ animationDelay: `${n * 140}ms` }}
                  className={cn(
                    "memoria-pop",
                    n === 2 ? "size-14" : "size-10",
                    n <= stars(pairs, win.moves)
                      ? "fill-warning text-warning"
                      : "fill-white/10 text-white/25",
                  )}
                />
              ))}
            </p>
            <div className="flex flex-col gap-1">
              <h2 id="memoria-won" className="font-display text-title font-semibold">
                {t.wonTitle}
              </h2>
              <p className="text-body text-text-secondary">
                {t.wonText(win.moves, formatClock(win.seconds))}
              </p>
            </div>
            <p className="flex items-baseline gap-2">
              <span className="text-aura font-display text-display leading-none font-semibold tabular-nums">
                {new Intl.NumberFormat(locale === "en" ? "en-US" : "es-AR").format(
                  score(pairs, win.moves, win.seconds),
                )}
              </span>
              <span className="text-body text-text-secondary">{t.points}</span>
            </p>
            {win.improved && (
              <p className="flex items-center gap-2 rounded-full bg-warning/15 px-4 py-1.5 text-caption font-semibold text-warning inset-ring inset-ring-warning/40">
                <Trophy aria-hidden className="size-4" />
                {t.record}
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-3">
              <FocusableButton
                ref={againRef}
                focusKey="memoria:again"
                onClick={() => restart()}
                className={cn(
                  buttonVariants({ variant: "primary" }),
                  "data-[focused=true]:scale-[1.06] data-[focused=true]:ring-3 data-[focused=true]:ring-white",
                )}
              >
                {t.again}
              </FocusableButton>
              <FocusableLink
                href={GAMES_HUB_HREF}
                focusKey="memoria:back"
                className={cn(
                  buttonVariants({ variant: "secondary" }),
                  "data-[focused=true]:scale-[1.06] data-[focused=true]:ring-3 data-[focused=true]:ring-white",
                )}
              >
                {t.back}
              </FocusableLink>
            </div>
          </section>
        </div>
      )}
    </GameShell>
  );
}

function Stat({
  label,
  value,
  icon,
  testId,
}: {
  label: string;
  value: string;
  icon?: boolean;
  testId?: string;
}) {
  return (
    <div className="glass-flat flex h-10 items-center gap-2 rounded-full px-4">
      {icon && <Trophy aria-hidden className="size-4 text-warning" />}
      <dt className="text-text-secondary">{label}</dt>
      <dd data-testid={testId} className="font-semibold text-text-primary tabular-nums">
        {value}
      </dd>
    </div>
  );
}
