"use client";

import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";

import { buzz, TimeBar, useRemaining } from "@/components/games/gran-barrio/host-kit";
import { LETTERS, OPTION_COLORS, Shape } from "@/components/games/sabelotodo/shared";
import type { ControllerProps } from "@/components/games/sala/controllers";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import {
  QUESTION_MS,
  type RuletaPrivateView,
  type RuletaPublicView,
} from "@/lib/games/ruleta/engine";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { Badges, copy as shared, SLICE_COLORS, SLICE_ICONS } from "./shared";

const copy = defineCopy({
  es: {
    lobby: "Ya estás adentro",
    lobbyText: "La partida empieza desde la tele.",
    spectator: "Partida en curso",
    spectatorText: "Esta partida ya había empezado. Mirá la tele y sumate a la próxima.",
    spin: "Girar la ruleta",
    yourTurn: "Te toca",
    spinning: "Girando… mirá la tele",
    pick: "Elegí una categoría: jugás por su insignia",
    watching: (name: string) => `Juega ${name}`,
    watchSpin: "Está por girar la ruleta.",
    watchPick: "Está eligiendo categoría.",
    viewer: "Estás mirando",
    option: (letter: string, text: string) => `${letter}: ${text}`,
    sent: "Respuesta enviada…",
    won: "¡Ganaste!",
    over: (name: string) => `Ganó ${name}`,
    mine: "Mis insignias",
  },
  en: {
    lobby: "You're in",
    lobbyText: "The game starts from the TV.",
    spectator: "Game in progress",
    spectatorText: "This game had already started. Watch the TV and join the next one.",
    spin: "Spin the wheel",
    yourTurn: "Your turn",
    spinning: "Spinning… watch the TV",
    pick: "Pick a category: you play for its badge",
    watching: (name: string) => `${name} is playing`,
    watchSpin: "About to spin the wheel.",
    watchPick: "Picking a category.",
    viewer: "You're watching",
    option: (letter: string, text: string) => `${letter}: ${text}`,
    sent: "Answer sent…",
    won: "You won!",
    over: (name: string) => `${name} won`,
    mine: "My badges",
  },
});

function readShared(value: unknown): RuletaPublicView | "lobby" | null {
  if (!value || typeof value !== "object") return null;
  const view = value as Partial<RuletaPublicView>;
  if (view.g !== "ruleta" || typeof view.phase !== "string") return null;
  if ((view.phase as string) === "lobby") return "lobby";
  return Array.isArray(view.players) &&
    Array.isArray(view.options) &&
    typeof view.current === "number"
    ? (value as RuletaPublicView)
    : null;
}

function readMine(value: unknown): RuletaPrivateView | null {
  if (!value || typeof value !== "object") return null;
  const view = value as Partial<RuletaPrivateView>;
  return typeof view.index === "number" && Array.isArray(view.picks)
    ? (value as RuletaPrivateView)
    : null;
}

