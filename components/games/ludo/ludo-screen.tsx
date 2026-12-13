"use client";

import { Flag, WifiOff } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AuraBackdrop } from "@/components/games/aura-flow/aura-backdrop";
import { DIE_ROLL_MS, Die3D } from "@/components/games/generala/dice";
import { Podium } from "@/components/games/generala/podium";
import { useGameRandom, useMesa } from "@/components/games/generala/use-mesa";
import { SalaCode, SalaLobby } from "@/components/games/sala/sala-lobby";
import { useSalaHost, useSalaInputs } from "@/components/games/sala/use-sala";
import { useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { HOME_PROGRESS, TOKENS_PER_PLAYER, trackIndex } from "@/lib/games/ludo/board";
import {
  LUDO_MAX_PLAYERS,
  LUDO_MIN_PLAYERS,
  LudoStateSchema,
  applyInput,
  autoPick,
  createLudo,
  currentPlayer,
  finishNow,
  homeCount,
  move,
  pass,
  privateView,
  publicView,
  roll,
  stepPath,
  type LudoEvent,
  type LudoPlayer,
  type LudoState,
} from "@/lib/games/ludo/engine";
import { defineCopy } from "@/lib/i18n/copy";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";

import { LudoBoard } from "./ludo-board";

const copy = defineCopy({
  es: {
    title: "Ludo",
    pitch:
      "La tele es el tablero y cada celular, el dado. Sacá un 6 para salir, capturá fichas rivales y llevá las cuatro a la meta.",
    board: "Tablero de Ludo",
    turn: (name: string) => `Juega ${name}`,
    again: (name: string) => `${name} tira de nuevo`,
    rollHint: "Tirá el dado desde tu celular (o agitalo).",
    rolling: "Rueda el dado…",
    choose: "Elegí qué ficha mover en tu celular.",
    moving: "Mueve su ficha…",
    noMoves: (die: number) => `Con un ${die} no hay jugada. Pasa el turno.`,
    threeSixes: "Tres 6 seguidos: pierde el turno.",
    captured: (name: string, rival: string) => `¡${name} capturó una ficha de ${rival}!`,
    arrived: (name: string) => `¡${name} metió una ficha en la meta!`,
    home: (n: number) => `${n} de ${TOKENS_PER_PLAYER} en la meta`,
    place: (n: number) => `Puesto ${n}`,
    away: "sin conexión",
    end: "Terminar partida",
    endConfirm: "¿Terminar ahora?",
    endYes: "Sí, terminar",
    endNo: "Seguir jugando",
    overEyebrow: "Fin de la partida",
    winner: (name: string) => `¡Ganó ${name}!`,
    playAgain: "Jugar de nuevo",
    exit: "Salir a Aura",
    tooMany: (max: number) => `Juegan los primeros ${max} que entraron.`,
    die: "Dado",
  },
  en: {
    title: "Ludo",
    pitch:
      "The TV is the board and every phone is the die. Roll a 6 to leave, capture rival tokens and bring all four home.",
    board: "Ludo board",
    turn: (name: string) => `${name} plays`,
    again: (name: string) => `${name} rolls again`,
    rollHint: "Roll the die from your phone (or shake it).",
    rolling: "The die is rolling…",
    choose: "Pick which token to move on your phone.",
    moving: "Moving their token…",
    noMoves: (die: number) => `No move with a ${die}. Turn passes.`,
    threeSixes: "Three 6s in a row: turn lost.",
    captured: (name: string, rival: string) => `${name} captured one of ${rival}'s tokens!`,
    arrived: (name: string) => `${name} got a token home!`,
    home: (n: number) => `${n} of ${TOKENS_PER_PLAYER} home`,
    place: (n: number) => `Place ${n}`,
    away: "offline",
    end: "End game",
    endConfirm: "End it now?",
    endYes: "Yes, end it",
    endNo: "Keep playing",
    overEyebrow: "Game over",
    winner: (name: string) => `${name} wins!`,
    playAgain: "Play again",
    exit: "Back to Aura",
    tooMany: (max: number) => `The first ${max} to join play.`,
    die: "Die",
  },
});

/** Cada casilla que camina una ficha. */
const STEP_MS = 190;
const ROLL_LOCK_MS = DIE_ROLL_MS + 150;
/** Pausa para leer "no hay jugada" antes de pasar el turno. */
const PASS_MS = 1500;
const AUTO_MOVE_MS = 350;
/** Si el celular se durmió, la pantalla juega por él. */
const TURN_MS = 20_000;
/** Quien está sin conexión no frena a la familia. */
const AWAY_MS = 3500;

function moveLockMs(event: LudoEvent | null, reduce: boolean): number {
  if (event?.type !== "move") return 0;
  const steps = reduce ? 0 : stepPath(event.from, event.to).length;
  return steps * STEP_MS + (event.captured.length > 0 ? 700 : 250);
}

/**
 * Lo que se dibuja mientras una ficha camina: avanza casilla por casilla y la capturada
 * vuelve a su casa recién cuando la otra llega.
 */
function useWalk(state: LudoState, reduce: boolean): Record<string, readonly number[]> {
  const [walk, setWalk] = useState({ seq: state.eventSeq, index: Number.POSITIVE_INFINITY });
  const done = useRef(state.eventSeq);
  const event = state.last;
  const seq = state.eventSeq;
  useEffect(() => {
    if (done.current === seq) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const steps = event?.type === "move" && !reduce ? stepPath(event.from, event.to) : [];
    steps.forEach((progress, index) => {
      timers.push(
        setTimeout(
          () => {
            setWalk({ seq, index });
            playSound(progress === HOME_PROGRESS ? "coin" : "tick");
          },
          40 + index * STEP_MS,
        ),
      );
    });
    timers.push(
      setTimeout(
        () => {
          done.current = seq;
          setWalk({ seq, index: Number.POSITIVE_INFINITY });
          if (event?.type === "move" && event.captured.length > 0) playSound("error");
        },
        40 + steps.length * STEP_MS,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [seq, event, reduce]);

  return useMemo(() => {
    const index = walk.seq === seq ? walk.index : -1;
    if (event?.type !== "move" || index === Number.POSITIVE_INFINITY) {
      return state.tokens;
    }
    const steps = stepPath(event.from, event.to);
    const tokens: Record<string, number[]> = {};
    for (const [id, list] of Object.entries(state.tokens)) tokens[id] = [...list];
    const mover = state.players.find((player) => player.id === event.player);
    if (!mover || !tokens[mover.id]) return state.tokens;
    tokens[mover.id]![event.token] = index < 0 ? event.from : (steps[index] ?? event.to);
    const cell = trackIndex(mover.seat, event.to);
    for (const hit of event.captured) {
      const rival = state.players.find((player) => player.id === hit.player);
      if (!rival || cell === null || !tokens[rival.id]) continue;
      tokens[rival.id]![hit.token] = (cell - rival.seat * 13 + 52) % 52;
    }
    return tokens;
  }, [walk, seq, event, state.tokens, state.players]);
}

/** `/games/ludo`: sala de espera, tablero y podio en la pantalla grande. */
export function LudoScreen() {
  const t = copy[useLocale()];
  const sala = useSalaHost("ludo");
  const router = useRouter();
  const random = useGameRandom();
  const reduce = usePrefersReducedMotion();
  const mesa = useMesa<LudoState>({
    slug: "ludo",
    sala,
    schema: LudoStateSchema,
    publicView,
    privateView,
    playerIds: (state) => state.players.map((player) => player.id),
  });
  const { state, locked, commit, current } = mesa;

  const apply = useCallback(
    (next: LudoState | null) => {
      const before = current().state;
      if (!next || !before || next === before) return;
      if (next.rollSeq !== before.rollSeq) {
        playSound("whoosh");
        commit(next, reduce ? 200 : ROLL_LOCK_MS);
      } else {
        commit(next, next.eventSeq !== before.eventSeq ? moveLockMs(next.last, reduce) : 0);
      }
    },
    [commit, current, reduce],
  );

  useSalaInputs(sala, (from, data) => {
    const now = current();
    if (!now.state || now.locked) return;
    apply(applyInput(now.state, from, data, random));
  });

  // La pantalla juega sola lo que no necesita decisión, y también si alguien no responde.
  const turnId = state && state.phase !== "over" ? currentPlayer(state).id : null;
  const connected = sala.players.find((player) => player.id === turnId)?.connected ?? false;
  const waiting = state && !locked && state.phase !== "over" ? state : null;
  const [deadline, setDeadline] = useState<{ key: string; ms: number } | null>(null);
  useEffect(() => {
    if (!waiting) return;
    const id = currentPlayer(waiting).id;
    const patience = connected ? TURN_MS : AWAY_MS;
    let delay = patience;
    let act: () => LudoState | null = () => roll(waiting, id, random);
    if (waiting.phase === "move") {
      if (waiting.legal.length === 0) {
        delay = PASS_MS;
        act = () => pass(waiting);
      } else {
        delay = waiting.legal.length === 1 ? AUTO_MOVE_MS : patience;
        act = () => move(waiting, id, autoPick(waiting) ?? waiting.legal[0]!);
      }
    }
    const human = delay === patience;
    const shown = setTimeout(
      () =>
        setDeadline(
          human
            ? { key: `${waiting.rollSeq}:${waiting.eventSeq}:${waiting.phase}`, ms: delay }
            : null,
        ),
      0,
    );
    const timer = setTimeout(() => apply(act()), delay);
    return () => {
      clearTimeout(shown);
      clearTimeout(timer);
    };
  }, [waiting, connected, random, apply]);

  const over = state?.phase === "over" && !locked;
  useEffect(() => {
    if (over) playSound("success");
  }, [over]);

  const start = () => {
    const seats = sala.players.filter((player) => player.connected).slice(0, LUDO_MAX_PLAYERS);
    if (seats.length < LUDO_MIN_PLAYERS) return commit(null);
    playSound("open");
    commit(createLudo(seats));
  };
  const exit = () => {
    sala.end();
    router.push("/aura");
  };

  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-6 tv:px-(--safe-x) tv:py-(--safe-y)">
      <AuraBackdrop />
      <main id="main" className="flex w-full flex-1 flex-col items-center justify-center">
        {!mesa.ready || !state ? (
          <SalaLobby
            sala={sala}
            title={t.title}
            pitch={t.pitch}
            min={LUDO_MIN_PLAYERS}
            max={LUDO_MAX_PLAYERS}
            onStart={start}
          >
            {sala.players.length > LUDO_MAX_PLAYERS ? (
              <p className="text-body text-text-secondary">{t.tooMany(LUDO_MAX_PLAYERS)}</p>
            ) : null}
          </SalaLobby>
        ) : state.phase === "over" && !locked ? (
          <Podium
            eyebrow={t.overEyebrow}
            title={t.winner(state.players.find((p) => p.id === state.ranking[0])?.name ?? "")}
            rows={state.ranking.flatMap((id, index) => {
              const player = state.players.find((p) => p.id === id);
              return player
                ? [
                    {
                      id,
                      name: player.name,
                      color: player.color,
                      place: index + 1,
                      detail: t.home(homeCount(state, id)),
                    },
                  ]
                : [];
            })}
            again={t.playAgain}
            exit={t.exit}
            onAgain={start}
            onExit={exit}
          />
        ) : (
          <Table
            state={state}
            locked={locked}
            deadline={waiting ? deadline : null}
            code={sala.code}
            offline={(id) => !(sala.players.find((player) => player.id === id)?.connected ?? false)}
            onEnd={() => commit(finishNow(state))}
            reduce={reduce}
          />
        )}
      </main>
    </div>
  );
}

interface TableProps {
  state: LudoState;
  locked: boolean;
  deadline: { key: string; ms: number } | null;
  code: string | null;
  offline(id: string): boolean;
  onEnd(): void;
  reduce: boolean;
}

function Table({ state, locked, deadline, code, offline, onEnd, reduce }: TableProps) {
  const t = copy[useLocale()];
  const tokens = useWalk(state, reduce);
  const player = currentPlayer(state);
  const bySeat = (seat: number) => state.players.find((p) => p.seat === seat);
  const [confirming, setConfirming] = useState(false);
  const name = (id: string) => state.players.find((p) => p.id === id)?.name ?? "";

  const event = state.last;
  let headline = t.turn(player.name);
  let detail = t.rollHint;
  if (state.phase === "move") {
    if (locked) detail = t.rolling;
    else if (state.sixes >= 3) detail = t.threeSixes;
    else if (state.legal.length === 0) detail = t.noMoves(state.die ?? 0);
    else if (state.legal.length === 1) detail = t.moving;
    else detail = t.choose;
  } else if (event?.type === "move" && event.player === player.id && event.again) {
    headline = t.again(player.name);
  }
  const news =
    event?.type === "move" && event.captured.length > 0
      ? t.captured(name(event.player), name(event.captured[0]!.player))
      : event?.type === "move" && event.to === HOME_PROGRESS
        ? t.arrived(name(event.player))
        : null;

  const panel = (seat: number) => {
    const seated = bySeat(seat);
    return seated ? (
      <PlayerPanel
        player={seated}
        home={homeCount(state, seated.id)}
        active={seated.id === player.id}
        place={state.ranking.indexOf(seated.id) + 1}
        offline={offline(seated.id)}
      />
    ) : (
      <span />
    );
  };

  return (
    <div
      data-testid="ludo-table"
      data-turn={player.id}
      data-phase={state.phase}
      data-locked={locked}
      className="grid w-full max-w-[110rem] flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-6 tv:gap-8"
    >
      <div className="flex flex-col justify-between gap-4">
        {panel(0)}
        <section
          aria-live="polite"
          className="glass flex flex-col items-center gap-4 rounded-xl p-6 text-center"
          style={{
            backgroundImage: `linear-gradient(160deg, color-mix(in oklab, ${player.color} 26%, transparent), transparent 62%)`,
          }}
        >
          <p className="eyebrow">{t.die}</p>
          <span
            className={cn(
              "transition-opacity duration-(--duration-base)",
              state.die === null && "opacity-35",
            )}
          >
            <Die3D value={state.die ?? 6} rollKey={state.rollSeq} pip={player.color} size="7rem" />
          </span>
          <p className="font-display text-title font-semibold" data-testid="ludo-turn">
            {headline}
          </p>
          <p className="min-h-[3em] text-body text-text-secondary">{detail}</p>
          <TimerBar deadline={deadline} color={player.color} reduce={reduce} />
        </section>
        {panel(3)}
      </div>

      <LudoBoard
        players={state.players}
        tokens={tokens}
        turn={player.id}
        movable={state.phase === "move" && !locked && state.legal.length > 1 ? state.legal : []}
        stepMs={reduce ? 0 : STEP_MS}
        label={t.board}
        className="h-[min(calc(100dvh-3rem),calc(100vw-40rem))] tv:h-[min(calc(100dvh-10vh),calc(100vw-44rem))]"
      />

      <div className="flex flex-col justify-between gap-4">
        {panel(1)}
        <section className="flex flex-col items-center gap-4 text-center">
          <p
            role="status"
            className={cn(
              "min-h-[3.2em] font-display text-lead font-semibold text-text-primary transition-opacity duration-(--duration-base)",
              news ? "opacity-100" : "opacity-0",
            )}
          >
            {news}
          </p>
          <SalaCode code={code} />
          {confirming ? (
            <div className="flex flex-col items-center gap-2">
              <p className="text-body text-text-secondary">{t.endConfirm}</p>
              <div className="flex flex-wrap justify-center gap-2">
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
              </div>
            </div>
          ) : (
            <FocusableButton
              className={buttonVariants({ size: "sm", variant: "ghost" })}
              onClick={() => setConfirming(true)}
            >
              <Flag aria-hidden />
              {t.end}
            </FocusableButton>
          )}
        </section>
        {panel(2)}
      </div>
    </div>
  );
}

function PlayerPanel({
  player,
  home,
  active,
  place,
  offline,
}: {
  player: LudoPlayer;
  home: number;
  active: boolean;
  place: number;
  offline: boolean;
}) {
  const t = copy[useLocale()];
  return (
    <section
      data-testid={`ludo-player-${player.id}`}
      data-active={active}
      aria-current={active ? "true" : undefined}
      className={cn(
        "glass-flat flex items-center gap-4 rounded-xl p-4 transition-[opacity,transform] duration-(--duration-base) ease-(--ease-standard)",
        active ? "scale-[1.03] inset-ring-2" : "opacity-75",
      )}
      style={{
        backgroundImage: `linear-gradient(120deg, color-mix(in oklab, ${player.color} ${active ? 42 : 16}%, transparent), transparent 78%)`,
        ...(active ? { "--tw-inset-ring-color": player.color } : {}),
      }}
    >
      <span
        aria-hidden
        className="grid size-14 shrink-0 place-items-center rounded-full font-display text-title font-bold text-bg inset-ring inset-ring-white/45"
        style={{
          background: `radial-gradient(circle at 32% 26%, color-mix(in oklab, ${player.color} 55%, white), ${player.color} 58%, color-mix(in oklab, ${player.color} 72%, black))`,
        }}
      >
        {player.name.slice(0, 1).toUpperCase()}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="flex items-center gap-2 truncate font-display text-lead font-semibold">
          <span className="truncate">{player.name}</span>
          {offline ? (
            <span className="inline-flex items-center gap-1 text-caption font-normal text-warning">
              <WifiOff aria-hidden className="size-4" />
              {t.away}
            </span>
          ) : null}
        </p>
        <p className="flex items-center gap-1.5" aria-label={t.home(home)}>
          {Array.from({ length: TOKENS_PER_PLAYER }, (_, index) => (
            <span
              key={index}
              aria-hidden
              className="size-4 rounded-full transition-[background-color] duration-(--duration-slow)"
              style={{
                backgroundColor: index < home ? player.color : "rgb(255 255 255 / 0.1)",
                outline: `1px solid ${index < home ? "rgb(255 255 255 / 0.7)" : "rgb(255 255 255 / 0.18)"}`,
              }}
            />
          ))}
          <span className="ml-2 text-caption text-text-secondary">
            {place > 0 ? t.place(place) : `${home}/${TOKENS_PER_PLAYER}`}
          </span>
        </p>
      </div>
    </section>
  );
}

/** Barra que se vacía mientras corre el tiempo del turno. */
function TimerBar({
  deadline,
  color,
  reduce,
}: {
  deadline: { key: string; ms: number } | null;
  color: string;
  reduce: boolean;
}) {
  const bar = useRef<HTMLSpanElement>(null);
  const key = deadline?.key ?? null;
  const ms = deadline?.ms ?? 0;
  useEffect(() => {
    const node = bar.current;
    if (!node || !key || reduce || typeof node.animate !== "function") return;
    const animation = node.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], {
      duration: ms,
      fill: "forwards",
      easing: "linear",
    });
    return () => animation.cancel();
  }, [key, ms, reduce]);
  return (
    <span
      aria-hidden
      className={cn(
        "block h-1 w-full overflow-hidden rounded-full bg-white/10 transition-opacity duration-(--duration-base)",
        deadline ? "opacity-100" : "opacity-0",
      )}
    >
      <span
        ref={bar}
        className="block size-full origin-left rounded-full"
        style={{ backgroundColor: color }}
      />
    </span>
  );
}
