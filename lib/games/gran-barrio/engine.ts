import { z } from "zod";

import { randomInt, shuffle, type Random } from "@/lib/games/random";

import {
  baseRent,
  CARDS,
  CUADRAS,
  isProperty,
  LEVEL_FACTORS,
  liftCost,
  LINE_FEES,
  LINES,
  MAX_LEVEL,
  mortgageValue,
  SALARY,
  SERVICE_FACTORS,
  SERVICES,
  SIESTA_SPACE,
  SPACE_COUNT,
  SPACES,
  START_CASH,
  upgradeCost,
  WAKE_FEE,
} from "./board";

/**
 * Gran Barrio: motor de reglas puro. La pantalla grande es la autoridad: guarda un `BarrioState`,
 * aplica cada intento que llega de un celular con `apply` (si no es legal devuelve el MISMO
 * estado) y publica `publicView` / `privateView`. Sin `Math.random` ni `Date.now` acá adentro:
 * el azar y el reloj entran por `Ctx`.
 *
 * La plata se conserva: `sum(cash) + bank` no cambia nunca (el banco puede quedar en negativo).
 */
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const TOKEN_COUNT = 6;
export const AUCTION_MS = 10_000;
export const TRADE_MS = 30_000;
export const PHASE_MS = { roll: 40_000, buy: 30_000, pay: 40_000, card: 15_000, manage: 40_000 };

export const LENGTHS = { corta: 12, media: 20, larga: 0 } as const;
export type GameLength = keyof typeof LENGTHS;
export const isGameLength = (value: unknown): value is GameLength =>
  typeof value === "string" && value in LENGTHS;

export type Phase = "roll" | "buy" | "auction" | "pay" | "card" | "manage" | "over";

export interface BarrioPlayer {
  id: string;
  name: string;
  color: string;
  /** Ficha (0–5). */
  token: number;
  cash: number;
  pos: number;
  asleep: boolean;
  out: boolean;
  /** Dobles seguidos en este turno. */
  doubles: number;
  /** El último movimiento fue un salto (no se camina casillero por casillero). */
  jump: boolean;
  /** Orden en que quebró (0 = sigue en juego). */
  outAt: number;
}

export interface LogEntry {
  /** Qué pasó (clave del texto en `copy.ts`). */
  k: string;
  p?: number;
  q?: number;
  n?: number;
  s?: number;
}

export interface PayDue {
  /** Monto por destinatario. */
  amount: number;
  /** Índices de quienes cobran; vacío = el banco. */
  to: number[];
  why: "rent" | "card";
}

export interface Auction {
  space: number;
  bid: number;
  /** Índice de quien va ganando (-1 = nadie ofertó). */
  bidder: number;
  passed: number[];
  deadline: number;
}

export interface Trade {
  from: number;
  to: number;
  giveLot: number | null;
  giveCash: number;
  getLot: number | null;
  getCash: number;
  deadline: number;
}

export interface BarrioState {
  v: 1;
  players: BarrioPlayer[];
  /** Dueño de cada casillero (índice de jugador, -1 = del banco). */
  owner: number[];
  level: number[];
  mortgaged: boolean[];
  current: number;
  phase: Phase;
  dice: [number, number] | null;
  /** Sacó dobles: vuelve a tirar cuando termina de resolver el casillero. */
  again: boolean;
  pay: PayDue | null;
  /** Carta de Sorpresa a la vista (índice en `CARDS`). */
  card: number | null;
  auction: Auction | null;
  trade: Trade | null;
  deck: number[];
  /** Turnos que quedan de feriado (nadie cobra alquiler). */
  holiday: number;
  round: number;
  /** 0 = sin límite: se juega hasta que quede uno. */
  maxRounds: number;
  deadline: number;
  bank: number;
  log: LogEntry[];
  seq: number;
}

export interface Ctx {
  random: Random;
  now: number;
}

const Space = z
  .number()
  .int()
  .min(0)
  .max(SPACE_COUNT - 1);
const Cash = z.number().int().min(0).max(1_000_000);

