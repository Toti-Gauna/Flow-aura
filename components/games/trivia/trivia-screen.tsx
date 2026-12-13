"use client";

import { Check, Clock, Flame, Keyboard, Play, Trophy, X, Zap } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { GAMES_HUB_HREF, GameShell } from "@/components/games/hub/game-shell";
import { browserStorage, notifyStored, useStoredString } from "@/components/games/hub/use-stored";
import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton, FocusableLink } from "@/components/tv";
import { setFocus } from "@/components/tv/spatial";
import { buttonVariants } from "@/components/ui/button";
import { useDeviceTier } from "@/lib/device";
import { findGame } from "@/lib/games/registry";
import type { GenreNames, TriviaTitle } from "@/lib/games/titles";
import {
  answerQuestion,
  correctCount,
  generateQuiz,
  QUESTION_MS,
  QUESTIONS_PER_RUN,
  readTriviaBest,
  saveTriviaRecord,
  startTrivia,
  TRIVIA_BEST_KEY,
  type TriviaQuestion,
  type TriviaState,
} from "@/lib/games/trivia";
import { formatNumber } from "@/lib/i18n/format";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";

import { triviaCopy } from "./copy";

/** Cuánto se muestra la respuesta antes de pasar sola a la siguiente. */
const REVEAL_MS = 2600;
const RING = 2 * Math.PI * 44;

const GAME = findGame("trivia") ?? {
  name: { es: "Trivia", en: "Trivia" },
  colors: ["#facc15", "#ef4444"] as const,
  icon: "CircleHelp",
};

type Copy = (typeof triviaCopy)["es"];

/** Lo que Trivia usa de un título (el póster no viaja). */
export type TriviaScreenTitle = Omit<TriviaTitle, "poster">;

/** El enunciado de una pregunta, en el idioma de la interfaz. */
export function promptOf(question: TriviaQuestion, t: Copy): string {
  switch (question.kind) {
    case "year":
      return t.askYear(question.name);
    case "genre":
      return t.askGenre(question.name);
    case "type":
      return question.ask === "series" ? t.askSeries : t.askMovie;
    case "synopsis":
      return t.askSynopsis;
  }
}

type Phase = "intro" | "question" | "reveal" | "done";

const focusPop =
  "data-[focused=true]:scale-[1.04] data-[focused=true]:ring-3 data-[focused=true]:ring-white";
const pill =
  "flex h-9 items-center gap-2 rounded-full bg-white/8 px-4 inset-ring inset-ring-white/12";

/**
 * Trivia: diez preguntas armadas con el catálogo, 15 segundos cada una, puntos por rapidez y
 * por racha, repaso al final y el mejor puntaje guardado en el navegador. Se responde con
 * mouse, toque, las teclas 1 a 4, Tab + Enter o el control en TV. Las reglas viven en
 * `lib/games/trivia`.
 */
