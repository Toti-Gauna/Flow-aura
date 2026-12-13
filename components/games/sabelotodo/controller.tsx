"use client";

import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";

import { buzz, TimeBar, useRemaining } from "@/components/games/gran-barrio/host-kit";
import type { ControllerProps } from "@/components/games/sala/controllers";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  QUESTION_MS,
  type QuizPrivateView,
  type QuizPublicView,
} from "@/lib/games/sabelotodo/engine";
import { defineCopy } from "@/lib/i18n/copy";
import { formatNumber } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";

import { copy as shared, LETTERS, OPTION_COLORS, Shape } from "./shared";

const copy = defineCopy({
  es: {
    lobby: "Ya estás adentro",
    lobbyText: "El quiz empieza desde la tele.",
    late: "Entrás en la próxima pregunta",
    lateText: "Mirá la tele mientras tanto.",
    ready: "Mirá la tele",
    readyText: "Leé la pregunta: enseguida aparecen las opciones.",
    pick: "Elegí tu respuesta",
    option: (letter: string) => `Opción ${letter}`,
    sent: "¡Respuesta enviada!",
    sentText: "Solo cuenta la primera. A esperar…",
    right: "¡Correcto!",
    wrong: "No era esa",
    none: "Se acabó el tiempo",
    gain: (n: string) => `+${n} puntos`,
    score: (n: string) => `${n} puntos`,
    place: (n: number) => `Vas ${n}.º`,
    finalPlace: (n: number) => `Terminaste ${n}.º`,
    over: "¡Terminó el quiz!",
  },
  en: {
    lobby: "You're in",
    lobbyText: "The quiz starts from the TV.",
    late: "You join on the next question",
    lateText: "Watch the TV in the meantime.",
    ready: "Look at the TV",
    readyText: "Read the question: the options show up in a moment.",
    pick: "Pick your answer",
    option: (letter: string) => `Option ${letter}`,
    sent: "Answer sent!",
    sentText: "Only the first one counts. Hang on…",
    right: "Correct!",
    wrong: "Not that one",
    none: "Time's up",
    gain: (n: string) => `+${n} points`,
    score: (n: string) => `${n} points`,
    place: (n: number) => `You're #${n}`,
    finalPlace: (n: number) => `You finished #${n}`,
    over: "The quiz is over!",
  },
});

function readShared(value: unknown): QuizPublicView | "lobby" | null {
  if (!value || typeof value !== "object") return null;
  const view = value as Partial<QuizPublicView>;
  if (view.g !== "sabelotodo" || typeof view.phase !== "string") return null;
  if ((view.phase as string) === "lobby") return "lobby";
  return Array.isArray(view.board) && Array.isArray(view.options) && typeof view.index === "number"
    ? (value as QuizPublicView)
    : null;
}

function readMine(value: unknown): QuizPrivateView | null {
  if (!value || typeof value !== "object") return null;
  const view = value as Partial<QuizPrivateView>;
  return typeof view.playing === "boolean" && typeof view.index === "number"
    ? (value as QuizPrivateView)
    : null;
}

