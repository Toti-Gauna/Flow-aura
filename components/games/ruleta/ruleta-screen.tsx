"use client";

import { Check, X } from "lucide-react";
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
import { LETTERS, OPTION_COLORS, Shape } from "@/components/games/sabelotodo/shared";
import { SalaCode, SalaLobby } from "@/components/games/sala/sala-lobby";
import { useSalaHost, useSalaInputs } from "@/components/games/sala/use-sala";
import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import {
  advance,
  createRuleta,
  GOALS,
  isRuletaState,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PICK_MS,
  play,
  privateView,
  publicView,
  QUESTION_MS,
  RuletaInput,
  SPIN_WAIT_MS,
  WILD_SLICE,
  type Goal,
  type RuletaPublicView,
  type RuletaState,
} from "@/lib/games/ruleta/engine";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";

import { Badges, copy, SLICE_COLORS, SLICE_ICONS } from "./shared";
import { Wheel } from "./wheel";

const SLUG = "ruleta";
const AWAY_MS = 6000;
const ctx = () => ({ random: Math.random, now: Date.now() });

/** `/games/ruleta`: la tele muestra la ruleta y la pregunta; cada celular gira y responde. */
export default function RuletaScreen() {
  const locale = useLocale();
  const t = copy[locale];
  const sala = useSalaHost(SLUG);
  const [state, update] = useHostGame<RuletaState>(SLUG, sala.code, isRuletaState);
  const [goal, setGoal] = useState<Goal>(6);

  useSalaInputs(sala, (from, data) => {
    const input = RuletaInput.safeParse(data);
    if (!input.success) return;
    update((game) => (game ? play(game, from, input.data, ctx()) : game));
  });

  useEffect(() => {
    if (sala.status !== "open" || !sala.code) return;
    if (!state) {
      sala.send({ g: SLUG, phase: "lobby" });
      return;
    }
    sala.send(publicView(state, locale, Date.now()));
    for (const player of state.players) sala.sendTo(player.id, privateView(state, player.id));
  }, [sala, state, locale]);

  // Relojes. Si a quien le toca se le cayó el celular, no se espera el reloj entero.
  const connected = sala.players
    .filter((player) => player.connected)
    .map((player) => player.id)
    .join(",");
  useEffect(() => {
    if (!state || state.phase === "over") return;
    const waiting = state.phase === "spin" || state.phase === "pick" || state.phase === "question";
    const away = waiting && !connected.split(",").includes(state.players[state.current]!.id);
    const due = state.deadline - Date.now();
    const timer = setTimeout(
      () => update((game) => (game === state ? advance(game, ctx(), away) : game)),
      Math.max(0, away ? Math.min(due, AWAY_MS) : due) + 30,
    );
    return () => clearTimeout(timer);
  }, [state, connected, update]);

  const view = useMemo(() => (state ? publicView(state, locale, 0) : null), [state, locale]);

  const mark = view ? `${view.spins}-${view.phase}` : "";
  const heard = useRef("");
  useEffect(() => {
    if (!mark || heard.current === mark) return;
    const first = heard.current === "";
    heard.current = mark;
    if (first || !view) return;
    if (view.phase === "spinning") playSound("whoosh");
    else if (view.phase === "question") playSound("open");
    else if (view.phase === "reveal") {
      playSound(view.reveal && view.reveal.choice === view.reveal.correct ? "success" : "error");
    } else if (view.phase === "over") playSound("intro");
  }, [mark, view]);

  const start = () => {
    const seats = sala.players.filter((player) => player.connected).slice(0, MAX_PLAYERS);
    if (seats.length < MIN_PLAYERS) return;
    playSound("intro");
    update(() => createRuleta(seats, goal, ctx()));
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
            <OptionGroup<Goal>
              label={t.goal}
              value={goal}
              onChange={setGoal}
              options={GOALS.map((value) => ({ value, label: t.goals[value] }))}
            />
          </SalaLobby>
        ) : view.phase === "over" ? (
          <Final view={view} onAgain={() => update(() => null)} onExit={sala.end} />
        ) : (
          <Table view={view} code={sala.code} />
        )}
      </main>
    </div>
  );
}

