"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { AuraBackdrop } from "@/components/games/aura-flow/aura-backdrop";
import { SalaCode, SalaLobby } from "@/components/games/sala/sala-lobby";
import { useSalaHost, useSalaInputs } from "@/components/games/sala/use-sala";
import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import {
  baseRent,
  CUADRA_COLORS,
  LEVEL_FACTORS,
  LINE_FEES,
  SPACES,
} from "@/lib/games/gran-barrio/board";
import {
  actors,
  apply,
  BarrioAction,
  createGame,
  isBarrioState,
  MAX_PLAYERS,
  MIN_PLAYERS,
  nextDeadline,
  PHASE_MS,
  AUCTION_MS,
  TRADE_MS,
  privateView,
  publicView,
  timeout,
  type BarrioPublicView,
  type BarrioState,
  type GameLength,
} from "@/lib/games/gran-barrio/engine";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";

import { Board, useBoardTexture, useWalkingTokens } from "./board";
import { cardText, copy, logText, money, spaceName, type BarrioCopy } from "./copy";
import { OptionGroup, Podium, TimeBar, useHostGame, useRemaining } from "./host-kit";
import { Die, TokenBadge } from "./tokens";

const SLUG = "gran-barrio";
/** Si a quien le toca se le cayó el celular, la partida no lo espera el reloj entero. */
const AWAY_MS = 6000;
const SOUNDS: Record<string, Parameters<typeof playSound>[0]> = {
  roll: "tick",
  buy: "coin",
  won: "coin",
  rent: "coin",
  paid: "coin",
  salary: "coin",
  card: "open",
  auction: "whoosh",
  offer: "open",
  trade: "success",
  noTrade: "close",
  upgrade: "select",
  siesta: "back",
  bankrupt: "error",
  over: "success",
};

/** `/games/gran-barrio`: la tele es el tablero y la autoridad de la partida. */
export default function GranBarrioScreen() {
  const locale = useLocale();
  const t = copy[locale];
  const sala = useSalaHost(SLUG);
  const [state, update] = useHostGame<BarrioState>(SLUG, sala.code, isBarrioState);
  const [length, setLength] = useState<GameLength>("corta");

  useSalaInputs(sala, (from, data) => {
    const action = BarrioAction.safeParse(data);
    if (!action.success) return;
    update((game) =>
      game ? apply(game, from, action.data, { random: Math.random, now: Date.now() }) : game,
    );
  });

  // Publica el estado: el público a todos y a cada jugador el suyo.
  useEffect(() => {
    if (sala.status !== "open" || !sala.code) return;
    if (!state) {
      sala.send({ g: SLUG, phase: "lobby", length });
      return;
    }
    sala.send(publicView(state, Date.now()));
    for (const player of state.players) sala.sendTo(player.id, privateView(state, player.id));
  }, [sala, state, length]);

  // Relojes: al vencer, la acción automática. Si quien tiene que jugar no está, antes.
  const connected = sala.players
    .filter((player) => player.connected)
    .map((player) => player.id)
    .join(",");
  useEffect(() => {
    if (!state) return;
    const due = nextDeadline(state);
    if (due === null) return;
    const online = new Set(connected.split(","));
    const away = actors(state).every((index) => !online.has(state.players[index]!.id));
    const wait = Math.max(0, away ? Math.min(due - Date.now(), AWAY_MS) : due - Date.now());
    const timer = setTimeout(() => {
      update((game) =>
        game === state ? timeout(game, { random: Math.random, now: Date.now() }, away) : game,
      );
    }, wait + 30);
    return () => clearTimeout(timer);
  }, [state, connected, update]);

  const view = useMemo(() => (state ? publicView(state, 0) : null), [state]);

  // Un sonido por novedad del registro.
  const heard = useRef(-1);
  useEffect(() => {
    if (!view) return;
    const last = view.log[view.log.length - 1];
    if (heard.current >= 0 && view.seq !== heard.current && last) {
      const sound = SOUNDS[last.k];
      if (sound) playSound(sound);
    }
    heard.current = view.seq;
  }, [view]);

  const start = () => {
    const seats = sala.players.filter((player) => player.connected).slice(0, MAX_PLAYERS);
    if (seats.length < MIN_PLAYERS) return;
    playSound("intro");
    update(() => createGame(seats, length, { random: Math.random, now: Date.now() }));
  };

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <AuraBackdrop />
      <main id="main" className="flex flex-1 items-center justify-center p-4 lg:p-6">
        {view ? (
          <Match
            view={view}
            code={sala.code}
            onAgain={() => update(() => null)}
            onExit={sala.end}
          />
        ) : (
          <SalaLobby
            sala={sala}
            title={t.title}
            pitch={t.pitch}
            min={MIN_PLAYERS}
            max={MAX_PLAYERS}
            onStart={start}
          >
            <OptionGroup<GameLength>
              label={t.length}
              value={length}
              onChange={setLength}
              options={(["corta", "media", "larga"] as const).map((value) => ({
                value,
                label: t.lengths[value],
              }))}
            />
          </SalaLobby>
        )}
      </main>
    </div>
  );
}