/** Todo lo que puede mandar un celular (entrada no confiable). */
export const BarrioAction = z.discriminatedUnion("t", [
  z.object({ t: z.literal("roll") }),
  z.object({ t: z.literal("wake") }),
  z.object({ t: z.literal("sleep") }),
  z.object({ t: z.literal("buy") }),
  z.object({ t: z.literal("auction") }),
  z.object({ t: z.literal("bid"), n: z.union([z.literal(10), z.literal(50)]) }),
  z.object({ t: z.literal("pass") }),
  z.object({ t: z.literal("pay") }),
  z.object({ t: z.literal("bankrupt") }),
  z.object({ t: z.literal("ack") }),
  z.object({ t: z.literal("end") }),
  z.object({ t: z.literal("upgrade"), s: Space }),
  z.object({ t: z.literal("sell"), s: Space }),
  z.object({ t: z.literal("mortgage"), s: Space }),
  z.object({ t: z.literal("lift"), s: Space }),
  z.object({
    t: z.literal("offer"),
    to: z.string().min(1).max(32),
    giveLot: Space.nullable(),
    giveCash: Cash,
    getLot: Space.nullable(),
    getCash: Cash,
  }),
  z.object({ t: z.literal("accept") }),
  z.object({ t: z.literal("reject") }),
  z.object({ t: z.literal("cancel") }),
]);
export type BarrioAction = z.infer<typeof BarrioAction>;

const BANK = -1;

export function createGame(
  seats: readonly { id: string; name: string; color: string }[],
  length: GameLength,
  ctx: Ctx,
): BarrioState {
  const players = seats.slice(0, MAX_PLAYERS).map((seat, index): BarrioPlayer => ({
    id: seat.id,
    name: seat.name,
    color: seat.color,
    token: index % TOKEN_COUNT,
    cash: START_CASH,
    pos: 0,
    asleep: false,
    out: false,
    doubles: 0,
    jump: false,
    outAt: 0,
  }));
  return {
    v: 1,
    players,
    owner: Array.from({ length: SPACE_COUNT }, () => BANK),
    level: Array.from({ length: SPACE_COUNT }, () => 0),
    mortgaged: Array.from({ length: SPACE_COUNT }, () => false),
    current: 0,
    phase: "roll",
    dice: null,
    again: false,
    pay: null,
    card: null,
    auction: null,
    trade: null,
    deck: shuffle(
      CARDS.map((_, index) => index),
      ctx.random,
    ),
    holiday: 0,
    round: 1,
    maxRounds: LENGTHS[length],
    deadline: ctx.now + PHASE_MS.roll,
    bank: -START_CASH * players.length,
    log: [],
    seq: 0,
  };
}

/** Forma mínima para aceptar un estado guardado en `sessionStorage`. */
export function isBarrioState(value: unknown): value is BarrioState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<BarrioState>;
  return (
    state.v === 1 &&
    Array.isArray(state.players) &&
    Array.isArray(state.owner) &&
    state.owner.length === SPACE_COUNT &&
    typeof state.phase === "string" &&
    typeof state.current === "number"
  );
}

// ───────────────────────────── consultas ─────────────────────────────

const alive = (state: BarrioState): number[] =>
  state.players.flatMap((player, index) => (player.out ? [] : [index]));

export const lotsOf = (state: BarrioState, index: number): number[] =>
  state.owner.flatMap((owner, space) => (owner === index ? [space] : []));

/** ¿El dueño del casillero tiene toda la cuadra? */
export function ownsCuadra(state: BarrioState, space: number): boolean {
  const cuadra = CUADRAS[SPACES[space]?.cuadra ?? -1];
  const owner = state.owner[space] ?? BANK;
  return !!cuadra && owner !== BANK && cuadra.every((s) => state.owner[s] === owner);
}

const cuadraLevels = (state: BarrioState, space: number): number =>
  (CUADRAS[SPACES[space]?.cuadra ?? -1] ?? []).reduce((sum, s) => sum + (state.level[s] ?? 0), 0);