function Table({ view, code }: { view: RuletaPublicView; code: string | null }) {
  const locale = useLocale();
  const t = copy[locale];
  const reduce = usePrefersReducedMotion();
  const current = view.players[view.current]!;
  const left = useRemaining(view.deadline);
  const asking = view.phase === "question" || view.phase === "reveal";
  const total =
    view.phase === "question" ? QUESTION_MS : view.phase === "pick" ? PICK_MS : SPIN_WAIT_MS;
  const Icon = SLICE_ICONS[view.category]!;
  const landed = view.phase !== "spin" && view.phase !== "spinning" ? view.slice : -1;
  const reveal = view.reveal;
  const right = !!reveal && reveal.choice === reveal.correct;

  return (
    <div className="grid w-full max-w-[110rem] items-center gap-8 self-stretch lg:grid-cols-[auto_minmax(0,1fr)] xl:gap-12">
      <section className="flex flex-col items-center gap-4">
        <Wheel
          slice={view.slice}
          spins={view.spins}
          spinning={view.phase === "spinning"}
          label={t.wheel}
          className="aspect-square w-[min(62dvh,40vw)]"
        />
        <p
          data-testid="ruleta-landed"
          className={cn(
            "rounded-full px-5 py-2 font-display text-lead font-semibold transition-opacity duration-(--duration-base)",
            landed < 0 ? "opacity-0" : "text-bg",
            landed === WILD_SLICE && "inset-ring-2 inset-ring-white/80",
          )}
          style={
            landed < 0
              ? undefined
              : landed === WILD_SLICE
                ? { backgroundColor: "#1b1d2e", color: "#f5f5fa" }
                : { backgroundColor: SLICE_COLORS[landed] }
          }
        >
          {landed < 0 ? t.spinning : t.slices[landed]}
        </p>
      </section>

      <section className="flex min-w-0 flex-col gap-5">
        <header className="flex items-center justify-between gap-3">
          <h1 className="text-aura font-display text-title font-semibold">{t.title}</h1>
          <SalaCode code={code} />
        </header>

        <ul aria-label={t.players} className="grid gap-2 sm:grid-cols-2">
          {view.players.map((player, index) => {
            const turn = index === view.current;
            return (
              <li
                key={player.id}
                data-player={player.name}
                data-turn={turn || undefined}
                className={cn(
                  "glass-flat flex items-center gap-3 rounded-lg px-3 py-2.5",
                  turn && "bg-white/10",
                )}
                style={
                  turn ? { outline: `2px solid ${player.color}`, outlineOffset: -2 } : undefined
                }
              >
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-full text-body font-bold text-bg"
                  style={{ backgroundColor: player.color }}
                >
                  {player.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 truncate font-display text-lead font-semibold">
                  {player.name}
                </span>
                <Badges earned={player.badges} labels={t.slices} describe={t.badge} />
              </li>
            );
          })}
        </ul>

        <div className="glass relative flex min-h-[21rem] flex-col justify-center gap-4 rounded-xl p-6">
          <AnimatePresence mode="wait" initial={false}>
            {asking && view.question ? (
              <motion.div
                key={`q-${view.spins}-${view.category}-${view.forBadge}`}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
                className="flex flex-col gap-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="flex items-center gap-2 rounded-full px-3.5 py-1 text-body font-semibold text-bg"
                    style={{ backgroundColor: SLICE_COLORS[view.category] }}
                  >
                    <Icon aria-hidden className="size-4" />
                    {t.slices[view.category]}
                  </span>
                  {view.forBadge ? (
                    <span className="rounded-full bg-warning px-3.5 py-1 text-body font-bold text-bg">
                      {t.forBadge}
                    </span>
                  ) : null}
                  <span className="ml-auto text-body font-semibold text-text-secondary">
                    {t.turnOf(current.name)}
                  </span>
                </div>
                <h2
                  data-testid="ruleta-question"
                  className="font-display text-title leading-tight font-semibold text-balance"
                >
                  {view.question}
                </h2>
                <ol className="grid gap-2.5 sm:grid-cols-2" data-testid="ruleta-options">
                  {view.options.map((option, index) => {
                    const isCorrect = reveal?.correct === index;
                    const picked = reveal?.choice === index;
                    return (
                      <li
                        key={index}
                        data-correct={isCorrect || undefined}
                        className={cn(
                          "flex min-h-16 items-center gap-3 rounded-lg px-4 py-2.5 text-bg transition-opacity duration-(--duration-base)",
                          reveal && !isCorrect && !picked && "opacity-35",
                          reveal && picked && !isCorrect && "opacity-70",
                        )}
                        style={{
                          backgroundColor: OPTION_COLORS[index],
                          outline: isCorrect ? "4px solid #ffffff" : undefined,
                          outlineOffset: isCorrect ? -4 : undefined,
                        }}
                      >
                        <Shape index={index} className="size-6 shrink-0" />
                        <span className="font-display text-body font-bold">{LETTERS[index]}</span>
                        <span className="min-w-0 flex-1 font-display text-lead leading-tight font-semibold">
                          {option}
                        </span>
                        {isCorrect ? (
                          <Check aria-hidden className="size-6" strokeWidth={3} />
                        ) : null}
                        {picked && !isCorrect ? (
                          <X aria-hidden className="size-6" strokeWidth={3} />
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
                {reveal ? (
                  <p
                    role="status"
                    data-testid="ruleta-verdict"
                    className={cn(
                      "font-display text-lead font-semibold",
                      right ? "text-success" : "text-text-secondary",
                    )}
                  >
                    {right ? t.right : reveal.choice === null ? t.timeout : t.wrong}
                  </p>
                ) : (
                  <TimeBar left={left} total={total} className="h-2" />
                )}
              </motion.div>
            ) : (
              <motion.div
                key={`p-${view.phase}-${view.current}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center gap-4 text-center"
              >
                <p data-testid="ruleta-turn" className="font-display text-headline font-semibold">
                  {t.turnOf(current.name)}
                </p>
                <p className="text-lead text-text-secondary">
                  {view.phase === "spinning"
                    ? t.spinning
                    : view.phase === "pick"
                      ? t.pickPrompt
                      : t.spinPrompt}
                </p>
                <p
                  className="flex items-center gap-2 text-body font-semibold"
                  aria-label={t.streak(view.streak)}
                >
                  {[0, 1, 2].map((dot) => (
                    <span
                      key={dot}
                      aria-hidden
                      className={cn(
                        "size-3 rounded-full",
                        dot < view.streak ? "bg-aura-1" : "bg-white/15",
                      )}
                    />
                  ))}
                  <span className="ml-1 text-text-secondary">{t.streak(view.streak)}</span>
                </p>
                {view.phase !== "spinning" ? (
                  <TimeBar left={left} total={total} className="max-w-64" />
                ) : null}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
}

function Final({
  view,
  onAgain,
  onExit,
}: {
  view: RuletaPublicView;
  onAgain(): void;
  onExit(): void;
}) {
  const locale = useLocale();
  const t = copy[locale];
  const ranked = [...view.players].sort((a, b) => b.badges.length - a.badges.length);
  return (
    <section
      data-testid="ruleta-final"
      className="glass-strong flex w-full max-w-3xl flex-col items-center gap-6 rounded-xl p-8 text-center"
    >
      <p className="eyebrow">{t.final}</p>
      <h1 className="text-aura font-display text-headline font-semibold">
        {t.winner(ranked[0]?.name ?? "")}
      </h1>
      <Podium
        entries={ranked.map((player) => ({
          id: player.id,
          name: player.name,
          color: player.color,
          score: t.badges(player.badges.length, view.goal),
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
