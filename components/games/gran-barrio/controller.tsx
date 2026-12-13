"use client";

import { useEffect, useState, type ReactNode } from "react";

import type { ControllerProps } from "@/components/games/sala/controllers";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import {
  baseRent,
  CUADRA_COLORS,
  CUADRAS,
  liftCost,
  mortgageValue,
  SPACES,
  upgradeCost,
  WAKE_FEE,
} from "@/lib/games/gran-barrio/board";
import {
  tradableLots,
  type BarrioAction,
  type BarrioPrivateView,
  type BarrioPublicView,
  type PrivateLot,
} from "@/lib/games/gran-barrio/engine";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { cardText, copy as shared, money, spaceName } from "./copy";
import { buzz, TimeBar, useRemaining } from "./host-kit";
import { Die, TokenBadge } from "./tokens";

const copy = defineCopy({
  es: {
    lobby: "Ya estás adentro",
    lobbyText: "La partida de Gran Barrio empieza desde la tele.",
    spectator: "Partida en curso",
    spectatorText: "Esta partida ya había empezado. Mirá la tele y sumate a la próxima.",
    roll: "Tirar los dados",
    rollAgain: "¡Dobles! Tirar de nuevo",
    wake: (n: string) => `Despertarme · ${n}`,
    sleep: "Seguir durmiendo",
    asleep: "Estás en La Siesta",
    buy: (n: string) => `Comprar · ${n}`,
    toAuction: "Subastar",
    pay: (n: string) => `Pagar ${n}`,
    short: (n: string) => `Te faltan ${n}. Hipotecá o vendé mejoras acá abajo.`,
    bankrupt: "Declararme en quiebra",
    bankruptSure: "¿Seguro? Tocá de nuevo para quebrar",
    ok: "Dale",
    end: "Terminar turno",
    offer: "Proponer trueque",
    pass: "Paso",
    youLead: "Vas ganando la subasta",
    youPassed: "Pasaste: mirá cómo termina",
    yourLot: "Lo soltaste vos: ofertan los demás",
    accept: "Aceptar",
    reject: "Rechazar",
    cancel: "Cancelar",
    waiting: (name: string) => `Esperando la respuesta de ${name}…`,
    offersYou: (name: string) => `${name} te propone un trueque`,
    youGet: "Recibís",
    youGive: "Das",
    with: "Con quién",
    myLot: "Mi local",
    theirLot: "Su local",
    none: "Ninguno",
    myCash: "Mi plata",
    theirCash: "Su plata",
    send: "Enviar oferta",
    mine: "Mis locales",
    empty: "Todavía no tenés locales. ¡A comprar!",
    upgrade: (n: string) => `Mejorar · ${n}`,
    sell: (n: string) => `Vender mejora · +${n}`,
    mortgage: (n: string) => `Hipotecar · +${n}`,
    lift: (n: string) => `Levantar hipoteca · ${n}`,
    needBlock: "Completá la cuadra para mejorar.",
    out: "Quebraste",
    outText: "Podés seguir mirando la partida en la tele.",
    over: "¡Terminó la partida!",
    place: (n: number) => `Saliste ${n}.º`,
    watching: (name: string) => `Juega ${name}`,
  },
  en: {
    lobby: "You're in",
    lobbyText: "The Gran Barrio game starts from the TV.",
    spectator: "Game in progress",
    spectatorText: "This game had already started. Watch the TV and join the next one.",
    roll: "Roll the dice",
    rollAgain: "Doubles! Roll again",
    wake: (n: string) => `Wake up · ${n}`,
    sleep: "Keep sleeping",
    asleep: "You're in La Siesta",
    buy: (n: string) => `Buy · ${n}`,
    toAuction: "Auction it",
    pay: (n: string) => `Pay ${n}`,
    short: (n: string) => `You're ${n} short. Mortgage or sell upgrades below.`,
    bankrupt: "Declare bankruptcy",
    bankruptSure: "Sure? Tap again to go bankrupt",
    ok: "OK",
    end: "End turn",
    offer: "Propose a trade",
    pass: "Pass",
    youLead: "You're leading the auction",
    youPassed: "You passed: watch how it ends",
    yourLot: "You let it go: the others are bidding",
    accept: "Accept",
    reject: "Reject",
    cancel: "Cancel",
    waiting: (name: string) => `Waiting for ${name} to answer…`,
    offersYou: (name: string) => `${name} offers you a trade`,
    youGet: "You get",
    youGive: "You give",
    with: "With",
    myLot: "My shop",
    theirLot: "Their shop",
    none: "None",
    myCash: "My cash",
    theirCash: "Their cash",
    send: "Send offer",
    mine: "My shops",
    empty: "No shops yet. Go buy some!",
    upgrade: (n: string) => `Upgrade · ${n}`,
    sell: (n: string) => `Sell upgrade · +${n}`,
    mortgage: (n: string) => `Mortgage · +${n}`,
    lift: (n: string) => `Lift mortgage · ${n}`,
    needBlock: "Complete the block to upgrade.",
    out: "You went bankrupt",
    outText: "You can keep watching the game on the TV.",
    over: "The game is over!",
    place: (n: number) => `You finished #${n}`,
    watching: (name: string) => `${name} is playing`,
  },
});