/** Lo que paga quien cae en un casillero con dueño (`dice` = suma de los dados). */
export function rentOf(state: BarrioState, space: number, dice: number): number {
  const info = SPACES[space];
  const owner = state.owner[space] ?? BANK;
  if (!info || owner === BANK || state.mortgaged[space] || state.holiday > 0) return 0;
  if (info.kind === "lot") {
    const level = state.level[space] ?? 0;
    if (level > 0) return baseRent(space) * (LEVEL_FACTORS[level] ?? 1);
    const whole =
      ownsCuadra(state, space) && (CUADRAS[info.cuadra] ?? []).every((s) => !state.mortgaged[s]);
    return baseRent(space) * (whole ? 2 : 1);
  }
  const group = info.kind === "line" ? LINES : SERVICES;
  const count = group.filter((s) => state.owner[s] === owner && !state.mortgaged[s]).length;
  if (info.kind === "line") return LINE_FEES[count] ?? 0;
  return dice * (SERVICE_FACTORS[count] ?? 0);
}

/** Patrimonio: efectivo + locales (los hipotecados valen la mitad) + mejoras. */
export function worthOf(state: BarrioState, index: number): number {
  const player = state.players[index];
  if (!player) return 0;
  return lotsOf(state, index).reduce((sum, space) => {
    const info = SPACES[space]!;
    const value = state.mortgaged[space] ? info.price - mortgageValue(space) : info.price;
    return sum + value + (state.level[space] ?? 0) * upgradeCost(info.cuadra);
  }, player.cash);
}

const payTotal = (pay: PayDue): number => pay.amount * Math.max(1, pay.to.length);

/** ¿Se puede pasar de manos este casillero? (sin mejoras en su cuadra). */
const tradable = (state: BarrioState, space: number): boolean =>
  isProperty(space) && cuadraLevels(state, space) === 0;

/** Próximo vencimiento (ms) o `null` si no corre ningún reloj. */
export function nextDeadline(state: BarrioState): number | null {
  if (state.phase === "over") return null;
  if (state.trade) return state.trade.deadline;
  if (state.auction) return state.auction.deadline;
  return state.deadline;
}

/** Quiénes tienen que hacer algo ahora (índices). */
export function actors(state: BarrioState): number[] {
  if (state.phase === "over") return [];
  if (state.trade) return [state.trade.to];
  if (state.auction) return bidders(state, state.auction);
  return [state.current];
}

/** Quiénes todavía pueden superar la oferta. */
function bidders(state: BarrioState, auction: Auction): number[] {
  return alive(state).filter(
    (index) =>
      index !== state.current &&
      index !== auction.bidder &&
      !auction.passed.includes(index) &&
      state.players[index]!.cash >= auction.bid + 10,
  );
}

/** ¿Es legal esta acción para este jugador, ahora? */
export function can(state: BarrioState, index: number, action: BarrioAction): boolean {
  const player = state.players[index];
  if (!player || player.out || state.phase === "over") return false;
  const { trade, auction } = state;
  if (action.t === "accept" || action.t === "reject") return trade?.to === index;
  if (action.t === "cancel") return trade?.from === index;
  if (trade) return false;
  if (action.t === "bid") {
    return (
      !!auction && bidders(state, auction).includes(index) && player.cash >= auction.bid + action.n
    );
  }
  if (action.t === "pass") {
    return (
      !!auction &&
      index !== state.current &&
      index !== auction.bidder &&
      !auction.passed.includes(index)
    );
  }
  if (index !== state.current) return false;
  const managing = state.phase === "roll" || state.phase === "manage";
  switch (action.t) {
    case "roll":
      return state.phase === "roll" && !player.asleep;
    case "wake":
      return state.phase === "roll" && player.asleep && player.cash >= WAKE_FEE;
    case "sleep":
      return state.phase === "roll" && player.asleep;
    case "buy":
      return state.phase === "buy" && player.cash >= SPACES[player.pos]!.price;
    case "auction":
      return state.phase === "buy";
    case "pay":
      return state.phase === "pay" && !!state.pay && player.cash >= payTotal(state.pay);
    case "bankrupt":
      return state.phase === "pay" && !!state.pay && player.cash < payTotal(state.pay);
    case "ack":
      return state.phase === "card";
    case "end":
      return state.phase === "manage";
    case "upgrade": {
      const info = SPACES[action.s]!;
      return (
        managing &&
        info.kind === "lot" &&
        state.owner[action.s] === index &&
        ownsCuadra(state, action.s) &&
        CUADRAS[info.cuadra]!.every((s) => !state.mortgaged[s]) &&
        state.level[action.s]! < MAX_LEVEL &&
        player.cash >= upgradeCost(info.cuadra)
      );
    }
    case "sell":
      return (
        (managing || state.phase === "pay") &&
        state.owner[action.s] === index &&
        state.level[action.s]! > 0
      );
    case "mortgage":
      return (
        (managing || state.phase === "pay") &&
        state.owner[action.s] === index &&
        !state.mortgaged[action.s] &&
        cuadraLevels(state, action.s) === 0
      );
    case "lift":
      return (
        managing &&
        state.owner[action.s] === index &&
        !!state.mortgaged[action.s] &&
        player.cash >= liftCost(action.s)
      );
    case "offer": {
      const to = state.players.findIndex((other) => other.id === action.to);
      const partner = state.players[to];
      if (!managing || player.asleep || !partner || partner.out || to === index) return false;
      if (
        action.giveLot === null &&
        action.getLot === null &&
        action.giveCash + action.getCash === 0
      )
        return false;
      if (action.giveCash > 0 && action.getCash > 0) return false;
      if (action.giveLot === null && action.giveCash === 0) return false;
      if (action.getLot === null && action.getCash === 0) return false;
      if (action.giveLot !== null) {
        if (state.owner[action.giveLot] !== index || !tradable(state, action.giveLot)) return false;
      }
      if (action.getLot !== null) {
        if (state.owner[action.getLot] !== to || !tradable(state, action.getLot)) return false;
      }
      return player.cash >= action.giveCash && partner.cash >= action.getCash;
    }
  }
}

