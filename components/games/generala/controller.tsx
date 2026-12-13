"use client";

import { Crown, Flag, Lock, Tv } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";

import type { ControllerProps } from "@/components/games/sala/controllers";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  CATEGORIES,
  GeneralaPrivateViewSchema,
  GeneralaPublicViewSchema,
  MAX_ROLLS,
  type Category,
  type GeneralaInput,
  type GeneralaPublicView,
} from "@/lib/games/generala/engine";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { categoryCopy, faceOf } from "./copy";
import { DieFace, useTumble } from "./dice";
import { buzz, useShake } from "./use-shake";

const copy = defineCopy({
  es: {
    look: "Mirá la pantalla grande",
    lookText: "La partida se arma desde la tele.",
    spectator: "Hay una partida en curso",
    spectatorText: "Entrás en la próxima. Mientras tanto, alentá desde el sillón.",
    yourTurn: "¡Te toca!",
    turnOf: (name: string) => `Juega ${name}`,
    roll: "Tirar",
    rollAgain: (left: number) =>
      left === 1 ? "Tirar de nuevo · queda 1" : `Tirar de nuevo · quedan ${left}`,
    noRolls: "Sin tiros: anotá",
    shake: "Tocá Tirar o agitá el celular",
    holdHint: "Tocá un dado para guardarlo",
    wait: "Esperá a la tele…",
    die: (index: number, value: number, held: boolean) =>
      `Dado ${index}: ${value}${held ? ", guardado" : ""}`,
    score: "Anotar",
    cross: "Tachar",
    scoreIn: (category: string, points: number) =>
      points > 0 ? `Anotar ${points} en ${category}` : `Tachar ${category}`,
    mySheet: "Tu planilla",
    total: (n: number) => `Total ${n}`,
    over: "Fin de la partida",
    you: "vos",
    points: (n: number) => `${n} pts`,
    again: "La revancha se arma desde la tele.",
  },
  en: {
    look: "Look at the big screen",
    lookText: "The game is set up from the TV.",
    spectator: "A game is in progress",
    spectatorText: "You're in for the next one. Meanwhile, cheer from the sofa.",
    yourTurn: "Your turn!",
    turnOf: (name: string) => `${name} plays`,
    roll: "Roll",
    rollAgain: (left: number) => `Roll again · ${left} left`,
    noRolls: "No rolls left: score",
    shake: "Tap Roll or shake your phone",
    holdHint: "Tap a die to keep it",
    wait: "Wait for the TV…",
    die: (index: number, value: number, held: boolean) =>
      `Die ${index}: ${value}${held ? ", held" : ""}`,
    score: "Score",
    cross: "Cross out",
    scoreIn: (category: string, points: number) =>
      points > 0 ? `Score ${points} in ${category}` : `Cross out ${category}`,
    mySheet: "Your sheet",
    total: (n: number) => `Total ${n}`,
    over: "Game over",
    you: "you",
    points: (n: number) => `${n} pts`,
    again: "The rematch starts from the TV.",
  },
});

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div role="status" className="flex max-w-xs flex-col items-center gap-3 text-center">
      <Tv aria-hidden className="size-10 text-aura-1" />
      <p className="font-display text-title font-semibold">{title}</p>
      <p className="text-body text-text-secondary">{text}</p>
    </div>
  );
}