function Match({
  view,
  code,
  onAgain,
  onExit,
}: {
  view: BarrioPublicView;
  code: string | null;
  onAgain(): void;
  onExit(): void;
}) {
  const locale = useLocale();
  const t = copy[locale];
  const reduce = usePrefersReducedMotion();
  const shown = useWalkingTokens(view, reduce);
  const texture = useBoardTexture();
  const walking = view.players.some((player, index) => (shown[index] ?? player.pos) !== player.pos);

  return (
    <div className="flex w-full items-center justify-center gap-6 xl:gap-10">
      <div
        data-testid="barrio-board"
        className="relative aspect-square w-[min(calc(100dvh-2.5rem),60vw)] shrink-0"
      >
        <Board view={view} shown={shown} texture={texture} className="size-full" />
        <div className="absolute inset-[21%] flex items-center justify-center">
          <Centre view={view} walking={walking} t={t} />
        </div>
      </div>

      <aside className="flex min-w-0 flex-1 flex-col gap-4 self-stretch py-1 xl:max-w-xl">
        <header className="flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <h1 className="text-aura font-display text-title font-semibold">{t.title}</h1>
            <p className="eyebrow" data-testid="barrio-round">
              {t.round(view.round, view.maxRounds)}
              {view.holiday > 0 ? ` · ${t.holiday}` : ""}
            </p>
          </div>
          <SalaCode code={code} />
        </header>

        <section aria-label={t.players}>
          <ul className="flex flex-col gap-2">
            {view.players.map((player, index) => {
              const turn = index === view.current && view.phase !== "over";
              return (
                <li
                  key={player.id}
                  data-player={player.name}
                  data-turn={turn || undefined}
                  className={cn(
                    "glass-flat flex items-center gap-3 rounded-lg px-3 py-2.5 transition-[opacity,background-color] duration-(--duration-base)",
                    turn && "bg-white/10",
                    player.out && "opacity-45",
                  )}
                  style={
                    turn ? { outline: `2px solid ${player.color}`, outlineOffset: -2 } : undefined
                  }
                >
                  <TokenBadge token={player.token} color={player.color} className="size-11" />
                  <div className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className="truncate font-display text-lead font-semibold">
                      {player.name}
                    </span>
                    <span className="truncate text-caption text-text-secondary">
                      {player.out
                        ? t.out
                        : `${t.lots(player.lots)} · ${t.worth} ${money(locale, player.worth)}`}
                      {player.asleep ? ` · ${t.asleep}` : ""}
                    </span>
                  </div>
                  <span
                    data-testid="barrio-cash"
                    className="font-display text-title font-semibold tabular-nums"
                  >
                    {money(locale, player.cash)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-label={t.log} className="flex min-h-0 flex-1 flex-col gap-2">
          <h2 className="eyebrow">{t.log}</h2>
          <ol aria-live="polite" className="flex flex-col gap-1.5 overflow-hidden">
            {[...view.log]
              .reverse()
              .slice(0, 5)
              .map((entry, index) => (
                <li
                  key={view.seq - index}
                  className={cn(
                    "truncate text-body motion-safe:animate-fade-up",
                    index === 0 ? "text-text-primary" : "text-text-secondary",
                  )}
                  style={{ opacity: 1 - index * 0.16 }}
                >
                  {logText(locale, entry, view)}
                </li>
              ))}
          </ol>
        </section>
      </aside>

      <AnimatePresence>
        {view.phase === "over" && view.ranking ? (
          <motion.div
            key="final"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-10 flex items-center justify-center bg-bg/70 p-6"
          >
            <section
              data-testid="barrio-final"
              className="glass-strong flex w-full max-w-3xl flex-col items-center gap-6 rounded-xl p-8 text-center"
            >
              <p className="eyebrow">{t.final}</p>
              <h2 className="text-aura font-display text-headline font-semibold">
                {t.winner(view.players[view.ranking[0]!]!.name)}
              </h2>
              <Podium
                entries={view.ranking.map((index) => {
                  const player = view.players[index]!;
                  return {
                    id: player.id,
                    name: player.name,
                    color: player.color,
                    score: player.out ? t.out : money(locale, player.worth),
                  };
                })}
                icon={(entry) => {
                  const player = view.players.find((candidate) => candidate.id === entry.id);
                  return player ? (
                    <TokenBadge token={player.token} color={player.color} className="size-full" />
                  ) : null;
                }}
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
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/** El centro del tablero: dados y turno, o el panel de lo que está pasando. */
function Centre({ view, walking, t }: { view: BarrioPublicView; walking: boolean; t: BarrioCopy }) {
  const locale = useLocale();
  const reduce = usePrefersReducedMotion();
  const current = view.players[view.current]!;
  const left = useRemaining(view.deadline);
  const kind = view.trade
    ? "trade"
    : view.auction
      ? "auction"
      : walking
        ? "dice"
        : view.phase === "card" || view.phase === "buy" || view.phase === "pay"
          ? view.phase
          : "dice";
  const total =
    kind === "trade"
      ? TRADE_MS
      : kind === "auction"
        ? AUCTION_MS
        : (PHASE_MS[view.phase as keyof typeof PHASE_MS] ?? 0);

  let body: ReactNode;
  if (kind === "trade" && view.trade) {
    const { trade } = view;
    const side = (lot: number | null, cash: number) =>
      [lot === null ? null : spaceName(locale, lot), cash > 0 ? money(locale, cash) : null]
        .filter(Boolean)
        .join(" + ") || t.nothing;
    body = (
      <Panel eyebrow={t.trade} testid="barrio-trade">
        <p className="font-display text-lead font-semibold">
          {t.tradeFrom(view.players[trade.from]!.name, view.players[trade.to]!.name)}
        </p>
        <dl className="grid w-full grid-cols-2 gap-3 text-left">
          <div className="glass-flat rounded-md p-3">
            <dt className="eyebrow">{t.gives}</dt>
            <dd className="text-body font-semibold">{side(trade.giveLot, trade.giveCash)}</dd>
          </div>
          <div className="glass-flat rounded-md p-3">
            <dt className="eyebrow">{t.wants}</dt>
            <dd className="text-body font-semibold">{side(trade.getLot, trade.getCash)}</dd>
          </div>
        </dl>
      </Panel>
    );
  } else if (kind === "auction" && view.auction) {
    const { auction } = view;
    const leader = view.players[auction.bidder];
    body = (
      <Panel eyebrow={t.auction} testid="barrio-auction">
        <SpaceTitle space={auction.space} />
        <p
          data-testid="barrio-bid"
          className="font-display text-display leading-none font-semibold tabular-nums"
          style={{ color: leader?.color }}
        >
          {money(locale, auction.bid)}
        </p>
        <p className="text-lead font-semibold">{leader ? t.leading(leader.name) : t.noBid}</p>
      </Panel>
    );
  } else if (kind === "card" && view.card !== null) {
    const text = cardText(locale, view.card);
    body = (
      <Panel eyebrow={t.surprise} testid="barrio-card" accent="#e879f9">
        <p className="font-display text-title leading-tight font-semibold">{text.story}</p>
        {text.effect ? <p className="text-lead font-semibold text-aura-1">{text.effect}</p> : null}
      </Panel>
    );
  } else if (kind === "pay" && view.pay) {
    const { pay } = view;
    const to = pay.to.length === 1 ? view.players[pay.to[0]!] : null;
    body = (
      <Panel eyebrow={pay.why === "rent" ? t.rent : t.surprise} testid="barrio-pay">
        {pay.why === "rent" ? <SpaceTitle space={current.pos} /> : null}
        <p className="font-display text-display leading-none font-semibold tabular-nums">
          {money(locale, pay.amount * Math.max(1, pay.to.length))}
        </p>
        <p className="text-lead font-semibold">
          {current.name} · {to ? t.payTo(to.name) : pay.to.length > 1 ? t.payEach : t.payBank}
        </p>
      </Panel>
    );
  } else if (kind === "buy") {
    const info = SPACES[current.pos]!;
    body = (
      <Panel eyebrow={t.free} testid="barrio-buy">
        <SpaceTitle space={current.pos} />
        <p className="font-display text-display leading-none font-semibold tabular-nums">
          {money(locale, info.price)}
        </p>
        <p className="text-body text-text-secondary">
          {info.kind === "lot"
            ? `${t.rent} ${money(locale, baseRent(current.pos))} → ${money(locale, baseRent(current.pos) * LEVEL_FACTORS[3])}`
            : info.kind === "line"
              ? `${t.rent} ${LINE_FEES.slice(1)
                  .map((fee) => money(locale, fee))
                  .join(" · ")}`
              : `${t.rent} × 🎲`}
        </p>
        <p className="text-lead font-semibold">
          {current.name}: {t.prompts.buy}
        </p>
      </Panel>
    );
  } else {
    const prompt =
      view.phase === "roll"
        ? current.asleep
          ? t.prompts.asleep
          : view.again
            ? t.prompts.rollAgain
            : t.prompts.roll
        : view.phase === "manage"
          ? t.prompts.manage
          : "";
    body = (
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex gap-3" data-testid="barrio-dice">
          {(view.dice ?? [1, 1]).map((value, index) => (
            <motion.div
              key={`${index}-${view.seq}-${value}`}
              initial={reduce ? false : { rotate: index ? 40 : -40, scale: 0.7 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 18 }}
              className={view.dice ? undefined : "opacity-30"}
            >
              <Die value={value} className="size-20 tv:size-24" />
            </motion.div>
          ))}
        </div>
        <p
          data-testid="barrio-turn"
          className="flex items-center gap-2.5 font-display text-title font-semibold"
        >
          <TokenBadge token={current.token} color={current.color} className="size-9" />
          {t.turnOf(current.name)}
        </p>
        {prompt && !walking ? (
          <p className="max-w-xs text-lead text-text-secondary">{prompt}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={kind}
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
          transition={{ duration: 0.26, ease: [0.05, 0.7, 0.1, 1] }}
          className="flex w-full justify-center"
        >
          {body}
        </motion.div>
      </AnimatePresence>
      {view.phase !== "over" && total > 0 ? (
        <TimeBar left={left} total={total} className="max-w-56" />
      ) : null}
    </div>
  );
}

function Panel({
  eyebrow,
  testid,
  accent,
  children,
}: {
  eyebrow: string;
  testid: string;
  accent?: string;
  children: ReactNode;
}) {
  return (
    <section
      data-testid={testid}
      className="glass-strong flex w-full flex-col items-center gap-3 rounded-xl px-6 py-5 text-center"
    >
      <p className="eyebrow" style={accent ? { color: accent } : undefined}>
        {eyebrow}
      </p>
      {children}
    </section>
  );
}

function SpaceTitle({ space }: { space: number }) {
  const locale = useLocale();
  const info = SPACES[space]!;
  return (
    <p className="flex items-center gap-2.5 font-display text-title leading-tight font-semibold">
      {info.kind === "lot" ? (
        <span
          aria-hidden
          className="size-4 shrink-0 rounded-full"
          style={{ backgroundColor: CUADRA_COLORS[info.cuadra] }}
        />
      ) : null}
      {spaceName(locale, space)}
    </p>
  );
}