// ───────────────────────────── mutaciones (sobre una copia) ─────────────────────────────

function note(d: BarrioState, entry: LogEntry) {
  d.log.push(entry);
  if (d.log.length > 7) d.log.shift();
  d.seq += 1;
}

/** Mueve plata entre jugadores y/o el banco (`BANK`). Nunca crea ni destruye. */
function transfer(d: BarrioState, from: number, to: number, amount: number) {
  if (amount <= 0) return;
  if (from === BANK) d.bank -= amount;
  else d.players[from]!.cash -= amount;
  if (to === BANK) d.bank += amount;
  else d.players[to]!.cash += amount;
}

function setPhase(d: BarrioState, phase: Exclude<Phase, "over" | "auction">, ctx: Ctx) {
  d.phase = phase;
  d.deadline = ctx.now + PHASE_MS[phase];
}

function finish(d: BarrioState) {
  d.phase = "over";
  d.pay = null;
  d.card = null;
  d.auction = null;
  d.trade = null;
  d.again = false;
  note(d, { k: "over" });
}

function endTurn(d: BarrioState, ctx: Ctx) {
  d.pay = null;
  d.card = null;
  d.auction = null;
  d.trade = null;
  d.again = false;
  d.players[d.current]!.doubles = 0;
  if (d.holiday > 0) d.holiday -= 1;
  const playing = alive(d);
  if (playing.length <= 1) return finish(d);
  const next = playing.find((index) => index > d.current) ?? playing[0]!;
  if (next <= d.current) {
    if (d.maxRounds > 0 && d.round >= d.maxRounds) return finish(d);
    d.round += 1;
  }
  d.current = next;
  setPhase(d, "roll", ctx);
}

/** El casillero ya está resuelto: vuelve a tirar (dobles) o pasa a administrar. */
function settle(d: BarrioState, ctx: Ctx) {
  d.pay = null;
  d.card = null;
  d.auction = null;
  const player = d.players[d.current]!;
  setPhase(d, d.again && !player.asleep ? "roll" : "manage", ctx);
}

function toSiesta(d: BarrioState, ctx: Ctx) {
  const player = d.players[d.current]!;
  player.pos = SIESTA_SPACE;
  player.jump = true;
  player.asleep = true;
  note(d, { k: "siesta", p: d.current });
  endTurn(d, ctx);
}

function walk(d: BarrioState, steps: number) {
  const player = d.players[d.current]!;
  const target = player.pos + steps;
  player.pos = target % SPACE_COUNT;
  player.jump = false;
  if (target >= SPACE_COUNT) {
    transfer(d, BANK, d.current, SALARY);
    note(d, { k: "salary", p: d.current, n: SALARY });
  }
}

