"use client";

import { Crown, Flag, Home, Swords, Tv } from "lucide-react";
import { useEffect, useRef } from "react";

import { DieFace, useTumble } from "@/components/games/generala/dice";
import { buzz, useShake } from "@/components/games/generala/use-shake";
import type { ControllerProps } from "@/components/games/sala/controllers";
import { useLocale } from "@/components/i18n/locale-provider";
import { HOME_PROGRESS, YARD } from "@/lib/games/ludo/board";
import {
  LudoPrivateViewSchema,
  LudoPublicViewSchema,
  type LudoInput,
  type LudoPublicView,
} from "@/lib/games/ludo/engine";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

const copy = defineCopy({
  es: {
    look: "Mirá la pantalla grande",
    lookText: "La partida se arma desde la tele.",
    spectator: "Hay una partida en curso",
    spectatorText: "Entrás en la próxima. Mientras tanto, alentá desde el sillón.",
    yourTurn: "¡Te toca!",
    rollAgain: "¡Tirás de nuevo!",
    roll: "Tirar el dado",
    shake: "Tocá el dado o agitá el celular",
    wait: "Esperá a la tele…",
    turnOf: (name: string) => `Juega ${name}`,
    rolled: (n: number) => `Sacó un ${n}`,
    youRolled: (n: number) => `Sacaste un ${n}`,
    choose: "¿Qué ficha movés?",
    moving: "Moviendo tu ficha…",
    noMoves: "No hay jugada. Pasa el turno.",
    threeSixes: "Tres 6 seguidos: perdés el turno.",
    token: (n: number) => `Ficha ${n}`,
    leaves: "Sale de casa",
    advances: (n: number) => (n === 1 ? "Avanza 1 casilla" : `Avanza ${n} casillas`),
    captures: "Captura",
    home: "Llega a la meta",
    mine: "Tus fichas",
    inYard: "En casa",
    inHome: "En la meta",
    onBoard: (left: number) => (left === 1 ? "Falta 1" : `Faltan ${left}`),
    finished: (place: number) => `¡Terminaste! Puesto ${place}`,
    over: "Fin de la partida",
    place: (n: number) => `${n}.º`,
    you: "vos",
    again: "La revancha se arma desde la tele.",
  },
  en: {
    look: "Look at the big screen",
    lookText: "The game is set up from the TV.",
    spectator: "A game is in progress",
    spectatorText: "You're in for the next one. Meanwhile, cheer from the sofa.",
    yourTurn: "Your turn!",
    rollAgain: "Roll again!",
    roll: "Roll the die",
    shake: "Tap the die or shake your phone",
    wait: "Wait for the TV…",
    turnOf: (name: string) => `${name} plays`,
    rolled: (n: number) => `Rolled a ${n}`,
    youRolled: (n: number) => `You rolled a ${n}`,
    choose: "Which token do you move?",
    moving: "Moving your token…",
    noMoves: "No move. Turn passes.",
    threeSixes: "Three 6s in a row: you lose the turn.",
    token: (n: number) => `Token ${n}`,
    leaves: "Leaves the yard",
    advances: (n: number) => (n === 1 ? "Moves 1 square" : `Moves ${n} squares`),
    captures: "Captures",
    home: "Reaches home",
    mine: "Your tokens",
    inYard: "In the yard",
    inHome: "Home",
    onBoard: (left: number) => `${left} to go`,
    finished: (place: number) => `You're done! Place ${place}`,
    over: "Game over",
    place: (n: number) => `#${n}`,
    you: "you",
    again: "The rematch starts from the TV.",
  },
});

/** Disco de una ficha, con su número (el mismo que se ve en el tablero). */
function TokenDisc({
  color,
  number,
  className,
}: {
  color: string;
  number: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-display font-bold text-white inset-ring-2 inset-ring-white/80",
        className,
      )}
      style={{
        background: `radial-gradient(circle at 32% 26%, color-mix(in oklab, ${color} 45%, white) 0%, ${color} 55%, color-mix(in oklab, ${color} 65%, black) 100%)`,
      }}
    >
      <span className="grid size-[62%] place-items-center rounded-full bg-black/25">{number}</span>
    </span>
  );
}