/** Control de Ruleta del Saber: girar, elegir categoría y responder; el resto mira la pregunta. */
export default function Controller({ sala }: ControllerProps) {
  const locale = useLocale();
  const t = copy[locale];
  const s = shared[locale];
  const view = readShared(sala.shared);
  const mine = readMine(sala.mine);
  const game = view && view !== "lobby" ? view : null;
  const myTurn = !!game && !!mine && game.phase !== "over" && game.current === mine.index;
  // Lo que toqué en esta pregunta (por número de giro), hasta que la tele revele.
  const [tapped, setTapped] = useState<{ spins: number; category: number; choice: number } | null>(
    null,
  );
  const left = useRemaining(game?.deadline ?? null, game?.at);

  useEffect(() => {
    if (myTurn) buzz([30, 50, 30]);
  }, [myTurn]);

  if (!view || view === "lobby" || !game) return <Message title={t.lobby} text={t.lobbyText} />;
  const me = mine ? game.players[mine.index] : undefined;
  if (!mine || !me) return <Message title={t.spectator} text={t.spectatorText} />;

  const current = game.players[game.current]!;
  const send = (data: unknown) => {
    buzz();
    sala.send(data);
  };
  const choice =
    tapped && tapped.spins === game.spins && tapped.category === game.category
      ? tapped.choice
      : null;
  const Icon = SLICE_ICONS[game.category]!;

  let body;
  if (game.phase === "over") {
    const winner = [...game.players].sort((a, b) => b.badges.length - a.badges.length)[0]!;
    body = <Message title={winner.id === me.id ? t.won : t.over(winner.name)} text={s.final} big />;
  } else if (game.phase === "question" || game.phase === "reveal") {
    const reveal = game.reveal;
    body = (
      <div className="flex flex-col gap-3" data-testid="ruleta-phone-question">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="flex items-center gap-1.5 rounded-full px-3 py-1 text-caption font-semibold text-bg"
            style={{ backgroundColor: SLICE_COLORS[game.category] }}
          >
            <Icon aria-hidden className="size-3.5" />
            {s.slices[game.category]}
          </span>
          {game.forBadge ? (
            <span className="rounded-full bg-warning px-3 py-1 text-caption font-bold text-bg">
              {s.forBadge}
            </span>
          ) : null}
          <span className="ml-auto text-caption font-semibold text-text-secondary">
            {myTurn ? t.yourTurn : `${t.viewer} · ${current.name}`}
          </span>
        </div>
        <p className="font-display text-lead leading-snug font-semibold">{game.question}</p>
        {reveal ? null : <TimeBar left={left} total={QUESTION_MS} className="h-2" />}
        <ol className="flex flex-col gap-2.5">
          {game.options.map((option, index) => {
            const isCorrect = reveal?.correct === index;
            const picked = reveal ? reveal.choice === index : choice === index;
            return (
              <li key={index}>
                <button
                  type="button"
                  disabled={!mine.canAnswer || choice !== null || !!reveal}
                  aria-label={t.option(LETTERS[index]!, option)}
                  data-correct={isCorrect || undefined}
                  onClick={() => {
                    setTapped({ spins: game.spins, category: game.category, choice: index });
                    send({ t: "answer", choice: index });
                  }}
                  className={cn(
                    "flex min-h-16 w-full items-center gap-3 rounded-lg px-4 py-2 text-left text-bg transition-[transform,opacity] duration-(--duration-fast) ease-(--ease-spring) active:scale-[0.97]",
                    !myTurn && !reveal && "opacity-70",
                    reveal && !isCorrect && !picked && "opacity-35",
                    !reveal && choice !== null && !picked && "opacity-45",
                  )}
                  style={{
                    backgroundColor: OPTION_COLORS[index],
                    outline: isCorrect || (!reveal && picked) ? "3px solid #ffffff" : undefined,
                    outlineOffset: -3,
                  }}
                >
                  <Shape index={index} className="size-6 shrink-0" />
                  <span className="font-display text-body font-bold">{LETTERS[index]}</span>
                  <span className="min-w-0 flex-1 text-body leading-tight font-semibold">
                    {option}
                  </span>
                  {isCorrect ? <Check aria-hidden className="size-6" strokeWidth={3} /> : null}
                  {reveal && picked && !isCorrect ? (
                    <X aria-hidden className="size-6" strokeWidth={3} />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
        {reveal ? (
          <p
            role="status"
            data-testid="ruleta-phone-verdict"
            className={cn(
              "text-center font-display text-title font-semibold",
              reveal.choice === reveal.correct ? "text-success" : "text-text-secondary",
            )}
          >
            {reveal.choice === reveal.correct
              ? s.right
              : reveal.choice === null
                ? s.timeout
                : s.wrong}
          </p>
        ) : choice !== null ? (
          <p role="status" className="text-center text-body text-text-secondary">
            {t.sent}
          </p>
        ) : null}
      </div>
    );
  } else if (mine.canSpin) {
    body = (
      <div className="flex flex-col gap-3">
        <p className="text-center eyebrow text-aura-1">{t.yourTurn}</p>
        <Button size="lg" block className="min-h-28 text-title" onClick={() => send({ t: "spin" })}>
          {t.spin}
        </Button>
        <p className="text-center text-body text-text-secondary">{s.streak(game.streak)}</p>
        <TimeBar left={left} total={Math.max(left, 30_000)} />
      </div>
    );
  } else if (mine.picks.length > 0) {
    body = (
      <div className="flex flex-col gap-3" data-testid="ruleta-phone-pick">
        <p className="text-center eyebrow text-aura-1">{t.yourTurn}</p>
        <p className="text-center font-display text-lead font-semibold">{t.pick}</p>
        <div className="grid grid-cols-2 gap-2.5">
          {mine.picks.map((category) => {
            const PickIcon = SLICE_ICONS[category]!;
            return (
              <button
                key={category}
                type="button"
                onClick={() => send({ t: "pick", category })}
                className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-lg px-2 text-center text-body font-semibold text-bg transition-transform duration-(--duration-fast) ease-(--ease-spring) active:scale-[0.96]"
                style={{ backgroundColor: SLICE_COLORS[category] }}
              >
                <PickIcon aria-hidden className="size-7" />
                {s.slices[category]}
              </button>
            );
          })}
        </div>
        <TimeBar left={left} total={Math.max(left, 20_000)} />
      </div>
    );
  } else if (myTurn) {
    body = <Message title={t.spinning} text="" />;
  } else {
    body = (
      <Message
        title={t.watching(current.name)}
        text={
          game.phase === "spinning" ? t.spinning : game.phase === "pick" ? t.watchPick : t.watchSpin
        }
      />
    );
  }

  return (
    <div className="flex w-full max-w-md flex-1 flex-col gap-3 self-stretch">
      <header className="glass flex items-center justify-between gap-3 rounded-xl px-4 py-3">
        <span className="eyebrow">{t.mine}</span>
        <Badges earned={me.badges} labels={s.slices} describe={s.badge} size="size-9" />
      </header>
      <section
        data-turn={myTurn || undefined}
        className={cn(
          "glass-strong flex flex-1 flex-col justify-center rounded-xl p-4",
          myTurn && "inset-ring-2 inset-ring-aura-1/70",
        )}
      >
        {body}
      </section>
    </div>
  );
}

function Message({ title, text, big }: { title: string; text: string; big?: boolean }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 text-center">
      <p className={cn("font-display font-semibold", big ? "text-headline" : "text-title")}>
        {title}
      </p>
      {text ? <p className="max-w-xs text-body text-text-secondary">{text}</p> : null}
    </div>
  );
}