function startAuction(d: BarrioState, ctx: Ctx) {
  const space = d.players[d.current]!.pos;
  const auction: Auction = {
    space,
    bid: 0,
    bidder: BANK,
    passed: [],
    deadline: ctx.now + AUCTION_MS,
  };
  if (bidders(d, auction).length === 0) {
    note(d, { k: "nosale", s: space });
    return settle(d, ctx);
  }
  d.auction = auction;
  d.phase = "auction";
  note(d, { k: "auction", p: d.current, s: space });
}

function closeAuction(d: BarrioState, ctx: Ctx) {
  const auction = d.auction;
  if (!auction) return;
  if (auction.bidder !== BANK) {
    transfer(d, auction.bidder, BANK, auction.bid);
    d.owner[auction.space] = auction.bidder;
    note(d, { k: "won", p: auction.bidder, s: auction.space, n: auction.bid });
  } else {
    note(d, { k: "nosale", s: auction.space });
  }
  settle(d, ctx);
}

function land(d: BarrioState, ctx: Ctx) {
  const index = d.current;
  const player = d.players[index]!;
  const space = player.pos;
  const info = SPACES[space]!;
  if (info.kind === "plaza") return settle(d, ctx);
  if (info.kind === "siesta") return toSiesta(d, ctx);
  if (info.kind === "surprise") {
    if (d.deck.length === 0) {
      d.deck = shuffle(
        CARDS.map((_, i) => i),
        ctx.random,
      );
    }
    d.card = d.deck.pop()!;
    note(d, { k: "card", p: index, n: d.card });
    return setPhase(d, "card", ctx);
  }
  const owner = d.owner[space]!;
  if (owner === BANK) {
    if (player.cash >= info.price) return setPhase(d, "buy", ctx);
    return startAuction(d, ctx);
  }
  if (owner === index) return settle(d, ctx);
  const rent = rentOf(d, space, d.dice ? d.dice[0] + d.dice[1] : 7);
  if (rent === 0) {
    note(d, { k: d.holiday > 0 ? "holidayFree" : "mortgagedFree", p: index, s: space });
    return settle(d, ctx);
  }
  d.pay = { amount: rent, to: [owner], why: "rent" };
  setPhase(d, "pay", ctx);
}

function applyCard(d: BarrioState, ctx: Ctx) {
  const index = d.current;
  const player = d.players[index]!;
  const effect = CARDS[d.card ?? -1]?.effect;
  d.card = null;
  if (!effect) return settle(d, ctx);
  const others = alive(d).filter((other) => other !== index);
  const owe = (amount: number, to: number[]) => {
    if (amount <= 0) return settle(d, ctx);
    d.pay = { amount, to, why: "card" };
    setPhase(d, "pay", ctx);
  };
  switch (effect.kind) {
    case "gain":
      transfer(d, BANK, index, effect.n);
      return settle(d, ctx);
    case "gainPerLot":
      transfer(d, BANK, index, effect.n * lotsOf(d, index).length);
      return settle(d, ctx);
    case "pay":
      return owe(effect.n, []);
    case "perUpgrade":
      return owe(effect.n * lotsOf(d, index).reduce((sum, s) => sum + d.level[s]!, 0), []);
    case "payEach":
      return others.length > 0 ? owe(effect.n, others) : settle(d, ctx);
    case "collectEach":
      for (const other of others) {
        transfer(d, other, index, Math.min(d.players[other]!.cash, effect.n));
      }
      return settle(d, ctx);
    case "holiday":
      d.holiday = alive(d).length;
      return settle(d, ctx);
    case "siesta":
      return toSiesta(d, ctx);
    case "moveTo":
      if (effect.space !== player.pos) {
        walk(d, (effect.space - player.pos + SPACE_COUNT) % SPACE_COUNT);
      }
      return land(d, ctx);
    case "advance":
      walk(d, effect.n);
      return land(d, ctx);
    case "back":
      player.pos = (player.pos - effect.n + SPACE_COUNT) % SPACE_COUNT;
      player.jump = true;
      return land(d, ctx);
  }
}