type Lobby = { g: "gran-barrio"; phase: "lobby" };

function readShared(value: unknown): BarrioPublicView | Lobby | null {
  if (!value || typeof value !== "object") return null;
  const view = value as Partial<BarrioPublicView>;
  if (view.g !== "gran-barrio" || typeof view.phase !== "string") return null;
  if ((view.phase as string) === "lobby") return { g: "gran-barrio", phase: "lobby" };
  return Array.isArray(view.players) && Array.isArray(view.owner)
    ? (value as BarrioPublicView)
    : null;
}

function readMine(value: unknown): BarrioPrivateView | null {
  if (!value || typeof value !== "object") return null;
  const view = value as Partial<BarrioPrivateView>;
  return typeof view.index === "number" && Array.isArray(view.actions) && Array.isArray(view.lots)
    ? (value as BarrioPrivateView)
    : null;
}

/** Control de Gran Barrio en el celular: mi plata, mis locales y el botón de lo que toca. */
export default function Controller({ sala }: ControllerProps) {
  const locale = useLocale();
  const t = copy[locale];
  const view = readShared(sala.shared);
  const mine = readMine(sala.mine);
  const game = view && view.phase !== "lobby" ? view : null;
  const me = game && mine ? game.players[mine.index] : undefined;
  const myTurn = !!game && !!mine && game.phase !== "over" && game.current === mine.index;

  useEffect(() => {
    if (myTurn) buzz([30, 50, 30]);
  }, [myTurn]);

  if (!view || view.phase === "lobby") return <Message title={t.lobby} text={t.lobbyText} />;
  if (!game || !mine || !me) return <Message title={t.spectator} text={t.spectatorText} />;

  return <Seat sala={sala} view={game} mine={mine} />;
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div role="status" className="flex max-w-xs flex-col items-center gap-3 text-center">
      <p className="font-display text-title font-semibold">{title}</p>
      <p className="text-body text-text-secondary">{text}</p>
    </div>
  );
}

