"use client";

import { ArrowDown, ArrowUp, Check, Flame } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { AuraBackdrop } from "@/components/games/aura-flow/aura-backdrop";
import {
  OptionGroup,
  Podium,
  TimeBar,
  useHostGame,
  useRemaining,
} from "@/components/games/gran-barrio/host-kit";
import { SalaCode, SalaLobby } from "@/components/games/sala/sala-lobby";
import { useSalaHost, useSalaInputs } from "@/components/games/sala/use-sala";
import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { CATEGORIES, type Category } from "@/lib/games/sabelotodo/bank";
import {
  addPlayer,
  advance,
  answer,
  COUNTS,
  createQuiz,
  isQuizState,
  MAX_PLAYERS,
  MIN_PLAYERS,
  privateView,
  publicView,
  QUESTION_MS,
  QuizInput,
  READY_MS,
  REVEAL_MS,
  type QuestionCount,
  type QuizPublicView,
  type QuizState,
} from "@/lib/games/sabelotodo/engine";
import { formatNumber } from "@/lib/i18n/format";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";

import { CATEGORY_COLORS, copy, LETTERS, OPTION_COLORS, Shape } from "./shared";

const SLUG = "sabelotodo";
const ctx = () => ({ random: Math.random, now: Date.now() });

/** `/games/sabelotodo`: la tele muestra la pregunta y guarda la respuesta; los celulares contestan. */
export default function SabelotodoScreen() {
  const locale = useLocale();
  const t = copy[locale];
  const sala = useSalaHost(SLUG);
  const [state, update] = useHostGame<QuizState>(SLUG, sala.code, isQuizState);
  const [count, setCount] = useState<QuestionCount>(10);
  const [category, setCategory] = useState<Category | "todas">("todas");

  useSalaInputs(sala, (from, data) => {
    const input = QuizInput.safeParse(data);
    if (!input.success) return;
    update((quiz) => (quiz ? answer(quiz, from, input.data, ctx()) : quiz));
  });

  // Quien entra con la partida empezada juega desde la próxima pregunta.
  const { players } = sala;
  useEffect(() => {
    update((quiz) => {
      if (!quiz || quiz.phase === "question") return quiz;
      return players.reduce((next, seat) => addPlayer(next, seat), quiz);
    });
  }, [players, state?.phase, update]);

  useEffect(() => {
    if (sala.status !== "open" || !sala.code) return;
    if (!state) {
      sala.send({ g: SLUG, phase: "lobby" });
      return;
    }
    sala.send(publicView(state, locale, Date.now()));
    for (const player of state.players) sala.sendTo(player.id, privateView(state, player.id));
  }, [sala, state, locale]);

  useEffect(() => {
    if (!state || state.phase === "final") return;
    const timer = setTimeout(
      () => update((quiz) => (quiz === state ? advance(quiz, ctx()) : quiz)),
      Math.max(0, state.deadline - Date.now()) + 30,
    );
    return () => clearTimeout(timer);
  }, [state, update]);

  const view = useMemo(() => (state ? publicView(state, locale, 0) : null), [state, locale]);

  const phaseKey = view ? `${view.index}-${view.phase}` : "";
  const heard = useRef("");
  useEffect(() => {
    if (!phaseKey || heard.current === phaseKey) return;
    const first = heard.current === "";
    heard.current = phaseKey;
    if (first) return;
    if (phaseKey.endsWith("question")) playSound("whoosh");
    else if (phaseKey.endsWith("reveal")) playSound("success");
    else if (phaseKey.endsWith("final")) playSound("intro");
  }, [phaseKey]);

  const start = () => {
    const seats = sala.players.filter((player) => player.connected).slice(0, MAX_PLAYERS);
    if (seats.length < MIN_PLAYERS) return;
    playSound("intro");
    update(() => createQuiz(seats, { count, category }, ctx()));
  };

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <AuraBackdrop />
      <main id="main" className="flex flex-1 items-center justify-center p-5 lg:p-8">
        {!view ? (
          <SalaLobby
            sala={sala}
            title={t.title}
            pitch={t.pitch}
            min={MIN_PLAYERS}
            max={MAX_PLAYERS}
            onStart={start}
          >
            <OptionGroup<QuestionCount>
              label={t.count}
              value={count}
              onChange={setCount}
              options={COUNTS.map((value) => ({ value, label: String(value) }))}
            />
            <OptionGroup<Category | "todas">
              label={t.category}
              value={category}
              onChange={setCategory}
              options={[
                { value: "todas", label: t.all },
                ...CATEGORIES.map((value) => ({ value, label: t.categories[value] })),
              ]}
            />
          </SalaLobby>
        ) : view.phase === "final" ? (
          <Final view={view} onAgain={() => update(() => null)} onExit={sala.end} />
        ) : (
          <Round
            view={view}
            code={sala.code}
            onNext={() => update((quiz) => (quiz ? advance(quiz, ctx(), true) : quiz))}
          />
        )}
      </main>
    </div>
  );
}