function bankrupt(d: BarrioState, ctx: Ctx) {
  const index = d.current;
  const player = d.players[index]!;
  const creditor = d.pay && d.pay.to.length === 1 ? d.pay.to[0]! : BANK;
  for (const space of lotsOf(d, index)) {
    const level = d.level[space]!;
    if (level > 0) {
      transfer(d, BANK, index, level * Math.floor(upgradeCost(SPACES[space]!.cuadra) / 2));
      d.level[space] = 0;
    }
    d.owner[space] = creditor;
    if (creditor === BANK) d.mortgaged[space] = false;
  }
  transfer(d, index, creditor, player.cash);
  player.out = true;
  player.asleep = false;
  player.outAt = d.players.filter((other) => other.out).length;
  note(d, { k: "bankrupt", p: index });
  endTurn(d, ctx);
}

/** Aplica una acción de un jugador. Si no es legal, devuelve el mismo estado (misma referencia). */
export function apply(
  state: BarrioState,
  playerId: string,
  action: BarrioAction,
  ctx: Ctx,
): BarrioState {
  const index = state.players.findIndex((player) => player.id === playerId);
  if (index < 0 || !can(state, index, action)) return state;
  const d = structuredClone(state);
  const player = d.players[index]!;
  switch (action.t) {
    case "roll": {
      const a = 1 + randomInt(ctx.random, 6);
      const b = 1 + randomInt(ctx.random, 6);
      d.dice = [a, b];
      player.doubles = a === b ? player.doubles + 1 : 0;
      note(d, { k: "roll", p: index, n: a * 10 + b });
      if (player.doubles >= 3) {
        toSiesta(d, ctx);
        break;
      }
      d.again = a === b;
      walk(d, a + b);
      land(d, ctx);
      break;
    }
    case "wake":
      transfer(d, index, BANK, WAKE_FEE);
      player.asleep = false;
      note(d, { k: "wake", p: index, n: WAKE_FEE });
      d.deadline = ctx.now + PHASE_MS.roll;
      break;
    case "sleep":
      player.asleep = false;
      note(d, { k: "sleep", p: index });
      endTurn(d, ctx);
      break;
    case "buy": {
      const price = SPACES[player.pos]!.price;
      transfer(d, index, BANK, price);
      d.owner[player.pos] = index;
      note(d, { k: "buy", p: index, s: player.pos, n: price });
      settle(d, ctx);
      break;
    }
    case "auction":
      startAuction(d, ctx);
      break;
    case "bid": {
      const auction = d.auction!;
      auction.bid += action.n;
      auction.bidder = index;
      auction.deadline = ctx.now + AUCTION_MS;
      d.seq += 1;
      if (bidders(d, auction).length === 0) closeAuction(d, ctx);
      break;
    }
    case "pass": {
      const auction = d.auction!;
      auction.passed.push(index);
      if (bidders(d, auction).length === 0) closeAuction(d, ctx);
      break;
    }
    case "pay": {
      const pay = d.pay!;
      if (pay.to.length === 0) transfer(d, index, BANK, pay.amount);
      for (const to of pay.to) transfer(d, index, to, pay.amount);
      note(d, {
        k: pay.why === "rent" ? "rent" : "paid",
        p: index,
        q: pay.to.length === 1 ? pay.to[0] : undefined,
        n: payTotal(pay),
        s: player.pos,
      });
      settle(d, ctx);
      break;
    }
    case "bankrupt":
      bankrupt(d, ctx);
      break;
    case "ack":
      applyCard(d, ctx);
      break;
    case "end":
      endTurn(d, ctx);
      break;
    case "upgrade":
      transfer(d, index, BANK, upgradeCost(SPACES[action.s]!.cuadra));
      d.level[action.s]! += 1;
      note(d, { k: "upgrade", p: index, s: action.s, n: d.level[action.s] });
      break;
    case "sell":
      // El banco recompra a mitad de precio (redondeado para abajo).
      transfer(d, BANK, index, Math.floor(upgradeCost(SPACES[action.s]!.cuadra) / 2));
      d.level[action.s]! -= 1;
      note(d, { k: "sell", p: index, s: action.s });
      break;
    case "mortgage":
      transfer(d, BANK, index, mortgageValue(action.s));
      d.mortgaged[action.s] = true;
      note(d, { k: "mortgage", p: index, s: action.s });
      break;
    case "lift":
      transfer(d, index, BANK, liftCost(action.s));
      d.mortgaged[action.s] = false;
      note(d, { k: "lift", p: index, s: action.s });
      break;
    case "offer": {
      const to = d.players.findIndex((other) => other.id === action.to);
      d.trade = {
        from: index,
        to,
        giveLot: action.giveLot,
        giveCash: action.giveCash,
        getLot: action.getLot,
        getCash: action.getCash,
        deadline: ctx.now + TRADE_MS,
      };
      note(d, { k: "offer", p: index, q: to });
      break;
    }
    case "accept": {
      const trade = d.trade!;
      d.trade = null;
      transfer(d, trade.from, trade.to, trade.giveCash);
      transfer(d, trade.to, trade.from, trade.getCash);
      if (trade.giveLot !== null) d.owner[trade.giveLot] = trade.to;
      if (trade.getLot !== null) d.owner[trade.getLot] = trade.from;
      note(d, { k: "trade", p: trade.from, q: trade.to });
      d.deadline = Math.max(d.deadline, ctx.now + 20_000);
      break;
    }
    case "reject":
    case "cancel": {
      const trade = d.trade!;
      d.trade = null;
      note(d, { k: "noTrade", p: trade.from, q: trade.to });
      d.deadline = Math.max(d.deadline, ctx.now + 20_000);
      break;
    }
  }
  return d;
}

