"use client";

import { Flag, Lock, WifiOff } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { AuraBackdrop } from "@/components/games/aura-flow/aura-backdrop";
import { SalaCode, SalaLobby } from "@/components/games/sala/sala-lobby";
import { useSalaHost, useSalaInputs } from "@/components/games/sala/use-sala";
import { useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import {
  CATEGORIES,
  DICE,
  GENERALA_MAX_PLAYERS,
  GENERALA_MIN_PLAYERS,
  GeneralaStateSchema,
  MAX_ROLLS,
  applyInput,
  autoCategory,
  createGenerala,
  currentPlayer,
  finishNow,
  privateView,
  publicView,
  roll,
  score,
  standings,
  total,
  type GeneralaState,
} from "@/lib/games/generala/engine";
import { defineCopy } from "@/lib/i18n/copy";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";

import { categoryCopy, faceOf } from "./copy";
import { DIE_ROLL_MS, Die3D, DieFace } from "./dice";
import { Podium } from "./podium";
import { useGameRandom, useMesa } from "./use-mesa";

const copy = defineCopy({
  es: {
    title: "Generala",
    pitch:
      "Cinco dados, hasta tres tiros por turno y a anotar. La tele muestra los dados y la planilla; cada celular tira, guarda y elige dónde anotar.",
    servida: "Generala servida gana la partida",
    servidaHint: "Si alguien saca generala en el primer tiro, se termina ahí.",
    on: "Sí",
    off: "No",
    turn: (name: string) => `Juega ${name}`,
    first: "Tirá los dados desde tu celular (o agitalo).",
    rolling: "Ruedan los dados…",
    keep: "Tocá los dados que querés guardar y volvé a tirar, o anotá.",
    last: "Último tiro: elegí dónde anotar.",
    rolls: (n: number) => `Tiro ${n} de ${MAX_ROLLS}`,
    held: "Guardado",
    scored: (name: string, category: string, points: number) =>
      `${name} anotó ${points} en ${category}`,
    crossed: (name: string, category: string) => `${name} tachó ${category}`,
    faceName: (face: number) => `los ${face}`,
    servidaTag: "¡Servida!",
    sheet: "Planilla",
    category: "Jugada",
    total: "Total",
    away: "sin conexión",
    end: "Terminar partida",
    endConfirm: "¿Terminar ahora?",
    endYes: "Sí, terminar",
    endNo: "Seguir jugando",
    overEyebrow: "Fin de la partida",
    winner: (name: string) => `¡Ganó ${name}!`,
    tie: "¡Empate!",
    servidaWin: (name: string) => `¡Generala servida de ${name}!`,
    points: (n: number) => (n === 1 ? "1 punto" : `${n} puntos`),
    playAgain: "Jugar de nuevo",
    exit: "Salir a Aura",
    tooMany: (max: number) => `Juegan los primeros ${max} que entraron.`,
    dice: (values: string) => `Dados: ${values}`,
  },
  en: {
    title: "Generala",
    pitch:
      "Five dice, up to three rolls a turn, then score. The TV shows the dice and the score sheet; each phone rolls, holds and picks where to score.",
    servida: "A first-roll generala wins the game",
    servidaHint: "If someone rolls a generala on the first roll, the game ends there.",
    on: "Yes",
    off: "No",
    turn: (name: string) => `${name} plays`,
    first: "Roll the dice from your phone (or shake it).",
    rolling: "The dice are rolling…",
    keep: "Tap the dice you want to keep and roll again, or score.",
    last: "Last roll: pick where to score.",
    rolls: (n: number) => `Roll ${n} of ${MAX_ROLLS}`,
    held: "Held",
    scored: (name: string, category: string, points: number) =>
      `${name} scored ${points} in ${category}`,
    crossed: (name: string, category: string) => `${name} crossed out ${category}`,
    faceName: (face: number) => `the ${face}s`,
    servidaTag: "First roll!",
    sheet: "Score sheet",
    category: "Play",
    total: "Total",
    away: "offline",
    end: "End game",
    endConfirm: "End it now?",
    endYes: "Yes, end it",
    endNo: "Keep playing",
    overEyebrow: "Game over",
    winner: (name: string) => `${name} wins!`,
    tie: "It's a tie!",
    servidaWin: (name: string) => `First-roll generala by ${name}!`,
    points: (n: number) => (n === 1 ? "1 point" : `${n} points`),
    playAgain: "Play again",
    exit: "Back to Aura",
    tooMany: (max: number) => `The first ${max} to join play.`,
    dice: (values: string) => `Dice: ${values}`,
  },
});

const ROLL_LOCK_MS = DIE_ROLL_MS + DICE * 70 + 100;
/** Pausa para ver lo anotado antes de pasar al siguiente. */
const SCORE_LOCK_MS = 1900;
/** Sin tocar nada durante este rato, la pantalla juega por quien se durmió. */
const TURN_MS = 45_000;
const AWAY_MS = 4000;

/** `/games/generala`: sala de espera, dados y planilla en la pantalla grande. */
export function GeneralaScreen() {
  const t = copy[useLocale()];
  const sala = useSalaHost("generala");
  const router = useRouter();
  const random = useGameRandom();
  const reduce = usePrefersReducedMotion();
  const [servidaWins, setServidaWins] = useState(false);
  const mesa = useMesa<GeneralaState>({
    slug: "generala",
    sala,
    schema: GeneralaStateSchema,
    publicView,
    privateView,
    playerIds: (state) => state.players.map((player) => player.id),
  });
  const { state, locked, commit, current } = mesa;

  const apply = useCallback(
    (next: GeneralaState | null) => {
      const before = current().state;
      if (!next || !before || next === before) return;
      if (next.rollSeq !== before.rollSeq) {
        playSound("whoosh");
        commit(next, reduce ? 200 : ROLL_LOCK_MS);
      } else if (next.scoreSeq !== before.scoreSeq) {
        const points = next.last?.points ?? 0;
        playSound(points >= 50 ? "success" : points > 0 ? "coin" : "back");
        commit(next, SCORE_LOCK_MS);
      } else {
        playSound("tick");
        commit(next);
      }
    },
    [commit, current, reduce],
  );

  useSalaInputs(sala, (from, data) => {
    const now = current();
    if (!now.state || now.locked) return;
    apply(applyInput(now.state, from, data, random));
  });

  // Si quien juega no responde (o está sin conexión), la pantalla tira o anota por él.
  const turnId = state && state.phase !== "over" ? currentPlayer(state).id : null;
  const connected = sala.players.find((player) => player.id === turnId)?.connected ?? false;
  const waiting = state && !locked && state.phase !== "over" ? state : null;
  useEffect(() => {
    if (!waiting) return;
    const id = currentPlayer(waiting).id;
    const timer = setTimeout(
      () => {
        const category = autoCategory(waiting);
        apply(category ? score(waiting, id, category) : roll(waiting, id, random));
      },
      connected ? TURN_MS : AWAY_MS,
    );
    return () => clearTimeout(timer);
  }, [waiting, connected, random, apply]);

  const over = state?.phase === "over" && !locked;
  useEffect(() => {
    if (over) playSound("success");
  }, [over]);

  const start = () => {
    const seats = sala.players.filter((player) => player.connected).slice(0, GENERALA_MAX_PLAYERS);
    if (seats.length < GENERALA_MIN_PLAYERS) return commit(null);
    playSound("open");
    commit(createGenerala(seats, { servidaWins: state?.options.servidaWins ?? servidaWins }));
  };
  const exit = () => {
    sala.end();
    router.push("/aura");
  };

  let podium = null;
  if (state && over) {
    const table = standings(state);
    const winners = table.filter((row) => row.place === 1);
    const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? "";
    podium = (
      <Podium
        eyebrow={t.overEyebrow}
        title={
          state.servidaWinner
            ? t.servidaWin(nameOf(state.servidaWinner))
            : winners.length > 1
              ? t.tie
              : t.winner(nameOf(winners[0]?.id ?? ""))
        }
        rows={table.flatMap((row) => {
          const player = state.players.find((p) => p.id === row.id);
          return player
            ? [
                {
                  id: row.id,
                  name: player.name,
                  color: player.color,
                  place: row.place,
                  detail: t.points(row.total),
                },
              ]
            : [];
        })}
        again={t.playAgain}
        exit={t.exit}
        onAgain={start}
        onExit={exit}
      />
    );
  }

  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-6 tv:px-(--safe-x) tv:py-(--safe-y)">
      <AuraBackdrop />
      <main id="main" className="flex w-full flex-1 flex-col items-center justify-center">
        {!mesa.ready || !state ? (
          <SalaLobby
            sala={sala}
            title={t.title}
            pitch={t.pitch}
            min={GENERALA_MIN_PLAYERS}
            max={GENERALA_MAX_PLAYERS}
            onStart={start}
          >
            <div className="glass-flat flex items-center gap-4 rounded-lg px-4 py-3">
              <p className="flex min-w-0 flex-1 flex-col">
                <span className="text-body font-semibold">{t.servida}</span>
                <span className="text-caption text-text-secondary">{t.servidaHint}</span>
              </p>
              <FocusableButton
                role="switch"
                aria-checked={servidaWins}
                aria-label={t.servida}
                data-testid="generala-servida"
                onClick={() => setServidaWins((value) => !value)}
                className={cn(
                  buttonVariants({ size: "sm", variant: servidaWins ? "primary" : "secondary" }),
                  "min-w-16",
                )}
              >
                {servidaWins ? t.on : t.off}
              </FocusableButton>
            </div>
            {sala.players.length > GENERALA_MAX_PLAYERS ? (
              <p className="text-body text-text-secondary">{t.tooMany(GENERALA_MAX_PLAYERS)}</p>
            ) : null}
          </SalaLobby>
        ) : podium ? (
          podium
        ) : (
          <Table
            state={state}
            locked={locked}
            code={sala.code}
            offline={(id) => !(sala.players.find((player) => player.id === id)?.connected ?? false)}
            onEnd={() => commit(finishNow(state))}
          />
        )}
      </main>
    </div>
  );
}