/** Control de la Generala en el celular: los dados, tirar, guardar y anotar. */
export default function Controller({ sala }: ControllerProps) {
  const locale = useLocale();
  const t = copy[locale];
  const names = categoryCopy[locale];
  const parsed = GeneralaPublicViewSchema.safeParse(sala.shared);
  const view: GeneralaPublicView | null = parsed.success ? parsed.data : null;
  const mine = GeneralaPrivateViewSchema.safeParse(sala.mine);
  const me = view?.players.find((player) => player.id === sala.you) ?? null;
  const myTurn = !!view && !!me && view.phase === "turn" && view.turn === me.id;
  const free = view ? view.held.map((held) => !(view.rolls > 1 && held)) : undefined;
  const { faces, rolling } = useTumble(view?.rollSeq ?? 0, view?.dice ?? [1, 1, 1, 1, 1], free);
  const busy = !view || view.locked || rolling;
  const canRoll =
    myTurn && !busy && view.rolls < MAX_ROLLS && !(view.rolls > 0 && view.held.every(Boolean));

  const send = (input: GeneralaInput) => sala.send(input);
  const rollDice = () => {
    if (!canRoll) return;
    buzz(30);
    send({ t: "roll" });
  };
  const shake = useShake(rollDice, canRoll);

  const wasMine = useRef(false);
  useEffect(() => {
    const fresh = myTurn && view.rolls === 0;
    if (fresh && !wasMine.current) buzz([70, 50, 70]);
    wasMine.current = fresh;
  }, [myTurn, view?.rolls]);

  if (!view) return <Notice title={t.look} text={t.lookText} />;

  if (view.phase === "over") {
    return (
      <div
        data-testid="generala-controller"
        data-state="over"
        className="flex w-full max-w-sm flex-col gap-5 text-center"
      >
        <header className="flex flex-col items-center gap-2">
          <Flag aria-hidden className="size-9 text-aura-1" />
          <h1 className="font-display text-title font-semibold">{t.over}</h1>
        </header>
        <ol className="flex flex-col gap-2">
          {view.standings.map((row) => {
            const player = view.players.find((p) => p.id === row.id);
            if (!player) return null;
            return (
              <li
                key={row.id}
                className={cn(
                  "glass-flat flex items-center gap-3 rounded-lg px-4 py-3 text-left",
                  row.id === sala.you && "inset-ring-2 inset-ring-white/50",
                )}
              >
                <span className="w-6 font-display text-lead font-semibold text-text-secondary">
                  {row.place}
                </span>
                <span
                  aria-hidden
                  className="size-4 rounded-full"
                  style={{ backgroundColor: player.color }}
                />
                <span className="min-w-0 flex-1 truncate text-body font-semibold">
                  {player.name}
                  {row.id === sala.you ? (
                    <span className="font-normal text-text-secondary"> · {t.you}</span>
                  ) : null}
                </span>
                {row.place === 1 ? <Crown aria-hidden className="size-5 text-warning" /> : null}
                <span className="text-body text-text-secondary tabular-nums">
                  {t.points(row.total)}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="text-body text-text-secondary">{t.again}</p>
      </div>
    );
  }

  if (!me) return <Notice title={t.spectator} text={t.spectatorText} />;

  const turnPlayer = view.players.find((player) => player.id === view.turn) ?? me;
  const color = turnPlayer.color;
  const thrown = view.rolls > 0;
  const canHold = myTurn && !busy && thrown && view.rolls < MAX_ROLLS;
  const options = new Map<Category, number>(
    myTurn && thrown && !busy && mine.success && mine.data.rollSeq === view.rollSeq
      ? mine.data.options.map((option) => [option.category, option.points] as const)
      : [],
  );
  const left = MAX_ROLLS - view.rolls;
  const state = !myTurn ? "idle" : busy ? "busy" : thrown ? "play" : "roll";

  return (
    <div
      data-testid="generala-controller"
      data-state={state}
      data-rolls={view.rolls}
      className="flex w-full max-w-sm flex-1 flex-col gap-4"
    >
      <header className="flex flex-col items-center gap-0.5 text-center" aria-live="polite">
        <h1
          className="font-display text-title font-semibold"
          style={myTurn ? { color: me.color } : undefined}
        >
          {myTurn ? t.yourTurn : t.turnOf(turnPlayer.name)}
        </h1>
        <p className="min-h-[1.5em] text-caption text-text-secondary">
          {!myTurn
            ? t.total(me.total)
            : busy
              ? t.wait
              : !thrown
                ? t.shake
                : canHold
                  ? t.holdHint
                  : t.noRolls}
        </p>
      </header>

      <ul className="grid grid-cols-5 gap-2">
        {faces.map((value, index) => {
          const held = thrown && view.held[index] === true;
          return (
            <li key={index} className="flex justify-center">
              <button
                type="button"
                data-testid={`generala-hold-${index}`}
                aria-pressed={held}
                aria-label={t.die(index + 1, value, held)}
                disabled={!canHold}
                onClick={() => {
                  buzz(15);
                  send({ t: "hold", index, held: !held });
                }}
                className={cn(
                  "relative rounded-[22%] transition-transform duration-(--duration-fast) ease-(--ease-spring) active:scale-90",
                  held && "translate-y-1.5 outline-3 outline-offset-3",
                  rolling && !held && (index % 2 === 0 ? "rotate-6" : "-rotate-6"),
                )}
                style={held ? { outlineColor: color } : undefined}
              >
                <DieFace value={thrown ? value : null} className="size-15" />
                {held ? (
                  <span
                    aria-hidden
                    className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full text-bg"
                    style={{ backgroundColor: color }}
                  >
                    <Lock className="size-3.5" />
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      {myTurn ? (
        <button
          type="button"
          data-testid="generala-roll"
          disabled={!canRoll}
          onClick={() => {
            shake.arm();
            rollDice();
          }}
          className="mt-1 min-h-16 w-full rounded-full bg-aura font-display text-lead font-semibold text-bg inset-ring inset-ring-white/30 transition-[transform,opacity] duration-(--duration-fast) ease-(--ease-spring) active:scale-[0.96] disabled:opacity-35"
        >
          {!thrown ? t.roll : left > 0 ? t.rollAgain(left) : t.noRolls}
        </button>
      ) : null}

      <section className="flex flex-col gap-2" aria-label={t.mySheet}>
        <h2 className="flex items-center justify-between eyebrow">
          <span>{t.mySheet}</span>
          <span className="tabular-nums">{t.total(me.total)}</span>
        </h2>
        <ul className="grid grid-cols-2 gap-1.5">
          {CATEGORIES.map((category) => {
            const face = faceOf(category);
            const scored = me.sheet[category];
            const points = options.get(category);
            const open = points !== undefined;
            const label = (
              <span className="flex min-w-0 items-center gap-2">
                {face ? <DieFace value={face} className="size-6 shrink-0" /> : null}
                <span className={cn("truncate text-body font-semibold", face && "sr-only")}>
                  {names[category].name}
                </span>
              </span>
            );
            return (
              <li key={category} className={cn(category === "doble" && "col-span-2")}>
                {open ? (
                  <button
                    type="button"
                    data-testid={`generala-score-${category}`}
                    data-points={points}
                    aria-label={t.scoreIn(names[category].name, points)}
                    onClick={() => {
                      buzz(points > 0 ? 40 : 15);
                      send({ t: "score", category });
                    }}
                    className={cn(
                      "glass-flat flex min-h-12 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-transform duration-(--duration-fast) active:scale-[0.96]",
                      points > 0 ? "inset-ring-2" : "opacity-80",
                    )}
                    style={
                      points > 0
                        ? ({
                            "--tw-inset-ring-color": me.color,
                            backgroundImage: `linear-gradient(90deg, color-mix(in oklab, ${me.color} 30%, transparent), transparent)`,
                          } as CSSProperties)
                        : undefined
                    }
                  >
                    {label}
                    {points > 0 ? (
                      <span className="font-display text-lead font-semibold tabular-nums">
                        +{points}
                      </span>
                    ) : (
                      <span className="text-caption text-text-secondary">{t.cross}</span>
                    )}
                  </button>
                ) : (
                  <span
                    className={cn(
                      "flex min-h-12 items-center justify-between gap-2 rounded-lg bg-white/4 px-3 py-2 inset-ring inset-ring-white/8",
                      scored === undefined && "opacity-60",
                    )}
                  >
                    {label}
                    <span className="font-display text-lead font-semibold text-text-secondary tabular-nums">
                      {scored === undefined ? "" : scored === 0 ? "—" : scored}
                    </span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