/** Control del Ludo en el celular: el dado, la elección de ficha y el avance de las propias. */
export default function Controller({ sala }: ControllerProps) {
  const t = copy[useLocale()];
  const parsed = LudoPublicViewSchema.safeParse(sala.shared);
  const view: LudoPublicView | null = parsed.success ? parsed.data : null;
  const privateParsed = LudoPrivateViewSchema.safeParse(sala.mine);
  const me = view?.players.find((player) => player.id === sala.you) ?? null;
  const myTurn = !!view && !!me && view.phase !== "over" && view.turn === me.id;
  const canRoll = myTurn && view.phase === "roll" && !view.locked;
  const { faces, rolling } = useTumble(view?.rollSeq ?? 0, [view?.die ?? 6]);

  const send = (input: LudoInput) => sala.send(input);
  const rollDie = () => {
    if (!canRoll) return;
    buzz(30);
    send({ t: "roll" });
  };
  const shake = useShake(rollDie, canRoll);

  // Aviso en la mano: cuando me toca, y cuando me capturan una ficha.
  const wasMine = useRef(false);
  useEffect(() => {
    if (canRoll && !wasMine.current) buzz([70, 50, 70]);
    wasMine.current = canRoll;
  }, [canRoll]);
  const lastEvent = view?.last ?? null;
  const hitKey =
    lastEvent?.type === "move" && lastEvent.captured.some((hit) => hit.player === sala.you)
      ? `${lastEvent.player}:${lastEvent.token}:${lastEvent.to}`
      : null;
  useEffect(() => {
    if (hitKey) buzz(220);
  }, [hitKey]);

  if (!view) {
    return (
      <div role="status" className="flex max-w-xs flex-col items-center gap-3 text-center">
        <Tv aria-hidden className="size-10 text-aura-1" />
        <p className="font-display text-title font-semibold">{t.look}</p>
        <p className="text-body text-text-secondary">{t.lookText}</p>
      </div>
    );
  }

  const turnPlayer = view.players.find((player) => player.id === view.turn);

  if (view.phase === "over") {
    return (
      <div
        data-testid="ludo-controller"
        data-state="over"
        className="flex w-full max-w-sm flex-col gap-5 text-center"
      >
        <header className="flex flex-col items-center gap-2">
          <Flag aria-hidden className="size-9 text-aura-1" />
          <h1 className="font-display text-title font-semibold">{t.over}</h1>
        </header>
        <ol className="flex flex-col gap-2">
          {view.ranking.map((id, index) => {
            const player = view.players.find((p) => p.id === id);
            if (!player) return null;
            return (
              <li
                key={id}
                className={cn(
                  "glass-flat flex items-center gap-3 rounded-lg px-4 py-3 text-left",
                  id === sala.you && "inset-ring-2 inset-ring-white/50",
                )}
              >
                <span className="w-8 font-display text-lead font-semibold text-text-secondary">
                  {t.place(index + 1)}
                </span>
                <TokenDisc
                  color={player.color}
                  number={player.home}
                  className="size-9 text-caption"
                />
                <span className="min-w-0 flex-1 truncate text-body font-semibold">
                  {player.name}
                  {id === sala.you ? (
                    <span className="font-normal text-text-secondary"> · {t.you}</span>
                  ) : null}
                </span>
                {index === 0 ? <Crown aria-hidden className="size-5 text-warning" /> : null}
              </li>
            );
          })}
        </ol>
        <p className="text-body text-text-secondary">{t.again}</p>
      </div>
    );
  }

  if (!me) {
    return (
      <div
        role="status"
        data-testid="ludo-controller"
        data-state="spectator"
        className="flex max-w-xs flex-col items-center gap-3 text-center"
      >
        <Tv aria-hidden className="size-10 text-aura-1" />
        <p className="font-display text-title font-semibold">{t.spectator}</p>
        <p className="text-body text-text-secondary">{t.spectatorText}</p>
      </div>
    );
  }

  const options =
    myTurn &&
    view.phase === "move" &&
    privateParsed.success &&
    privateParsed.data.rollSeq === view.rollSeq
      ? privateParsed.data.options
      : [];
  const choosing =
    myTurn &&
    view.phase === "move" &&
    !rolling &&
    !view.locked &&
    view.choices > 1 &&
    options.length > 1;
  const color = (myTurn ? me : turnPlayer)?.color ?? me.color;
  const again = lastEvent?.type === "move" && lastEvent.player === me.id && lastEvent.again;

  let headline: string;
  let detail: string | null = null;
  if (myTurn && view.phase === "roll") {
    headline = again ? t.rollAgain : t.yourTurn;
    detail = view.locked ? t.wait : t.shake;
  } else if (myTurn) {
    headline = rolling || view.die === null ? "…" : t.youRolled(view.die);
    if (!rolling && !view.locked) {
      detail = view.forfeit
        ? t.threeSixes
        : view.choices === 0
          ? t.noMoves
          : view.choices === 1
            ? t.moving
            : t.choose;
    }
  } else {
    headline = t.turnOf(turnPlayer?.name ?? "");
    detail = view.phase === "move" && view.die !== null && !rolling ? t.rolled(view.die) : null;
  }
  const state = choosing ? "choose" : canRoll ? "roll" : myTurn ? "busy" : "idle";

  return (
    <div
      data-testid="ludo-controller"
      data-state={state}
      className="flex w-full max-w-sm flex-1 flex-col items-center justify-between gap-5"
    >
      <header className="flex flex-col items-center gap-1 pt-2 text-center" aria-live="polite">
        <h1
          className="font-display text-headline font-semibold"
          style={myTurn ? { color: me.color } : undefined}
        >
          {headline}
        </h1>
        <p className="min-h-[1.6em] text-body text-text-secondary">{detail}</p>
      </header>

      {choosing ? (
        <ul className="flex w-full flex-col gap-3">
          {options.map((option) => (
            <li key={option.token}>
              <button
                type="button"
                data-testid={`ludo-move-${option.token}`}
                onClick={() => {
                  buzz(20);
                  send({ t: "move", token: option.token });
                }}
                className="glass flex min-h-18 w-full items-center gap-4 rounded-xl px-4 py-3 text-left transition-transform duration-(--duration-fast) ease-(--ease-standard) active:scale-[0.97]"
              >
                <TokenDisc
                  color={me.color}
                  number={option.token + 1}
                  className="size-12 text-lead"
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-lead font-semibold">{t.token(option.token + 1)}</span>
                  <span className="text-caption text-text-secondary">
                    {option.leaves ? t.leaves : t.advances(option.to - option.from)}
                  </span>
                </span>
                {option.captures > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-danger/25 px-3 py-1 text-caption font-semibold inset-ring inset-ring-danger/60">
                    <Swords aria-hidden className="size-4" />
                    {t.captures}
                  </span>
                ) : option.home ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/20 px-3 py-1 text-caption font-semibold inset-ring inset-ring-success/60">
                    <Home aria-hidden className="size-4" />
                    {t.home}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <button
          type="button"
          data-testid="ludo-roll"
          disabled={!canRoll}
          onClick={() => {
            shake.arm();
            rollDie();
          }}
          aria-label={t.roll}
          className={cn(
            "glass grid size-60 place-items-center rounded-full transition-[transform,opacity] duration-(--duration-base) ease-(--ease-spring)",
            canRoll ? "inset-ring-4 active:scale-[0.94]" : "scale-90 opacity-70",
          )}
          style={{
            backgroundImage: `radial-gradient(circle at 50% 35%, color-mix(in oklab, ${color} ${canRoll ? 55 : 22}%, transparent), transparent 72%)`,
            ...(canRoll ? { "--tw-inset-ring-color": me.color } : {}),
          }}
        >
          <span className="flex flex-col items-center gap-3">
            <DieFace
              value={faces[0] ?? 6}
              pip={color}
              className={cn(
                "size-28 transition-transform duration-(--duration-fast)",
                rolling && "scale-95 rotate-12",
              )}
            />
            {canRoll ? <span className="text-lead font-semibold">{t.roll}</span> : null}
          </span>
        </button>
      )}

      <section className="flex w-full flex-col gap-2" aria-label={t.mine}>
        <h2 className="eyebrow">{me.place ? t.finished(me.place) : t.mine}</h2>
        <ul className="grid grid-cols-4 gap-2">
          {me.tokens.map((progress, index) => (
            <li
              key={index}
              className="glass-flat flex flex-col items-center gap-1.5 rounded-lg px-1 py-2.5 text-center"
            >
              <TokenDisc
                color={me.color}
                number={index + 1}
                className={cn("size-9 text-caption", progress === YARD && "opacity-45")}
              />
              <span className="text-caption text-text-secondary">
                {progress === YARD
                  ? t.inYard
                  : progress === HOME_PROGRESS
                    ? t.inHome
                    : t.onBoard(HOME_PROGRESS - progress)}
              </span>
              <span aria-hidden className="h-1 w-4/5 overflow-hidden rounded-full bg-white/10">
                <span
                  className="block h-full origin-left rounded-full transition-transform duration-(--duration-slow) ease-(--ease-standard)"
                  style={{
                    backgroundColor: me.color,
                    transform: `scaleX(${(progress + 1) / (HOME_PROGRESS + 1)})`,
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