interface TableProps {
  state: GeneralaState;
  locked: boolean;
  code: string | null;
  offline(id: string): boolean;
  onEnd(): void;
}

function Table({ state, locked, code, offline, onEnd }: TableProps) {
  const locale = useLocale();
  const t = copy[locale];
  const names = categoryCopy[locale];
  const player = currentPlayer(state);
  const [confirming, setConfirming] = useState(false);
  const last = state.last;
  // Recién anotado: los dados de esa jugada quedan a la vista un momento.
  const showingScore = locked && state.rolls === 0 && last !== null;
  const actor = showingScore ? (state.players.find((p) => p.id === last.player) ?? player) : player;
  const dice = showingScore ? last.dice : state.dice;
  const thrown = state.rolls > 0 || showingScore;

  let detail = t.first;
  if (showingScore) {
    const face = faceOf(last.category);
    const label = face ? t.faceName(face) : names[last.category].name;
    detail =
      last.points > 0 ? t.scored(actor.name, label, last.points) : t.crossed(actor.name, label);
  } else if (locked) detail = t.rolling;
  else if (state.rolls >= MAX_ROLLS) detail = t.last;
  else if (state.rolls > 0) detail = t.keep;

  return (
    <div
      data-testid="generala-table"
      data-turn={player.id}
      data-rolls={state.rolls}
      data-locked={locked}
      className="grid w-full max-w-[110rem] flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-center gap-8 tv:gap-10"
    >
      <section className="flex flex-col items-center gap-7 text-center" aria-live="polite">
        <header className="flex flex-col items-center gap-3">
          <span
            aria-hidden
            className="grid size-16 place-items-center rounded-full font-display text-title font-bold text-bg inset-ring inset-ring-white/45 transition-[background] duration-(--duration-base)"
            style={{
              background: `radial-gradient(circle at 32% 26%, color-mix(in oklab, ${actor.color} 55%, white), ${actor.color} 58%, color-mix(in oklab, ${actor.color} 72%, black))`,
            }}
          >
            {actor.name.slice(0, 1).toUpperCase()}
          </span>
          <h1 className="font-display text-headline font-semibold" data-testid="generala-turn">
            {t.turn(actor.name)}
          </h1>
          <p className="flex items-center gap-2" aria-label={t.rolls(Math.max(1, state.rolls))}>
            {Array.from({ length: MAX_ROLLS }, (_, index) => (
              <span
                key={index}
                aria-hidden
                className="h-2 w-10 rounded-full transition-[background-color] duration-(--duration-base)"
                style={{
                  backgroundColor: index < state.rolls ? actor.color : "rgb(255 255 255 / 0.14)",
                }}
              />
            ))}
          </p>
        </header>

        <div
          role="img"
          aria-label={thrown ? t.dice(dice.join(", ")) : undefined}
          className="glass relative flex w-full max-w-2xl items-center justify-center gap-[5.5%] rounded-xl px-8 pt-10 pb-16"
          style={{
            backgroundImage: `radial-gradient(ellipse at 50% 0%, color-mix(in oklab, ${actor.color} 30%, transparent), transparent 70%)`,
          }}
        >
          {dice.map((value, index) => {
            const held = !showingScore && state.rolls > 0 && state.held[index] === true;
            return (
              <span
                key={index}
                data-testid={`generala-die-${index}`}
                data-held={held}
                className={cn(
                  "relative flex flex-col items-center transition-[transform,opacity] duration-(--duration-base) ease-(--ease-spring)",
                  held && "translate-y-3 scale-90",
                  !thrown && "opacity-35",
                )}
              >
                <Die3D
                  value={value}
                  rollKey={state.rollSeq}
                  still={held}
                  variant={index}
                  size="clamp(3.75rem, 5.4vw, 6.5rem)"
                />
                <span
                  className={cn(
                    "absolute top-full mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-semibold text-bg transition-opacity duration-(--duration-fast)",
                    held ? "opacity-100" : "opacity-0",
                  )}
                  style={{ backgroundColor: actor.color }}
                >
                  <Lock aria-hidden className="size-3.5" />
                  {t.held}
                </span>
              </span>
            );
          })}
        </div>

        <p
          role="status"
          className={cn(
            "flex min-h-[3em] max-w-xl items-center gap-3 text-lead",
            showingScore ? "font-display font-semibold text-text-primary" : "text-text-secondary",
          )}
        >
          {detail}
          {showingScore && last.servida ? (
            <span className="rounded-full bg-aura px-3 py-1 text-caption font-bold text-bg">
              {t.servidaTag}
            </span>
          ) : null}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <SalaCode code={code} />
          {confirming ? (
            <span className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-body text-text-secondary">{t.endConfirm}</span>
              <FocusableButton
                className={buttonVariants({ size: "sm", variant: "danger" })}
                onClick={onEnd}
              >
                {t.endYes}
              </FocusableButton>
              <FocusableButton
                className={buttonVariants({ size: "sm", variant: "secondary" })}
                onClick={() => setConfirming(false)}
              >
                {t.endNo}
              </FocusableButton>
            </span>
          ) : (
            <FocusableButton
              className={buttonVariants({ size: "sm", variant: "ghost" })}
              onClick={() => setConfirming(true)}
            >
              <Flag aria-hidden />
              {t.end}
            </FocusableButton>
          )}
        </div>
      </section>

      <section className="glass-strong overflow-hidden rounded-xl p-2" aria-label={t.sheet}>
        <table
          data-testid="generala-sheet"
          className="w-full table-fixed border-separate border-spacing-0 text-center"
        >
          <thead>
            <tr>
              <th scope="col" className="w-[30%] px-4 py-3 text-left eyebrow">
                {t.category}
              </th>
              {state.players.map((column) => {
                const active = column.id === player.id && !showingScore;
                return (
                  <th
                    key={column.id}
                    scope="col"
                    data-active={active}
                    className="rounded-t-lg px-1 py-3 transition-[background-color] duration-(--duration-base)"
                    style={{
                      backgroundColor: active
                        ? `color-mix(in oklab, ${column.color} 26%, transparent)`
                        : undefined,
                    }}
                  >
                    <span className="flex flex-col items-center gap-1">
                      <span
                        aria-hidden
                        className="grid size-8 place-items-center rounded-full text-caption font-bold text-bg inset-ring inset-ring-white/40"
                        style={{ backgroundColor: column.color }}
                      >
                        {column.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="flex max-w-full items-center gap-1 text-body font-semibold">
                        <span className="truncate">{column.name}</span>
                        {offline(column.id) ? (
                          <WifiOff aria-label={t.away} className="size-4 shrink-0 text-warning" />
                        ) : null}
                      </span>
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map((category, row) => {
              const face = faceOf(category);
              return (
                <tr key={category} className={cn(row === 6 && "[&>*]:border-t-2")}>
                  <th
                    scope="row"
                    className="border-t border-white/8 px-4 py-[0.42rem] text-left text-body font-semibold tv:py-[0.3rem]"
                  >
                    <span className="flex items-center gap-3">
                      {face ? <DieFace value={face} className="size-7" /> : null}
                      <span className={cn(face && "sr-only")}>{names[category].name}</span>
                      <span className="text-caption font-normal text-text-secondary">
                        {face ? null : names[category].hint.split(" · ")[0]}
                      </span>
                    </span>
                  </th>
                  {state.players.map((column) => {
                    const value = state.sheets[column.id]?.[category];
                    const active = column.id === player.id && !showingScore;
                    const fresh =
                      last !== null && last.player === column.id && last.category === category;
                    return (
                      <td
                        key={column.id}
                        data-testid={`generala-cell-${column.id}-${category}`}
                        className={cn(
                          "border-t border-white/8 px-1 py-[0.42rem] font-display text-lead font-semibold tabular-nums transition-[background-color,color] duration-(--duration-slow) tv:py-[0.3rem]",
                          value === 0 && "text-text-secondary/60",
                        )}
                        style={{
                          backgroundColor: fresh
                            ? `color-mix(in oklab, ${column.color} ${showingScore ? 62 : 30}%, transparent)`
                            : active
                              ? `color-mix(in oklab, ${column.color} 13%, transparent)`
                              : undefined,
                        }}
                      >
                        {value === undefined ? "" : value === 0 ? "—" : value}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="border-t-2 border-white/20 px-4 py-3 text-left eyebrow">
                {t.total}
              </th>
              {state.players.map((column) => {
                const active = column.id === player.id && !showingScore;
                return (
                  <td
                    key={column.id}
                    data-testid={`generala-total-${column.id}`}
                    className="rounded-b-lg border-t-2 border-white/20 px-1 py-3 font-display text-title font-semibold tabular-nums"
                    style={{
                      color: column.color,
                      backgroundColor: active
                        ? `color-mix(in oklab, ${column.color} 26%, transparent)`
                        : undefined,
                    }}
                  >
                    {total(state.sheets[column.id] ?? {})}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </section>
    </div>
  );
}