function Round({
  view,
  code,
  onNext,
}: {
  view: QuizPublicView;
  code: string | null;
  onNext(): void;
}) {
  const locale = useLocale();
  const t = copy[locale];
  const reduce = usePrefersReducedMotion();
  const left = useRemaining(view.deadline);
  const total =
    view.phase === "ready" ? READY_MS : view.phase === "question" ? QUESTION_MS : REVEAL_MS;
  const seconds = Math.ceil(left / 1000);
  const reveal = view.reveal;
  const most = reveal ? Math.max(1, ...reveal.counts) : 1;
  const last = view.index + 1 >= view.total;

  return (
    <div className="flex w-full max-w-[110rem] flex-col gap-6 self-stretch">
      <header className="flex flex-wrap items-center gap-3">
        <p
          className="glass-subtle rounded-full px-4 py-1.5 text-body font-semibold"
          data-testid="sabe-progress"
        >
          {t.question(view.index + 1, view.total)}
        </p>
        <p
          className="rounded-full px-4 py-1.5 text-body font-semibold text-bg"
          style={{ backgroundColor: CATEGORY_COLORS[view.category] }}
        >
          {t.categories[view.category]}
        </p>
        {view.double ? (
          <p className="rounded-full bg-warning px-4 py-1.5 text-body font-bold text-bg">
            {t.double}
          </p>
        ) : null}
        <SalaCode code={code} className="ml-auto" />
      </header>

      <div className="grid min-h-0 flex-1 items-center gap-8 lg:grid-cols-[minmax(0,1fr)_auto]">
        <section className="flex min-w-0 flex-col gap-6">
          <AnimatePresence mode="wait">
            <motion.h1
              key={view.index}
              data-testid="sabe-question"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.42, ease: [0.2, 0, 0, 1] }}
              className="font-display text-headline font-semibold text-balance"
            >
              {view.question}
            </motion.h1>
          </AnimatePresence>

          <div className="flex items-center gap-4">
            {view.phase === "reveal" ? (
              <p className="eyebrow text-aura-1">{t.correct}</p>
            ) : (
              <>
                <span
                  role="timer"
                  aria-label={t.seconds(seconds)}
                  className={cn(
                    "grid size-16 shrink-0 place-items-center rounded-full font-display text-title font-semibold tabular-nums inset-ring-2",
                    view.phase === "question" && seconds <= 5
                      ? "text-warning inset-ring-warning"
                      : "inset-ring-white/20",
                  )}
                >
                  {seconds}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <TimeBar left={left} total={total} className="h-2.5" />
                  <p className="text-body text-text-secondary" data-testid="sabe-status">
                    {view.phase === "ready"
                      ? t.ready
                      : t.answered(view.answered.length, view.board.length)}
                  </p>
                </div>
              </>
            )}
          </div>

          <ol className="grid gap-3 sm:grid-cols-2" data-testid="sabe-options">
            {LETTERS.map((letter, index) => {
              const text = view.options[index];
              const isCorrect = reveal?.correct === index;
              const chosen = reveal?.counts[index] ?? 0;
              return (
                <motion.li
                  key={`${view.index}-${index}`}
                  data-correct={isCorrect || undefined}
                  initial={false}
                  animate={{
                    opacity: text === undefined ? 0.25 : reveal && !isCorrect ? 0.38 : 1,
                    scale: reveal && isCorrect && !reduce ? 1.02 : 1,
                  }}
                  transition={{ duration: 0.26, delay: text && !reveal ? index * 0.06 : 0 }}
                  className="relative flex min-h-24 items-center gap-4 overflow-hidden rounded-lg px-5 py-4 text-bg tv:min-h-32"
                  style={{
                    backgroundColor: OPTION_COLORS[index],
                    outline: isCorrect ? "4px solid #ffffff" : undefined,
                    outlineOffset: isCorrect ? -4 : undefined,
                  }}
                >
                  {reveal ? (
                    <span
                      aria-hidden
                      className="absolute inset-y-0 left-0 origin-left bg-black/15 transition-transform duration-(--duration-slow) ease-(--ease-emphasized)"
                      style={{ width: "100%", transform: `scaleX(${chosen / most})` }}
                    />
                  ) : null}
                  <Shape index={index} className="relative size-9 shrink-0" />
                  <span className="relative font-display text-lead font-bold">{letter}</span>
                  <span className="relative min-w-0 flex-1 font-display text-title leading-tight font-semibold text-balance">
                    {text ?? ""}
                  </span>
                  {reveal ? (
                    <span className="relative flex items-center gap-1.5 font-display text-title font-bold tabular-nums">
                      {isCorrect ? <Check aria-hidden className="size-7" strokeWidth={3} /> : null}
                      {chosen}
                    </span>
                  ) : null}
                </motion.li>
              );
            })}
          </ol>
        </section>

        <aside className="glass flex w-full flex-col gap-3 rounded-xl p-5 lg:w-[24rem] tv:lg:w-[30rem]">
          <h2 className="eyebrow">{t.board}</h2>
          <ol className="flex flex-col gap-2" data-testid="sabe-board">
            {view.board.slice(0, 5).map((row) => {
              const moved = row.before === undefined ? 0 : row.before - row.rank;
              const done = view.phase === "question" && view.answered.includes(row.id);
              return (
                <motion.li
                  key={row.id}
                  layout={!reduce}
                  transition={{ type: "spring", stiffness: 260, damping: 30 }}
                  data-player={row.name}
                  className="glass-flat flex items-center gap-3 rounded-full py-2 pr-4 pl-2"
                >
                  <span className="w-6 text-center font-display text-lead font-semibold text-text-secondary tabular-nums">
                    {row.rank}
                  </span>
                  <span
                    aria-hidden
                    className="grid size-9 shrink-0 place-items-center rounded-full text-body font-bold text-bg"
                    style={{ backgroundColor: row.color }}
                  >
                    {done ? (
                      <Check className="size-5" strokeWidth={3} />
                    ) : (
                      row.name.slice(0, 1).toUpperCase()
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-lead font-semibold">
                    {row.name}
                  </span>
                  {moved !== 0 ? (
                    <span
                      role="img"
                      aria-label={moved > 0 ? t.up(moved) : t.down(-moved)}
                      className={moved > 0 ? "text-success" : "text-danger"}
                    >
                      {moved > 0 ? (
                        <ArrowUp className="size-5" />
                      ) : (
                        <ArrowDown className="size-5" />
                      )}
                    </span>
                  ) : null}
                  {(row.streak ?? 0) >= 2 ? (
                    <span
                      role="img"
                      aria-label={t.streak(row.streak ?? 0)}
                      className="flex items-center text-caption font-bold text-warning"
                    >
                      <Flame className="size-4" />
                      {row.streak}
                    </span>
                  ) : null}
                  <span className="flex flex-col items-end leading-none">
                    <span className="font-display text-lead font-semibold tabular-nums">
                      {formatNumber(locale, row.score)}
                    </span>
                    {row.gain ? (
                      <span className="text-caption font-semibold text-success tabular-nums">
                        +{formatNumber(locale, row.gain)}
                      </span>
                    ) : null}
                  </span>
                </motion.li>
              );
            })}
          </ol>
          {view.phase === "reveal" ? (
            <FocusableButton
              className={cn(buttonVariants({ variant: "secondary" }), "mt-1 self-end")}
              onClick={onNext}
            >
              {last ? t.results : t.next}
            </FocusableButton>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function Final({
  view,
  onAgain,
  onExit,
}: {
  view: QuizPublicView;
  onAgain(): void;
  onExit(): void;
}) {
  const locale = useLocale();
  const t = copy[locale];
  const winner = view.board[0];
  return (
    <section
      data-testid="sabe-final"
      className="glass-strong flex w-full max-w-3xl flex-col items-center gap-6 rounded-xl p-8 text-center"
    >
      <p className="eyebrow">{t.final}</p>
      <h1 className="text-aura font-display text-headline font-semibold">
        {winner ? t.winner(winner.name) : t.final}
      </h1>
      <Podium
        entries={view.board.map((row) => ({
          id: row.id,
          name: row.name,
          color: row.color,
          score: t.points(formatNumber(locale, row.score)),
        }))}
      />
      <div className="flex flex-wrap justify-center gap-3">
        <FocusableButton className={buttonVariants({ size: "lg" })} onClick={onAgain}>
          {t.again}
        </FocusableButton>
        <Link
          href="/aura"
          onClick={onExit}
          className={buttonVariants({ variant: "secondary", size: "lg" })}
        >
          {t.exit}
        </Link>
      </div>
    </section>
  );
}