function Seat({
  sala,
  view,
  mine,
}: ControllerProps & { view: BarrioPublicView; mine: BarrioPrivateView }) {
  const locale = useLocale();
  const t = copy[locale];
  const s = shared[locale];
  const me = view.players[mine.index]!;
  const current = view.players[view.current]!;
  const myTurn = view.phase !== "over" && view.current === mine.index;
  const [composing, setComposing] = useState(false);
  const [sure, setSure] = useState(false);
  const left = useRemaining(view.deadline, view.at);
  const can = (action: BarrioAction["t"]) => mine.actions.includes(action);
  const act = (action: BarrioAction) => {
    buzz();
    sala.send(action);
  };
  const cash = (amount: number) => money(locale, amount);

  let panel: ReactNode;
  if (view.phase === "over") {
    const place = (view.ranking ?? []).indexOf(mine.index) + 1;
    panel = <Info title={t.over} text={place > 0 ? t.place(place) : undefined} />;
  } else if (me.out) {
    panel = <Info title={t.out} text={t.outText} />;
  } else if (view.trade) {
    const { trade } = view;
    const side = (lot: number | null, amount: number) =>
      [lot === null ? null : spaceName(locale, lot), amount > 0 ? cash(amount) : null]
        .filter(Boolean)
        .join(" + ") || s.nothing;
    if (trade.to === mine.index) {
      panel = (
        <>
          <Info title={t.offersYou(view.players[trade.from]!.name)} />
          <dl className="grid grid-cols-2 gap-2">
            <Fact label={t.youGet} value={side(trade.giveLot, trade.giveCash)} />
            <Fact label={t.youGive} value={side(trade.getLot, trade.getCash)} />
          </dl>
          <div className="grid grid-cols-2 gap-2">
            <Button size="lg" onClick={() => act({ t: "accept" })}>
              {t.accept}
            </Button>
            <Button size="lg" variant="secondary" onClick={() => act({ t: "reject" })}>
              {t.reject}
            </Button>
          </div>
        </>
      );
    } else if (trade.from === mine.index) {
      panel = (
        <>
          <Info title={t.waiting(view.players[trade.to]!.name)} />
          <Button size="lg" variant="secondary" block onClick={() => act({ t: "cancel" })}>
            {t.cancel}
          </Button>
        </>
      );
    } else {
      panel = (
        <Info title={s.tradeFrom(view.players[trade.from]!.name, view.players[trade.to]!.name)} />
      );
    }
  } else if (view.auction) {
    const { auction } = view;
    const leader = view.players[auction.bidder];
    const note =
      auction.bidder === mine.index
        ? t.youLead
        : view.current === mine.index
          ? t.yourLot
          : auction.passed.includes(mine.index)
            ? t.youPassed
            : null;
    panel = (
      <>
        <p className="text-center eyebrow">{s.auction}</p>
        <LotTitle space={auction.space} />
        <p
          className="text-center font-display text-headline font-semibold tabular-nums"
          data-testid="phone-bid"
        >
          {cash(auction.bid)}
        </p>
        <p className="text-center text-body text-text-secondary">
          {note ?? (leader ? s.leading(leader.name) : s.noBid)}
        </p>
        {can("bid") || can("pass") ? (
          <div className="grid grid-cols-3 gap-2">
            <Button
              size="lg"
              disabled={me.cash < auction.bid + 10 || !can("bid")}
              onClick={() => act({ t: "bid", n: 10 })}
            >
              +10
            </Button>
            <Button
              size="lg"
              disabled={me.cash < auction.bid + 50 || !can("bid")}
              onClick={() => act({ t: "bid", n: 50 })}
            >
              +50
            </Button>
            <Button
              size="lg"
              variant="secondary"
              disabled={!can("pass")}
              onClick={() => act({ t: "pass" })}
            >
              {t.pass}
            </Button>
          </div>
        ) : null}
      </>
    );
  } else if (!myTurn) {
    panel = (
      <div className="flex items-center gap-3">
        <TokenBadge token={current.token} color={current.color} className="size-12" />
        <Info title={t.watching(current.name)} text={prompt(view, s)} left />
      </div>
    );
  } else if (composing && mine.canOffer) {
    panel = (
      <Composer
        view={view}
        mine={mine}
        onCancel={() => setComposing(false)}
        onSend={(action) => {
          act(action);
          setComposing(false);
        }}
      />
    );
  } else if (view.phase === "roll") {
    panel = me.asleep ? (
      <>
        <Info title={t.asleep} />
        <Button size="lg" block disabled={!can("wake")} onClick={() => act({ t: "wake" })}>
          {t.wake(cash(WAKE_FEE))}
        </Button>
        <Button size="lg" variant="secondary" block onClick={() => act({ t: "sleep" })}>
          {t.sleep}
        </Button>
      </>
    ) : (
      <>
        {view.dice && view.again ? (
          <div className="flex justify-center gap-2">
            {view.dice.map((value, index) => (
              <Die key={index} value={value} className="size-12" />
            ))}
          </div>
        ) : null}
        <Button
          size="lg"
          block
          className="min-h-24 text-title"
          disabled={!can("roll")}
          onClick={() => act({ t: "roll" })}
        >
          {view.again ? t.rollAgain : t.roll}
        </Button>
      </>
    );
  } else if (view.phase === "buy") {
    const info = SPACES[me.pos]!;
    panel = (
      <>
        <LotTitle space={me.pos} />
        <p className="text-center text-body text-text-secondary">
          {info.kind === "lot" ? `${s.rent} ${cash(baseRent(me.pos))}` : s.others}
        </p>
        <Button size="lg" block className="min-h-20 text-title" onClick={() => act({ t: "buy" })}>
          {t.buy(cash(info.price))}
        </Button>
        <Button size="lg" variant="secondary" block onClick={() => act({ t: "auction" })}>
          {t.toAuction}
        </Button>
      </>
    );
  } else if (view.phase === "pay" && view.pay) {
    const due = view.pay.amount * Math.max(1, view.pay.to.length);
    const to = view.pay.to.length === 1 ? view.players[view.pay.to[0]!] : null;
    panel = (
      <>
        <Info title={to ? s.payTo(to.name) : view.pay.to.length > 1 ? s.payEach : s.payBank} />
        <Button
          size="lg"
          block
          className="min-h-20 text-title"
          disabled={!can("pay")}
          onClick={() => act({ t: "pay" })}
        >
          {t.pay(cash(due))}
        </Button>
        {can("bankrupt") ? (
          <>
            <p role="status" className="text-center text-body text-warning">
              {t.short(cash(due - me.cash))}
            </p>
            <Button
              variant="danger"
              block
              onClick={() => (sure ? act({ t: "bankrupt" }) : setSure(true))}
            >
              {sure ? t.bankruptSure : t.bankrupt}
            </Button>
          </>
        ) : null}
      </>
    );
  } else if (view.phase === "card" && view.card !== null) {
    const text = cardText(locale, view.card);
    panel = (
      <>
        <p className="text-center eyebrow">{s.surprise}</p>
        <p className="text-center font-display text-lead font-semibold">{text.story}</p>
        {text.effect ? (
          <p className="text-center text-body font-semibold text-aura-1">{text.effect}</p>
        ) : null}
        <Button size="lg" block className="min-h-20 text-title" onClick={() => act({ t: "ack" })}>
          {t.ok}
        </Button>
      </>
    );
  } else {
    panel = (
      <Button size="lg" block className="min-h-20 text-title" onClick={() => act({ t: "end" })}>
        {t.end}
      </Button>
    );
  }

  const showOffer =
    myTurn && mine.canOffer && !composing && !view.trade && !view.auction && !me.out;

  return (
    <div className="flex w-full max-w-md flex-1 flex-col gap-3 self-stretch">
      <header className="glass flex items-center gap-3 rounded-xl px-4 py-3">
        <TokenBadge token={me.token} color={me.color} className="size-12" />
        <div className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="eyebrow">{s.cash}</span>
          <span
            data-testid="phone-cash"
            className="font-display text-headline font-semibold tabular-nums"
          >
            {cash(me.cash)}
          </span>
        </div>
        <div className="flex flex-col items-end text-caption leading-tight text-text-secondary">
          <span>{s.round(view.round, view.maxRounds)}</span>
          <span>
            {s.worth} {cash(me.worth)}
          </span>
        </div>
      </header>

      <section
        data-testid="phone-actions"
        data-turn={myTurn || undefined}
        className={cn(
          "glass-strong flex flex-col gap-3 rounded-xl p-4",
          myTurn && "inset-ring-2 inset-ring-aura-1/70",
        )}
      >
        {myTurn && view.phase !== "over" ? (
          <p className="text-center eyebrow text-aura-1">{s.yourTurn}</p>
        ) : null}
        {panel}
        {showOffer ? (
          <Button variant="ghost" block onClick={() => setComposing(true)}>
            {t.offer}
          </Button>
        ) : null}
        {view.phase !== "over" && view.deadline !== null ? (
          <TimeBar left={left} total={Math.max(left, 30_000)} />
        ) : null}
      </section>

      {me.out ? null : <Holdings mine={mine} onAct={act} />}
    </div>
  );
}