/** Control de Sabelotodo: cuatro botones grandes (color + forma + letra) y el resultado. */
export default function Controller({ sala }: ControllerProps) {
  const locale = useLocale();
  const t = copy[locale];
  const s = shared[locale];
  const view = readShared(sala.shared);
  const mine = readMine(sala.mine);
  const quiz = view && view !== "lobby" ? view : null;
  // Lo que toqué en esta pregunta, hasta que la tele lo confirme.
  const [tapped, setTapped] = useState<{ index: number; choice: number } | null>(null);
  const left = useRemaining(quiz?.deadline ?? null, quiz?.at);
  const phaseKey = quiz ? `${quiz.index}-${quiz.phase}` : "";

  useEffect(() => {
    if (phaseKey.endsWith("-question")) buzz(25);
  }, [phaseKey]);

  if (!view || view === "lobby" || !quiz) return <Message title={t.lobby} text={t.lobbyText} />;
  const me = quiz.board.find((row) => row.id === sala.you);
  if (!me || !mine?.playing) return <Message title={t.late} text={t.lateText} />;

  const current = mine.index === quiz.index;
  const choice =
    current && mine.choice !== null
      ? mine.choice
      : tapped && tapped.index === quiz.index
        ? tapped.choice
        : null;
  const points = formatNumber(locale, me.score);
  const footer = (
    <p className="text-center text-body text-text-secondary">
      {t.place(me.rank)} · {t.score(points)}
    </p>
  );

  if (quiz.phase === "final") {
    return <Message title={t.over} text={`${t.finalPlace(me.rank)} · ${t.score(points)}`} big />;
  }

  if (quiz.phase === "ready") {
    return (
      <div className="flex w-full max-w-md flex-col items-center gap-4">
        <p className="eyebrow">{s.question(quiz.index + 1, quiz.total)}</p>
        <Message title={t.ready} text={t.readyText} />
        {footer}
      </div>
    );
  }

  if (quiz.phase === "reveal") {
    const result = current ? mine.result : null;
    const correct = !!result?.correct;
    return (
      <div
        role="status"
        data-testid="sabe-result"
        data-correct={correct}
        className="flex w-full max-w-md flex-col items-center gap-4 text-center"
      >
        <span
          className={cn(
            "grid size-28 place-items-center rounded-full text-bg motion-safe:animate-fade-up",
            correct ? "bg-success" : "bg-white/15 text-text-primary",
          )}
        >
          {correct ? (
            <Check aria-hidden className="size-16" strokeWidth={3} />
          ) : (
            <X aria-hidden className="size-16" strokeWidth={3} />
          )}
        </span>
        <p className="font-display text-headline font-semibold">
          {correct ? t.right : choice === null ? t.none : t.wrong}
        </p>
        {correct && result ? (
          <p className="font-display text-title font-semibold text-success">
            {t.gain(formatNumber(locale, result.gain))}
            {result.streak >= 2 ? ` · ${s.streak(result.streak)}` : ""}
          </p>
        ) : null}
        {footer}
      </div>
    );
  }

  if (choice !== null) {
    return (
      <div role="status" className="flex w-full max-w-md flex-col items-center gap-4 text-center">
        <span
          className="grid size-28 place-items-center rounded-lg text-bg motion-safe:animate-fade-up"
          style={{ backgroundColor: OPTION_COLORS[choice] }}
        >
          <Shape index={choice} className="size-14" />
        </span>
        <p className="font-display text-title font-semibold">{t.sent}</p>
        <p className="text-body text-text-secondary">{t.sentText}</p>
        {footer}
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-md flex-1 flex-col gap-3 self-stretch">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">{s.question(quiz.index + 1, quiz.total)}</p>
        <p className="text-body font-semibold">{t.pick}</p>
      </div>
      <TimeBar left={left} total={QUESTION_MS} className="h-2" />
      <div className="grid flex-1 grid-cols-2 grid-rows-2 gap-3" data-testid="sabe-buttons">
        {LETTERS.map((letter, index) => (
          <button
            key={letter}
            type="button"
            aria-label={t.option(letter)}
            onClick={() => {
              buzz(18);
              setTapped({ index: quiz.index, choice: index });
              sala.send({ t: "answer", i: quiz.index, choice: index });
            }}
            className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl text-bg inset-ring-2 inset-ring-white/30 transition-transform duration-(--duration-fast) ease-(--ease-spring) active:scale-[0.96]"
            style={{ backgroundColor: OPTION_COLORS[index] }}
          >
            <Shape index={index} className="size-16" />
            <span className="font-display text-headline leading-none font-bold">{letter}</span>
          </button>
        ))}
      </div>
      {footer}
    </div>
  );
}

function Message({ title, text, big }: { title: string; text: string; big?: boolean }) {
  return (
    <div role="status" className="flex max-w-xs flex-col items-center gap-3 text-center">
      <p className={cn("font-display font-semibold", big ? "text-headline" : "text-title")}>
        {title}
      </p>
      <p className={cn("text-text-secondary", big ? "text-lead" : "text-body")}>{text}</p>
    </div>
  );
}