export function TriviaScreen({
  titles,
  genres,
}: {
  titles: readonly TriviaScreenTitle[];
  genres: GenreNames;
}) {
  const locale = useLocale();
  const t = triviaCopy[locale];
  const tv = useDeviceTier() === "tv";
  const [phase, setPhase] = useState<Phase>("intro");
  const [state, setState] = useState<TriviaState | null>(null);
  const [remaining, setRemaining] = useState(QUESTION_MS);
  const [improved, setImproved] = useState(false);
  const deadline = useRef(0);
  const nextRef = useRef<HTMLButtonElement>(null);

  const stored = useStoredString(TRIVIA_BEST_KEY);
  const best = useMemo(
    () => readTriviaBest({ getItem: () => stored, setItem: () => undefined }),
    [stored],
  );
  const pool = useMemo<TriviaTitle[]>(
    () => titles.map((title) => ({ ...title, poster: "" })),
    [titles],
  );
  const palettes = useMemo(
    () => new Map(titles.map((title) => [title.slug, title.palette])),
    [titles],
  );

  const total = state?.questions.length ?? QUESTIONS_PER_RUN;
  const answered = state?.answers.length ?? 0;
  // Con la respuesta a la vista se sigue viendo la pregunta recién contestada.
  const index = phase === "reveal" ? answered - 1 : answered;
  const question = state?.questions[index];
  const lastAnswer = phase === "reveal" ? state?.answers[index] : undefined;

  const begin = useCallback(() => {
    const quiz = generateQuiz(pool, genres, Math.random);
    setState(startTrivia(quiz));
    setImproved(false);
    if (quiz.length === 0) {
      setPhase("done");
      return;
    }
    deadline.current = Date.now() + QUESTION_MS;
    setRemaining(QUESTION_MS);
    setPhase("question");
    playSound("select");
  }, [pool, genres]);

  const answer = useCallback(
    (choice: number | null) => {
      if (phase !== "question" || !state) return;
      const left = deadline.current - Date.now();
      const next = answerQuestion(state, choice, left);
      if (next === state) return;
      setState(next);
      setRemaining(Math.max(0, left));
      setPhase("reveal");
      playSound(next.answers.at(-1)?.correct ? "success" : "error");
    },
    [phase, state],
  );

  const advance = useCallback(() => {
    if (phase !== "reveal" || !state) return;
    if (state.status === "finished") {
      const saved = saveTriviaRecord(browserStorage(), {
        score: state.score,
        correct: correctCount(state),
        total: state.questions.length,
      });
      if (saved.improved) notifyStored();
      setImproved(saved.improved);
      setPhase("done");
      playSound("coin");
      return;
    }
    deadline.current = Date.now() + QUESTION_MS;
    setRemaining(QUESTION_MS);
    setPhase("question");
  }, [phase, state]);

  // Reloj de la pregunta: al llegar a cero cuenta como sin responder.
  useEffect(() => {
    if (phase !== "question") return;
    const id = window.setInterval(() => {
      const left = deadline.current - Date.now();
      if (left <= 0) answer(null);
      else setRemaining(left);
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, answer]);

  // La respuesta queda a la vista un momento y sigue sola.
  useEffect(() => {
    if (phase !== "reveal") return;
    const id = window.setTimeout(advance, REVEAL_MS);
    return () => window.clearTimeout(id);
  }, [phase, advance]);

  // Teclado: 1 a 4 responden; con la respuesta a la vista, Enter o Espacio siguen.
  useEffect(() => {
    if (phase !== "question" && phase !== "reveal") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      if (phase === "question") {
        const digit = /^(?:Digit|Numpad)([1-4])$/.exec(event.code)?.[1] ?? event.key;
        if (/^[1-4]$/.test(digit)) {
          event.preventDefault();
          answer(Number(digit) - 1);
        }
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        advance();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, answer, advance]);

  // El foco acompaña: en TV, a la primera opción de cada pregunta; con la respuesta a la
  // vista, a "Siguiente"; al terminar, a "Jugar de nuevo".
  useEffect(() => {
    if (phase === "question" && tv) void setFocus("trivia:option:0");
    if (phase === "reveal") {
      if (tv) void setFocus("trivia:next");
      else nextRef.current?.focus({ preventScroll: true });
    }
    if (phase === "done" && tv) void setFocus("trivia:again");
  }, [phase, tv, index]);

  if (titles.length < 4) {
    return (
      <GameShell game={GAME}>
        <p className="m-auto max-w-md text-center text-lead text-text-secondary">{t.notEnough}</p>
      </GameShell>
    );
  }

  const number = (value: number) => formatNumber(locale, value);
  const palette = question ? palettes.get(question.slug) : undefined;
  const secondsLeft = Math.ceil(remaining / 1000);
  const urgent = phase === "question" && secondsLeft <= 5;

  return (
    <GameShell
      game={GAME}
      className="items-center"
      actions={
        state && phase !== "intro" ? (
          <p className="glass-flat flex h-11 items-center gap-2 rounded-full px-4 text-body">
            <Zap aria-hidden className="size-4 text-warning" />
            <span className="sr-only">{t.score}</span>
            <span data-testid="trivia-score" className="font-semibold tabular-nums">
              {number(state.score)}
            </span>
          </p>
        ) : undefined
      }
    >
      {phase === "intro" && (
        <section
          aria-labelledby="trivia-intro"
          className="m-auto flex w-full max-w-2xl flex-col items-center gap-7 text-center"
        >
          <div className="flex flex-col gap-3">
            <h2 id="trivia-intro" className="font-display text-headline font-semibold">
              {t.introTitle}
            </h2>
            <p className="text-lead text-text-secondary">{t.introText}</p>
          </div>
          <ul className="grid w-full gap-3 sm:grid-cols-3">
            {[Play, Clock, Flame].map((Icon, i) => (
              <li
                key={t.rules[i]}
                className="glass-flat flex items-center gap-3 rounded-lg p-4 text-left text-body sm:flex-col sm:items-start"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-white/8 inset-ring inset-ring-white/12">
                  <Icon aria-hidden className="size-5 text-warning" />
                </span>
                {t.rules[i]}
              </li>
            ))}
          </ul>
          <FocusableButton
            focusKey="trivia:start"
            initialFocus
            onClick={begin}
            className={cn(buttonVariants({ variant: "primary", size: "lg" }), "gap-2", focusPop)}
          >
            <Play aria-hidden className="fill-current" />
            {t.start}
          </FocusableButton>
          <div className="flex flex-col items-center gap-2 text-caption text-text-secondary">
            <p className="flex items-center gap-2">
              <Trophy aria-hidden className="size-4 text-warning" />
              {t.best}:{" "}
              <span className="font-semibold text-text-primary tabular-nums">
                {best ? t.bestValue(number(best.score), best.correct, best.total) : t.noBest}
              </span>
            </p>
            <p className="flex items-center gap-2 tv:hidden mobile:hidden">
              <Keyboard aria-hidden className="size-4" />
              {t.keysHint}
            </p>
          </div>
        </section>
      )}

      {(phase === "question" || phase === "reveal") && state && question && (
        <section
          aria-labelledby="trivia-question"
          className="m-auto flex w-full max-w-4xl flex-col gap-5 tv:max-w-5xl"
        >
          <div className="flex items-center gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className="flex flex-wrap items-center gap-2 text-caption text-text-secondary">
                <span className="font-semibold text-text-primary">
                  {t.question(index + 1, total)}
                </span>
                <span aria-hidden>·</span>
                {t.kinds[question.kind]}
                {state.streak > 1 && (
                  <span className="ml-1 flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 font-semibold text-warning">
                    <Flame aria-hidden className="size-3.5" />
                    {t.streak(state.streak)}
                  </span>
                )}
              </p>
              <ol aria-hidden className="flex gap-1.5">
                {state.questions.map((item, i) => {
                  const done = state.answers[i];
                  return (
                    <li
                      key={item.id}
                      className={cn(
                        "h-1.5 flex-1 rounded-full",
                        done ? (done.correct ? "bg-success" : "bg-danger") : "bg-white/12",
                        !done && i === index && "bg-white/60",
                      )}
                    />
                  );
                })}
              </ol>
            </div>
            <div
              role="timer"
              aria-label={t.timeLeft(secondsLeft)}
              className="relative grid size-16 shrink-0 place-items-center tv:size-20"
            >
              <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="rgb(255 255 255 / 0.12)"
                  strokeWidth="7"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={RING}
                  strokeDashoffset={RING * (1 - remaining / QUESTION_MS)}
                  className={cn(
                    "transition-[stroke] duration-(--duration-base)",
                    urgent ? "stroke-danger" : "stroke-warning",
                  )}
                />
              </svg>
              <span
                aria-hidden
                className={cn(
                  "font-display text-title font-semibold tabular-nums",
                  urgent && "text-danger",
                )}
              >
                {secondsLeft}
              </span>
            </div>
          </div>

          <div className="relative isolate flex min-h-40 flex-col justify-center gap-4 overflow-hidden rounded-xl bg-surface-2 p-6 ring-1 ring-white/12 sm:p-9">
            <span
              aria-hidden
              className="absolute inset-0 -z-10 opacity-55"
              style={
                palette
                  ? {
                      backgroundImage: `radial-gradient(90% 140% at 100% 0%, ${palette[1]}, transparent 60%), radial-gradient(80% 120% at 0% 100%, ${palette[0]}, transparent 65%)`,
                    }
                  : undefined
              }
            />
            <span aria-hidden className="absolute inset-0 -z-10 bg-black/45" />
            <h2
              id="trivia-question"
              className="font-display text-title leading-tight font-semibold text-balance text-white sm:text-headline"
            >
              {promptOf(question, t)}
            </h2>
            {question.kind === "synopsis" && (
              <blockquote className="border-l-2 border-white/40 pl-4 text-body text-white/85 sm:text-lead">
                {question.synopsis}
              </blockquote>
            )}
          </div>

          <ol aria-label={t.options} className="grid gap-3 sm:grid-cols-2">
            {question.options.map((option, i) => {
              const revealed = phase === "reveal";
              const isRight = revealed && i === question.correct;
              const isChosenWrong = revealed && lastAnswer?.choice === i && !lastAnswer.correct;
              return (
                <li key={`${question.id}:${i}`}>
                  <FocusableButton
                    focusKey={`trivia:option:${i}`}
                    data-option={i}
                    data-result={isRight ? "right" : isChosenWrong ? "wrong" : undefined}
                    aria-label={t.option(i + 1, option)}
                    aria-disabled={revealed || undefined}
                    onClick={() => answer(i)}
                    className={cn(
                      "glass-flat flex min-h-16 w-full items-center gap-4 rounded-lg p-3 pr-5 text-left text-lead font-medium text-text-primary outline-none tv:min-h-20",
                      "transition-[background-color,transform,opacity] duration-(--duration-fast)",
                      !revealed && "hover:bg-white/12 active:scale-[0.98]",
                      !revealed && focusPop,
                      revealed && !isRight && !isChosenWrong && "opacity-45",
                      isRight && "bg-success/20 ring-2 ring-success",
                      isChosenWrong && "bg-danger/20 ring-2 ring-danger",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-10 shrink-0 place-items-center rounded-md font-display font-semibold tabular-nums",
                        isRight
                          ? "bg-success text-bg"
                          : isChosenWrong
                            ? "bg-danger text-white"
                            : "bg-white/10 inset-ring inset-ring-white/15",
                      )}
                    >
                      {isRight ? (
                        <Check className="size-5" strokeWidth={3} />
                      ) : isChosenWrong ? (
                        <X className="size-5" strokeWidth={3} />
                      ) : (
                        i + 1
                      )}
                    </span>
                    <span className="min-w-0 flex-1">{option}</span>
                  </FocusableButton>
                </li>
              );
            })}
          </ol>

          <div className="flex min-h-12 flex-wrap items-center justify-between gap-3">
            <p
              role="status"
              aria-live="polite"
              className={cn(
                "text-body font-semibold",
                lastAnswer?.correct ? "text-success" : "text-text-primary",
              )}
            >
              {lastAnswer
                ? lastAnswer.correct
                  ? t.right(lastAnswer.points)
                  : lastAnswer.choice === null
                    ? t.timeout(question.options[question.correct] ?? "")
                    : t.wrong(question.options[question.correct] ?? "")
                : ""}
            </p>
            {phase === "reveal" && (
              <FocusableButton
                ref={nextRef}
                focusKey="trivia:next"
                onClick={advance}
                className={cn(buttonVariants({ variant: "primary" }), focusPop)}
              >
                {state.status === "finished" ? t.finish : t.next}
              </FocusableButton>
            )}
          </div>
        </section>
      )}

      {phase === "done" && state && (
        <section
          aria-labelledby="trivia-done"
          className="mx-auto flex w-full max-w-3xl flex-col gap-7 pb-6"
        >
          <div className="glass flex flex-col items-center gap-4 rounded-xl p-7 text-center sm:p-9">
            <h2 id="trivia-done" className="eyebrow text-aura-1">
              {t.doneTitle}
            </h2>
            <p className="flex items-baseline gap-2">
              <span
                data-testid="trivia-final"
                className="text-aura font-display text-display leading-none font-semibold tabular-nums"
              >
                {number(state.score)}
              </span>
              <span className="text-body text-text-secondary">{t.points}</span>
            </p>
            <ul className="flex flex-wrap justify-center gap-2 text-caption">
              <li className={pill}>
                <Check aria-hidden className="size-4 text-success" />
                {t.correctOf(correctCount(state), state.questions.length)}
              </li>
              <li className={pill}>
                <Flame aria-hidden className="size-4 text-warning" />
                {t.bestStreak(state.bestStreak)}
              </li>
              {best && (
                <li className={pill}>
                  <Trophy aria-hidden className="size-4 text-warning" />
                  {t.best}: {number(best.score)}
                </li>
              )}
            </ul>
            {improved && (
              <p className="flex items-center gap-2 rounded-full bg-warning/15 px-4 py-1.5 text-caption font-semibold text-warning inset-ring inset-ring-warning/40">
                <Trophy aria-hidden className="size-4" />
                {t.record}
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-3">
              <FocusableButton
                focusKey="trivia:again"
                onClick={begin}
                className={cn(buttonVariants({ variant: "primary" }), focusPop)}
              >
                {t.again}
              </FocusableButton>
              <FocusableLink
                href={GAMES_HUB_HREF}
                focusKey="trivia:back"
                className={cn(buttonVariants({ variant: "secondary" }), focusPop)}
              >
                {t.back}
              </FocusableLink>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="section-title">{t.review}</h3>
            <ol className="flex flex-col gap-2">
              {state.questions.map((item, i) => {
                const given = state.answers[i];
                const right = item.options[item.correct] ?? "";
                return (
                  <li key={item.id} className="glass-flat flex items-start gap-3 rounded-lg p-4">
                    <span
                      aria-hidden
                      className={cn(
                        "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full",
                        given?.correct ? "bg-success text-bg" : "bg-danger text-white",
                      )}
                    >
                      {given?.correct ? (
                        <Check className="size-4" strokeWidth={3} />
                      ) : (
                        <X className="size-4" strokeWidth={3} />
                      )}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <p className="text-body font-medium text-text-primary">
                        {i + 1}. {promptOf(item, t)}
                      </p>
                      {item.kind === "synopsis" && (
                        <p className="line-clamp-2 text-caption text-text-secondary">
                          {item.synopsis}
                        </p>
                      )}
                      <p className="text-caption text-text-secondary">
                        {!given?.correct && (
                          <>
                            {t.yourAnswer}:{" "}
                            <span className="font-semibold text-text-primary">
                              {given?.choice != null
                                ? (item.options[given.choice] ?? t.noAnswer)
                                : t.noAnswer}
                            </span>
                            {" · "}
                          </>
                        )}
                        {t.correctAnswer}:{" "}
                        <span className="font-semibold text-text-primary">{right}</span>
                      </p>
                    </div>
                    <span className="shrink-0 text-body font-semibold text-text-primary tabular-nums">
                      +{given?.points ?? 0}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}
    </GameShell>
  );
}