function prompt(view: BarrioPublicView, s: (typeof shared)["es"]): string {
  const current = view.players[view.current]!;
  if (view.phase === "roll") return current.asleep ? s.prompts.asleep : s.prompts.roll;
  if (view.phase === "manage") return s.prompts.manage;
  return s.prompts[view.phase as "buy" | "pay" | "card"] ?? "";
}

function Info({ title, text, left }: { title: string; text?: string; left?: boolean }) {
  return (
    <div role="status" className={cn("flex flex-col gap-1", left ? "text-left" : "text-center")}>
      <p className="font-display text-lead font-semibold">{title}</p>
      {text ? <p className="text-body text-text-secondary">{text}</p> : null}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass-flat rounded-md p-3">
      <dt className="eyebrow">{label}</dt>
      <dd className="text-body font-semibold">{value}</dd>
    </div>
  );
}

function LotTitle({ space }: { space: number }) {
  const locale = useLocale();
  const info = SPACES[space]!;
  return (
    <p className="flex items-center justify-center gap-2 text-center font-display text-title leading-tight font-semibold">
      {info.kind === "lot" ? (
        <span
          aria-hidden
          className="size-3.5 shrink-0 rounded-full"
          style={{ backgroundColor: CUADRA_COLORS[info.cuadra] }}
        />
      ) : null}
      {spaceName(locale, space)}
    </p>
  );
}