/**
 * Se venció un reloj: la acción automática que destraba la partida (un celular dormido no la
 * frena). Con `force` no espera al vencimiento (jugador desconectado).
 */
export function timeout(state: BarrioState, ctx: Ctx, force = false): BarrioState {
  const due = nextDeadline(state);
  if (due === null || (!force && ctx.now < due)) return state;
  const current = state.players[state.current]!;
  const act = (id: string, action: BarrioAction, from = state) => apply(from, id, action, ctx);
  if (state.trade) return act(state.players[state.trade.from]!.id, { t: "cancel" });
  if (state.auction) {
    const d = structuredClone(state);
    closeAuction(d, ctx);
    return d;
  }
  switch (state.phase) {
    case "roll":
      return act(current.id, current.asleep ? { t: "sleep" } : { t: "roll" });
    case "buy":
      return act(current.id, { t: "auction" });
    case "card":
      return act(current.id, { t: "ack" });
    case "manage":
      return act(current.id, { t: "end" });
    case "pay": {
      // Junta la plata sola: primero vende mejoras, después hipoteca; si no alcanza, quiebra.
      let next = state;
      const due = payTotal(state.pay!);
      for (let guard = 0; guard < 200 && next.players[next.current]!.cash < due; guard++) {
        const mine = lotsOf(next, next.current);
        const sell = mine.find((s) => next.level[s]! > 0);
        const mortgage = mine.find((s) => can(next, next.current, { t: "mortgage", s }));
        if (sell !== undefined) next = act(current.id, { t: "sell", s: sell }, next);
        else if (mortgage !== undefined)
          next = act(current.id, { t: "mortgage", s: mortgage }, next);
        else break;
      }
      const paid = act(current.id, { t: "pay" }, next);
      return paid !== next ? paid : act(current.id, { t: "bankrupt" }, next);
    }
    default:
      return state;
  }
}

// ───────────────────────────── vistas ─────────────────────────────

export interface PublicPlayer {
  id: string;
  name: string;
  color: string;
  token: number;
  cash: number;
  pos: number;
  asleep: boolean;
  out: boolean;
  jump: boolean;
  worth: number;
  lots: number;
}

export interface BarrioPublicView {
  g: "gran-barrio";
  phase: Phase;
  round: number;
  maxRounds: number;
  /** Índice de quien juega. */
  current: number;
  players: PublicPlayer[];
  owner: number[];
  level: number[];
  /** Casilleros hipotecados. */
  mortgaged: number[];
  dice: [number, number] | null;
  again: boolean;
  pay: PayDue | null;
  card: number | null;
  auction: Auction | null;
  trade: Trade | null;
  holiday: number;
  log: LogEntry[];
  seq: number;
  /** Vencimiento del reloj en curso y la hora de la pantalla al publicar (ms). */
  deadline: number | null;
  at: number;
  /** Al terminar: índices de jugadores del primero al último. */
  ranking: number[] | null;
}