const fieldClass =
  "glass-subtle min-h-12 w-full rounded-full px-4 text-body font-semibold text-text-primary";

/** Armar un trueque: un local y/o plata míos por un local y/o plata de otro. */
function Composer({
  view,
  mine,
  onCancel,
  onSend,
}: {
  view: BarrioPublicView;
  mine: BarrioPrivateView;
  onCancel(): void;
  onSend(action: BarrioAction): void;
}) {
  const locale = useLocale();
  const t = copy[locale];
  const s = shared[locale];
  const me = view.players[mine.index]!;
  const partners = view.players.filter((player, index) => index !== mine.index && !player.out);
  const [to, setTo] = useState(partners[0]?.id ?? "");
  const [giveLot, setGiveLot] = useState<number | null>(null);
  const [getLot, setGetLot] = useState<number | null>(null);
  const [giveCash, setGiveCash] = useState(0);
  const [getCash, setGetCash] = useState(0);
  const partnerIndex = view.players.findIndex((player) => player.id === to);
  const partner = view.players[partnerIndex];
  const theirs = partner ? tradableLots(view, partnerIndex) : [];
  const myLots = mine.lots.filter((lot) => lot.tradable);
  const valid =
    !!partner &&
    (giveLot !== null || giveCash > 0) &&
    (getLot !== null || getCash > 0) &&
    !(giveCash > 0 && getCash > 0);
  const parse = (value: string) => (value === "" ? null : Number(value));

  return (
    <div className="flex flex-col gap-3" data-testid="phone-composer">
      <p className="text-center eyebrow">{s.trade}</p>
      <label className="flex flex-col gap-1">
        <span className="text-caption text-text-secondary">{t.with}</span>
        <select
          value={to}
          onChange={(event) => {
            setTo(event.target.value);
            setGetLot(null);
          }}
          className={fieldClass}
        >
          {partners.map((player) => (
            <option key={player.id} value={player.id}>
              {player.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-caption text-text-secondary">{t.myLot}</span>
        <select
          data-testid="trade-give"
          value={giveLot ?? ""}
          onChange={(event) => setGiveLot(parse(event.target.value))}
          className={fieldClass}
        >
          <option value="">{t.none}</option>
          {myLots.map((lot) => (
            <option key={lot.s} value={lot.s}>
              {spaceName(locale, lot.s)}
            </option>
          ))}
        </select>
      </label>
      <Stepper
        label={t.myCash}
        value={giveCash}
        max={me.cash}
        onChange={(value) => {
          setGiveCash(value);
          if (value > 0) setGetCash(0);
        }}
      />
      <label className="flex flex-col gap-1">
        <span className="text-caption text-text-secondary">{t.theirLot}</span>
        <select
          data-testid="trade-get"
          value={getLot ?? ""}
          onChange={(event) => setGetLot(parse(event.target.value))}
          className={fieldClass}
        >
          <option value="">{t.none}</option>
          {theirs.map((space) => (
            <option key={space} value={space}>
              {spaceName(locale, space)}
            </option>
          ))}
        </select>
      </label>
      <Stepper
        label={t.theirCash}
        value={getCash}
        max={partner?.cash ?? 0}
        onChange={(value) => {
          setGetCash(value);
          if (value > 0) setGiveCash(0);
        }}
      />
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="lg"
          disabled={!valid}
          onClick={() => onSend({ t: "offer", to, giveLot, giveCash, getLot, getCash })}
        >
          {t.send}
        </Button>
        <Button size="lg" variant="secondary" onClick={onCancel}>
          {t.cancel}
        </Button>
      </div>
    </div>
  );
}

function Stepper({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange(value: number): void;
}) {
  const locale = useLocale();
  const clamp = (next: number) => Math.min(Math.max(0, next), Math.max(0, max));
  return (
    <div className="flex items-center gap-2">
      <span className="flex-1 text-caption text-text-secondary">{label}</span>
      <Button
        size="sm"
        variant="secondary"
        aria-label={`${label} −50`}
        disabled={value <= 0}
        onClick={() => onChange(clamp(value - 50))}
      >
        −50
      </Button>
      <span className="w-20 text-center font-display text-lead font-semibold tabular-nums">
        {money(locale, value)}
      </span>
      <Button
        size="sm"
        variant="secondary"
        aria-label={`${label} +50`}
        disabled={value >= max}
        onClick={() => onChange(clamp(value + 50))}
      >
        +50
      </Button>
    </div>
  );
}

/** Mis locales, por cuadra. Tocar uno muestra lo que se puede hacer con él ahora. */
function Holdings({ mine, onAct }: { mine: BarrioPrivateView; onAct(action: BarrioAction): void }) {
  const locale = useLocale();
  const t = copy[locale];
  const s = shared[locale];
  const [open, setOpen] = useState<number | null>(null);
  const groups: { label: string; color: string | null; lots: PrivateLot[] }[] = [
    ...CUADRAS.map((spaces, cuadra) => ({
      label: s.cuadras[cuadra]!,
      color: CUADRA_COLORS[cuadra]!,
      lots: mine.lots.filter((lot) => spaces.includes(lot.s)),
    })),
    {
      label: s.others,
      color: null,
      lots: mine.lots.filter((lot) => SPACES[lot.s]!.kind !== "lot"),
    },
  ].filter((group) => group.lots.length > 0);

  return (
    <section aria-label={t.mine} className="flex flex-col gap-2 pb-2">
      <h2 className="px-1 eyebrow">
        {t.mine} · {mine.lots.length}
      </h2>
      {groups.length === 0 ? <p className="px-1 text-body text-text-secondary">{t.empty}</p> : null}
      {groups.map((group) => (
        <div key={group.label} className="glass-flat flex flex-col gap-1 rounded-lg p-2">
          <p className="flex items-center gap-2 px-2 pt-1 text-caption font-semibold text-text-secondary">
            <span
              aria-hidden
              className="size-2.5 rounded-full bg-white/60"
              style={group.color ? { backgroundColor: group.color } : undefined}
            />
            {group.label}
          </p>
          {group.lots.map((lot) => {
            const info = SPACES[lot.s]!;
            const expanded = open === lot.s;
            return (
              <div key={lot.s} data-lot={lot.s}>
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : lot.s)}
                  className="flex min-h-12 w-full items-center gap-2 rounded-md px-2 text-left transition-colors hover:bg-white/6"
                >
                  <span className="min-w-0 flex-1 truncate text-body font-semibold">
                    {spaceName(locale, lot.s)}
                  </span>
                  {lot.mortgaged ? (
                    <span className="rounded-full bg-warning/20 px-2 py-0.5 text-caption text-warning">
                      {s.mortgaged}
                    </span>
                  ) : info.kind === "lot" ? (
                    <span className="flex gap-1" role="img" aria-label={s.levels[lot.level] ?? ""}>
                      {[0, 1, 2].map((pip) => (
                        <span
                          key={pip}
                          className={cn(
                            "size-2.5 rounded-full",
                            pip < lot.level ? "bg-text-primary" : "bg-white/15",
                          )}
                        />
                      ))}
                    </span>
                  ) : null}
                </button>
                {expanded ? (
                  <div className="flex flex-col gap-2 px-2 pt-1 pb-2">
                    {lot.can.length === 0 ? (
                      <p className="text-caption text-text-secondary">
                        {info.kind === "lot" ? t.needBlock : s.levels[0]}
                      </p>
                    ) : null}
                    {lot.can.map((action) => (
                      <Button
                        key={action}
                        size="sm"
                        variant={action === "upgrade" ? "primary" : "secondary"}
                        block
                        onClick={() => onAct({ t: action, s: lot.s })}
                      >
                        {action === "upgrade"
                          ? t.upgrade(money(locale, upgradeCost(info.cuadra)))
                          : action === "sell"
                            ? t.sell(money(locale, Math.floor(upgradeCost(info.cuadra) / 2)))
                            : action === "mortgage"
                              ? t.mortgage(money(locale, mortgageValue(lot.s)))
                              : t.lift(money(locale, liftCost(lot.s)))}
                      </Button>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}