/** Posiciones finales: los que siguen en juego por patrimonio; los quebrados, del último al primero. */
export function ranking(state: BarrioState): number[] {
  return state.players
    .map((_, index) => index)
    .sort((a, b) => {
      const pa = state.players[a]!;
      const pb = state.players[b]!;
      if (pa.out !== pb.out) return pa.out ? 1 : -1;
      if (pa.out) return pb.outAt - pa.outAt;
      return worthOf(state, b) - worthOf(state, a) || a - b;
    });
}

/** Lo que ven todos (la tele y cada celular). En este juego no hay nada oculto. */
export function publicView(state: BarrioState, now: number): BarrioPublicView {
  return {
    g: "gran-barrio",
    phase: state.phase,
    round: state.round,
    maxRounds: state.maxRounds,
    current: state.current,
    players: state.players.map((player, index) => ({
      id: player.id,
      name: player.name,
      color: player.color,
      token: player.token,
      cash: player.cash,
      pos: player.pos,
      asleep: player.asleep,
      out: player.out,
      jump: player.jump,
      worth: worthOf(state, index),
      lots: lotsOf(state, index).length,
    })),
    owner: state.owner,
    level: state.level,
    mortgaged: state.mortgaged.flatMap((flag, space) => (flag ? [space] : [])),
    dice: state.dice,
    again: state.again,
    pay: state.pay,
    card: state.card,
    auction: state.auction,
    trade: state.trade,
    holiday: state.holiday,
    log: state.log,
    seq: state.seq,
    deadline: nextDeadline(state),
    at: now,
    ranking: state.phase === "over" ? ranking(state) : null,
  };
}

export interface PrivateLot {
  s: number;
  level: number;
  mortgaged: boolean;
  /** Acciones legales ahora sobre este casillero. */
  can: ("upgrade" | "sell" | "mortgage" | "lift")[];
  tradable: boolean;
}

export interface BarrioPrivateView {
  /** Mi índice de jugador (-1 = espectador). */
  index: number;
  /** Acciones simples que puedo hacer ahora. */
  actions: BarrioAction["t"][];
  lots: PrivateLot[];
  /** Puedo proponer un trueque. */
  canOffer: boolean;
}

const SIMPLE: BarrioAction[] = [
  { t: "roll" },
  { t: "wake" },
  { t: "sleep" },
  { t: "buy" },
  { t: "auction" },
  { t: "bid", n: 10 },
  { t: "pass" },
  { t: "pay" },
  { t: "bankrupt" },
  { t: "ack" },
  { t: "end" },
  { t: "accept" },
  { t: "reject" },
  { t: "cancel" },
];
const LOT_ACTIONS = ["upgrade", "sell", "mortgage", "lift"] as const;

/** Lo que ve un jugador en su celular: sus casilleros y lo que puede hacer ahora. */
export function privateView(state: BarrioState, playerId: string): BarrioPrivateView {
  const index = state.players.findIndex((player) => player.id === playerId);
  if (index < 0) return { index, actions: [], lots: [], canOffer: false };
  const me = state.players[index]!;
  const managing = state.phase === "roll" || state.phase === "manage";
  return {
    index,
    actions: SIMPLE.filter((action) => can(state, index, action)).map((action) => action.t),
    lots: lotsOf(state, index).map((s) => ({
      s,
      level: state.level[s]!,
      mortgaged: !!state.mortgaged[s],
      can: LOT_ACTIONS.filter((t) => can(state, index, { t, s })),
      tradable: tradable(state, s),
    })),
    canOffer:
      !me.out &&
      !me.asleep &&
      managing &&
      state.current === index &&
      !state.trade &&
      !state.auction,
  };
}

/** Para armar un trueque: los casilleros de otro jugador que se pueden pedir. */
export function tradableLots(view: BarrioPublicView, index: number): number[] {
  return view.owner.flatMap((owner, space) => {
    if (owner !== index) return [];
    const cuadra = CUADRAS[SPACES[space]!.cuadra];
    const built = cuadra ? cuadra.some((s) => (view.level[s] ?? 0) > 0) : false;
    return built ? [] : [space];
  });
}
