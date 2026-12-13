// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  baseRent,
  CARDS,
  CUADRAS,
  liftCost,
  LINES,
  mortgageValue,
  SALARY,
  SERVICES,
  SIESTA_SPACE,
  SPACE_COUNT,
  SPACES,
  START_CASH,
  upgradeCost,
  WAKE_FEE,
} from "@/lib/games/gran-barrio/board";
import {
  actors,
  apply,
  AUCTION_MS,
  BarrioAction,
  can,
  createGame,
  isBarrioState,
  nextDeadline,
  privateView,
  publicView,
  ranking,
  rentOf,
  timeout,
  TRADE_MS,
  worthOf,
  type BarrioState,
  type Ctx,
} from "@/lib/games/gran-barrio/engine";
import { seededRandom, type Random } from "@/lib/games/random";

const SEATS = [
  { id: "ana", name: "Ana", color: "#00ddb3" },
  { id: "beto", name: "Beto", color: "#ff5c8a" },
  { id: "caro", name: "Caro", color: "#ffc23d" },
];

/** Azar con guion: los primeros valores salen como esos dados; después, con semilla. */
function dice(...values: number[]): Random {
  const rest = seededRandom(7);
  const queue = [...values];
  return () => {
    const next = queue.shift();
    return next === undefined ? rest() : (next - 1) / 6 + 0.01;
  };
}

const ctx = (random: Random = seededRandom(1), now = 1000): Ctx => ({ random, now });

function game(players = 3, length: "corta" | "media" | "larga" = "larga"): BarrioState {
  return createGame(SEATS.slice(0, players), length, ctx());
}

/** Copia con cambios a mano, para armar escenarios. */
function tweak(state: BarrioState, change: (draft: BarrioState) => void): BarrioState {
  const draft = structuredClone(state);
  change(draft);
  return draft;
}

const total = (state: BarrioState) =>
  state.players.reduce((sum, player) => sum + player.cash, 0) + state.bank;

const kiosco = 1;
const verduleria = 2;
const ferreteria = 4;

describe("Gran Barrio · tablero", () => {
  it("tiene 28 casilleros: 18 locales en 6 cuadras de 3, 3 colectivos, 2 servicios, 3 sorpresas", () => {
    expect(SPACES).toHaveLength(SPACE_COUNT);
    expect(SPACE_COUNT).toBe(28);
    const count = (kind: string) => SPACES.filter((space) => space.kind === kind).length;
    expect(count("lot")).toBe(18);
    expect(count("line")).toBe(3);
    expect(count("service")).toBe(2);
    expect(count("surprise")).toBe(3);
    expect(count("plaza")).toBe(1);
    expect(count("siesta")).toBe(1);
    expect(SPACES[0]!.kind).toBe("plaza");
    expect(CUADRAS).toHaveLength(6);
    for (const cuadra of CUADRAS) expect(cuadra).toHaveLength(3);
    expect(LINES).toHaveLength(3);
    expect(SERVICES).toHaveLength(2);
  });

  it("tiene 24 cartas de Sorpresa con claves únicas y destinos válidos", () => {
    expect(CARDS).toHaveLength(24);
    expect(new Set(CARDS.map((card) => card.key)).size).toBe(24);
    for (const card of CARDS) {
      if (card.effect.kind === "moveTo") {
        expect(card.effect.space).toBeGreaterThanOrEqual(0);
        expect(card.effect.space).toBeLessThan(SPACE_COUNT);
      }
    }
  });
});

describe("Gran Barrio · arranque y turnos", () => {
  it("reparte la plata inicial y arranca el primero en La Plaza", () => {
    const state = game();
    expect(state.players.map((player) => player.cash)).toEqual([
      START_CASH,
      START_CASH,
      START_CASH,
    ]);
    expect(state.players.every((player) => player.pos === 0)).toBe(true);
    expect(state.current).toBe(0);
    expect(state.phase).toBe("roll");
    expect(total(state)).toBe(0);
    expect(isBarrioState(JSON.parse(JSON.stringify(state)))).toBe(true);
    expect(isBarrioState({ v: 2 })).toBe(false);
  });

  it("solo tira quien tiene el turno; una acción ilegal devuelve el mismo estado", () => {
    const state = game();
    expect(apply(state, "beto", { t: "roll" }, ctx())).toBe(state);
    expect(apply(state, "nadie", { t: "roll" }, ctx())).toBe(state);
    expect(apply(state, "ana", { t: "end" }, ctx())).toBe(state);
    expect(apply(state, "ana", { t: "buy" }, ctx())).toBe(state);
  });

  it("tirar mueve la ficha y ofrece comprar un local libre", () => {
    const next = apply(game(), "ana", { t: "roll" }, ctx(dice(1, 3)));
    expect(next.dice).toEqual([1, 3]);
    expect(next.players[0]!.pos).toBe(ferreteria);
    expect(next.phase).toBe("buy");
  });

  it("comprar cobra el precio y deja terminar el turno; el turno pasa al siguiente", () => {
    let state = apply(game(), "ana", { t: "roll" }, ctx(dice(1, 3)));
    state = apply(state, "ana", { t: "buy" }, ctx());
    expect(state.owner[ferreteria]).toBe(0);
    expect(state.players[0]!.cash).toBe(START_CASH - SPACES[ferreteria]!.price);
    expect(state.phase).toBe("manage");
    state = apply(state, "ana", { t: "end" }, ctx());
    expect(state.current).toBe(1);
    expect(state.phase).toBe("roll");
    expect(total(state)).toBe(0);
  });

  it("pasar por La Plaza paga el sueldo", () => {
    const start = tweak(game(), (d) => {
      d.players[0]!.pos = 25;
    });
    const next = apply(start, "ana", { t: "roll" }, ctx(dice(1, 2)));
    expect(next.players[0]!.pos).toBe(0);
    expect(next.players[0]!.cash).toBe(START_CASH + SALARY);
    expect(next.phase).toBe("manage");
  });

  it("con dobles se vuelve a tirar; al tercer doble seguido, a La Siesta y pierde el turno", () => {
    let state = apply(game(), "ana", { t: "roll" }, ctx(dice(1, 1)));
    expect(state.players[0]!.pos).toBe(verduleria);
    state = apply(state, "ana", { t: "buy" }, ctx());
    expect(state.phase).toBe("roll");
    expect(state.current).toBe(0);
    state = apply(state, "ana", { t: "roll" }, ctx(dice(2, 2)));
    expect(state.players[0]!.pos).toBe(6);
    state = apply(state, "ana", { t: "buy" }, ctx());
    state = apply(state, "ana", { t: "roll" }, ctx(dice(3, 3)));
    expect(state.players[0]!.pos).toBe(SIESTA_SPACE);
    expect(state.players[0]!.asleep).toBe(true);
    expect(state.current).toBe(1);
  });

  it("dormido: paga para despertarse y tira, o sigue durmiendo y pierde el turno", () => {
    const asleep = tweak(game(), (d) => {
      d.players[0]!.asleep = true;
      d.players[0]!.pos = SIESTA_SPACE;
    });
    expect(apply(asleep, "ana", { t: "roll" }, ctx())).toBe(asleep);
    const awake = apply(asleep, "ana", { t: "wake" }, ctx());
    expect(awake.players[0]!.asleep).toBe(false);
    expect(awake.players[0]!.cash).toBe(START_CASH - WAKE_FEE);
    expect(can(awake, 0, { t: "roll" })).toBe(true);
    const slept = apply(asleep, "ana", { t: "sleep" }, ctx());
    expect(slept.current).toBe(1);
    expect(slept.players[0]!.asleep).toBe(false);
    expect(slept.players[0]!.cash).toBe(START_CASH);
  });

  it("caer en La Siesta duerme al jugador y termina su turno", () => {
    const start = tweak(game(), (d) => {
      d.players[0]!.pos = SIESTA_SPACE - 3;
    });
    const next = apply(start, "ana", { t: "roll" }, ctx(dice(1, 2)));
    expect(next.players[0]!.asleep).toBe(true);
    expect(next.current).toBe(1);
  });

  it("cuenta las rondas y termina al completar la última (partida corta: 12)", () => {
    let state = game(2, "corta");
    expect(state.maxRounds).toBe(12);
    const random = seededRandom(3);
    let now = 1000;
    for (let i = 0; i < 5000 && state.phase !== "over"; i++) {
      now += 60_000;
      state = timeout(state, { random, now });
    }
    expect(state.phase).toBe("over");
    expect(state.round).toBe(12);
    expect(nextDeadline(state)).toBeNull();
    expect(actors(state)).toEqual([]);
  });
});

describe("Gran Barrio · alquileres", () => {
  const owned = tweak(game(), (d) => {
    d.owner[kiosco] = 1;
  });

  it("caer en un local ajeno obliga a pagar el alquiler al dueño", () => {
    let state = tweak(owned, (d) => {
      d.players[0]!.pos = 27;
    });
    state = apply(state, "ana", { t: "roll" }, ctx(dice(1, 1)));
    expect(state.players[0]!.pos).toBe(kiosco);
    expect(state.phase).toBe("pay");
    expect(state.pay).toEqual({ amount: baseRent(kiosco), to: [1], why: "rent" });
    expect(apply(state, "ana", { t: "end" }, ctx())).toBe(state);
    const paid = apply(state, "ana", { t: "pay" }, ctx());
    expect(paid.players[0]!.cash).toBe(START_CASH + SALARY - baseRent(kiosco));
    expect(paid.players[1]!.cash).toBe(START_CASH + baseRent(kiosco));
    expect(total(paid)).toBe(0);
  });

  it("la cuadra completa duplica; las mejoras multiplican por 4, 9 y 16", () => {
    const base = baseRent(kiosco);
    expect(rentOf(owned, kiosco, 7)).toBe(base);
    const whole = tweak(owned, (d) => {
      for (const s of CUADRAS[0]!) d.owner[s] = 1;
    });
    expect(rentOf(whole, kiosco, 7)).toBe(base * 2);
    const levels = [1, 2, 3].map((level) =>
      rentOf(
        tweak(whole, (d) => {
          d.level[kiosco] = level;
        }),
        kiosco,
        7,
      ),
    );
    expect(levels).toEqual([base * 4, base * 9, base * 16]);
  });

  it("hipotecado o en feriado no se cobra", () => {
    expect(
      rentOf(
        tweak(owned, (d) => {
          d.mortgaged[kiosco] = true;
        }),
        kiosco,
        7,
      ),
    ).toBe(0);
    const holiday = tweak(owned, (d) => {
      d.holiday = 2;
      d.players[0]!.pos = 27;
    });
    expect(rentOf(holiday, kiosco, 7)).toBe(0);
    const landed = apply(holiday, "ana", { t: "roll" }, ctx(dice(1, 1)));
    expect(landed.phase).toBe("roll"); // dobles: vuelve a tirar sin pagar
    expect(landed.pay).toBeNull();
  });

  it("los colectivos cobran según cuántos tiene el dueño; los servicios, según los dados", () => {
    const one = tweak(game(), (d) => {
      d.owner[LINES[0]!] = 1;
    });
    expect(rentOf(one, LINES[0]!, 7)).toBe(30);
    const three = tweak(one, (d) => {
      d.owner[LINES[1]!] = 1;
      d.owner[LINES[2]!] = 1;
    });
    expect(rentOf(three, LINES[0]!, 7)).toBe(150);
    const service = tweak(game(), (d) => {
      d.owner[SERVICES[0]!] = 2;
    });
    expect(rentOf(service, SERVICES[0]!, 9)).toBe(45);
    const both = tweak(service, (d) => {
      d.owner[SERVICES[1]!] = 2;
    });
    expect(rentOf(both, SERVICES[1]!, 9)).toBe(108);
  });
});

describe("Gran Barrio · mejoras e hipotecas", () => {
  const whole = tweak(game(), (d) => {
    for (const s of CUADRAS[0]!) d.owner[s] = 0;
  });

  it("solo se mejora con la cuadra completa, sin hipotecas, con plata y hasta el nivel 3", () => {
    const partial = tweak(game(), (d) => {
      d.owner[kiosco] = 0;
    });
    expect(can(partial, 0, { t: "upgrade", s: kiosco })).toBe(false);
    expect(can(whole, 0, { t: "upgrade", s: kiosco })).toBe(true);
    expect(can(whole, 1, { t: "upgrade", s: kiosco })).toBe(false);
    expect(can(whole, 0, { t: "upgrade", s: 0 })).toBe(false);
    const broke = tweak(whole, (d) => {
      d.bank += d.players[0]!.cash - 10;
      d.players[0]!.cash = 10;
    });
    expect(can(broke, 0, { t: "upgrade", s: kiosco })).toBe(false);
    const mortgaged = tweak(whole, (d) => {
      d.mortgaged[verduleria] = true;
    });
    expect(can(mortgaged, 0, { t: "upgrade", s: kiosco })).toBe(false);

    let state = whole;
    for (let level = 1; level <= 3; level++) {
      state = apply(state, "ana", { t: "upgrade", s: kiosco }, ctx());
      expect(state.level[kiosco]).toBe(level);
    }
    expect(state.players[0]!.cash).toBe(START_CASH - 3 * upgradeCost(0));
    expect(apply(state, "ana", { t: "upgrade", s: kiosco }, ctx())).toBe(state);
    expect(total(state)).toBe(0);
  });

  it("vender una mejora devuelve la mitad; con mejoras en la cuadra no se hipoteca", () => {
    let state = apply(whole, "ana", { t: "upgrade", s: kiosco }, ctx());
    expect(can(state, 0, { t: "mortgage", s: verduleria })).toBe(false);
    state = apply(state, "ana", { t: "sell", s: kiosco }, ctx());
    expect(state.level[kiosco]).toBe(0);
    expect(state.players[0]!.cash).toBe(START_CASH - upgradeCost(0) + upgradeCost(0) / 2);
    expect(can(state, 0, { t: "mortgage", s: verduleria })).toBe(true);
  });

  it("hipotecar da la mitad del precio y levantar cuesta un 10 % más", () => {
    let state = apply(whole, "ana", { t: "mortgage", s: kiosco }, ctx());
    expect(state.mortgaged[kiosco]).toBe(true);
    expect(state.players[0]!.cash).toBe(START_CASH + mortgageValue(kiosco));
    expect(apply(state, "ana", { t: "mortgage", s: kiosco }, ctx())).toBe(state);
    state = apply(state, "ana", { t: "lift", s: kiosco }, ctx());
    expect(state.mortgaged[kiosco]).toBe(false);
    expect(state.players[0]!.cash).toBe(START_CASH + mortgageValue(kiosco) - liftCost(kiosco));
    expect(liftCost(kiosco)).toBe(44);
    expect(total(state)).toBe(0);
  });

  it("el patrimonio suma efectivo, locales (hipotecados a la mitad) y mejoras", () => {
    expect(worthOf(whole, 0)).toBe(START_CASH + 80 + 80 + 100);
    const built = tweak(whole, (d) => {
      d.level[kiosco] = 2;
      d.mortgaged[ferreteria] = true;
    });
    expect(worthOf(built, 0)).toBe(START_CASH + 80 + 80 + 50 + 2 * upgradeCost(0));
  });
});

describe("Gran Barrio · subastas", () => {
  const onLot = () => {
    const state = apply(game(), "ana", { t: "roll" }, ctx(dice(1, 3)));
    return apply(state, "ana", { t: "auction" }, ctx(undefined, 5000));
  };

  it("si no compra, el local sale a subasta entre los demás", () => {
    const state = onLot();
    expect(state.phase).toBe("auction");
    expect(state.auction).toMatchObject({ space: ferreteria, bid: 0, bidder: -1 });
    expect(state.auction!.deadline).toBe(5000 + AUCTION_MS);
    expect(actors(state)).toEqual([1, 2]);
    expect(can(state, 0, { t: "bid", n: 10 })).toBe(false);
    expect(can(state, 0, { t: "pass" })).toBe(false);
  });

  it("las ofertas suben de a 10 o 50 y reinician el reloj; gana el último cuando el resto pasa", () => {
    let state = apply(onLot(), "beto", { t: "bid", n: 10 }, ctx(undefined, 6000));
    expect(state.auction).toMatchObject({ bid: 10, bidder: 1, deadline: 6000 + AUCTION_MS });
    expect(apply(state, "beto", { t: "bid", n: 10 }, ctx())).toBe(state);
    expect(apply(state, "beto", { t: "pass" }, ctx())).toBe(state);
    state = apply(state, "caro", { t: "bid", n: 50 }, ctx(undefined, 7000));
    expect(state.auction).toMatchObject({ bid: 60, bidder: 2 });
    state = apply(state, "beto", { t: "pass" }, ctx(undefined, 8000));
    expect(state.auction).toBeNull();
    expect(state.owner[ferreteria]).toBe(2);
    expect(state.players[2]!.cash).toBe(START_CASH - 60);
    expect(state.phase).toBe("manage");
    expect(state.current).toBe(0);
    expect(total(state)).toBe(0);
  });

  it("si todos pasan, queda sin vender; al vencer el reloj cierra con la mejor oferta", () => {
    let state = apply(onLot(), "beto", { t: "pass" }, ctx());
    state = apply(state, "caro", { t: "pass" }, ctx());
    expect(state.owner[ferreteria]).toBe(-1);
    expect(state.phase).toBe("manage");

    let timed = apply(onLot(), "beto", { t: "bid", n: 50 }, ctx(undefined, 6000));
    expect(timeout(timed, ctx(undefined, 6000 + AUCTION_MS - 1))).toBe(timed);
    timed = timeout(timed, ctx(undefined, 6000 + AUCTION_MS));
    expect(timed.owner[ferreteria]).toBe(1);
    expect(timed.players[1]!.cash).toBe(START_CASH - 50);
  });

  it("nadie puede ofertar más de lo que tiene", () => {
    const poor = tweak(onLot(), (d) => {
      d.bank += d.players[1]!.cash - 40;
      d.players[1]!.cash = 40;
    });
    expect(can(poor, 1, { t: "bid", n: 10 })).toBe(true);
    expect(can(poor, 1, { t: "bid", n: 50 })).toBe(false);
  });

  it("si al que cayó no le alcanza, va directo a subasta", () => {
    const start = tweak(game(), (d) => {
      d.bank += d.players[0]!.cash - 20;
      d.players[0]!.cash = 20;
    });
    const state = apply(start, "ana", { t: "roll" }, ctx(dice(1, 3)));
    expect(state.phase).toBe("auction");
  });
});

describe("Gran Barrio · trueques", () => {
  const base = tweak(game(), (d) => {
    d.owner[kiosco] = 0;
    d.owner[verduleria] = 1;
    d.owner[ferreteria] = 1;
  });
  const offer: Extract<BarrioAction, { t: "offer" }> = {
    t: "offer",
    to: "beto",
    giveLot: kiosco,
    giveCash: 100,
    getLot: verduleria,
    getCash: 0,
  };

  it("propone quien tiene el turno; el otro acepta y se intercambian local y plata", () => {
    expect(apply(base, "beto", { ...offer, to: "ana" }, ctx())).toBe(base);
    let state = apply(base, "ana", offer, ctx(undefined, 2000));
    expect(state.trade).toMatchObject({ from: 0, to: 1, deadline: 2000 + TRADE_MS });
    expect(actors(state)).toEqual([1]);
    expect(apply(state, "ana", { t: "roll" }, ctx())).toBe(state);
    expect(apply(state, "caro", { t: "accept" }, ctx())).toBe(state);
    state = apply(state, "beto", { t: "accept" }, ctx());
    expect(state.trade).toBeNull();
    expect(state.owner[kiosco]).toBe(1);
    expect(state.owner[verduleria]).toBe(0);
    expect(state.players[0]!.cash).toBe(START_CASH - 100);
    expect(state.players[1]!.cash).toBe(START_CASH + 100);
    expect(total(state)).toBe(0);
  });

  it("rechazar, cancelar o dejar vencer no cambia nada", () => {
    const pending = apply(base, "ana", offer, ctx(undefined, 2000));
    for (const next of [
      apply(pending, "beto", { t: "reject" }, ctx()),
      apply(pending, "ana", { t: "cancel" }, ctx()),
      timeout(pending, ctx(undefined, 2000 + TRADE_MS)),
    ]) {
      expect(next.trade).toBeNull();
      expect(next.owner).toEqual(base.owner);
      expect(next.players.map((p) => p.cash)).toEqual(base.players.map((p) => p.cash));
      expect(next.phase).toBe("roll");
      expect(next.current).toBe(0);
    }
  });

  it("rechaza ofertas ilegales", () => {
    const bad = (patch: Partial<typeof offer>) => apply(base, "ana", { ...offer, ...patch }, ctx());
    expect(bad({ giveLot: verduleria })).toBe(base); // no es mío
    expect(bad({ getLot: kiosco })).toBe(base); // no es suyo
    expect(bad({ giveCash: START_CASH + 1 })).toBe(base);
    expect(bad({ getCash: START_CASH + 1, giveCash: 0 })).toBe(base);
    expect(bad({ to: "ana" })).toBe(base);
    expect(bad({ to: "fantasma" })).toBe(base);
    expect(bad({ giveLot: null, giveCash: 0 })).toBe(base); // regalo: no
    expect(bad({ getLot: null, getCash: 0 })).toBe(base);
    expect(bad({ giveCash: 50, getCash: 50 })).toBe(base);
    const built = tweak(base, (d) => {
      d.owner[kiosco] = 1;
      d.level[kiosco] = 1;
      d.owner[5] = 0;
    });
    expect(apply(built, "ana", { ...offer, giveLot: 5 }, ctx())).toBe(built); // cuadra con mejoras
  });
});

describe("Gran Barrio · cartas de Sorpresa", () => {
  const withCard = (key: string, change?: (d: BarrioState) => void) =>
    tweak(game(), (d) => {
      d.card = CARDS.findIndex((card) => card.key === key);
      d.phase = "card";
      d.players[0]!.pos = 3;
      d.dice = [1, 2];
      change?.(d);
    });
  const ack = (state: BarrioState) => apply(state, "ana", { t: "ack" }, ctx());

  it("caer en Sorpresa saca una carta del mazo", () => {
    const state = apply(game(), "ana", { t: "roll" }, ctx(dice(1, 2)));
    expect(state.phase).toBe("card");
    expect(state.card).not.toBeNull();
    expect(state.deck).toHaveLength(CARDS.length - 1);
    expect(apply(state, "beto", { t: "ack" }, ctx())).toBe(state);
  });

  it("cobrar y pagar", () => {
    expect(ack(withCard("asado")).players[0]!.cash).toBe(START_CASH + 100);
    const fee = ack(withCard("rampa"));
    expect(fee.phase).toBe("pay");
    expect(fee.pay).toEqual({ amount: 100, to: [], why: "card" });
    const paid = apply(fee, "ana", { t: "pay" }, ctx());
    expect(paid.players[0]!.cash).toBe(START_CASH - 100);
    expect(total(paid)).toBe(0);
  });

  it("cobrar de cada uno y pagarle a cada uno", () => {
    const gift = ack(withCard("cumple"));
    expect(gift.players.map((p) => p.cash)).toEqual([
      START_CASH + 60,
      START_CASH - 30,
      START_CASH - 30,
    ]);
    const round = apply(ack(withCard("cafes")), "ana", { t: "pay" }, ctx());
    expect(round.players.map((p) => p.cash)).toEqual([
      START_CASH - 50,
      START_CASH + 25,
      START_CASH + 25,
    ]);
    expect(total(round)).toBe(0);
  });

  it("moverse: adelante cobra el sueldo si pasa por La Plaza; atrás no", () => {
    const home = ack(withCard("sueldo"));
    expect(home.players[0]!.pos).toBe(0);
    expect(home.players[0]!.cash).toBe(START_CASH + SALARY);
    const cinema = ack(withCard("estreno"));
    expect(SPACES[cinema.players[0]!.pos]!.key).toBe("cine");
    expect(cinema.phase).toBe("buy");
    const back = ack(withCard("llaves"));
    expect(back.players[0]!.pos).toBe(0);
    expect(back.players[0]!.cash).toBe(START_CASH);
    const wind = ack(withCard("viento"));
    expect(wind.players[0]!.pos).toBe(7);
  });

  it("siesta, feriado, inspección y buena temporada", () => {
    const nap = ack(withCard("almuerzo"));
    expect(nap.players[0]!.asleep).toBe(true);
    expect(nap.players[0]!.pos).toBe(SIESTA_SPACE);
    expect(nap.current).toBe(1);

    let holiday = ack(withCard("feriado"));
    expect(holiday.holiday).toBe(3);
    // Dura hasta que le vuelve a tocar a quien la sacó.
    holiday = apply(holiday, "ana", { t: "end" }, ctx());
    expect(holiday.holiday).toBe(2);

    const inspection = ack(
      withCard("inspeccion", (d) => {
        for (const s of CUADRAS[0]!) d.owner[s] = 0;
        d.level[kiosco] = 2;
        d.level[verduleria] = 1;
      }),
    );
    expect(inspection.pay).toEqual({ amount: 90, to: [], why: "card" });
    expect(ack(withCard("inspeccion")).phase).toBe("manage");

    const season = ack(
      withCard("temporada", (d) => {
        d.owner[kiosco] = 0;
        d.owner[5] = 0;
      }),
    );
    expect(season.players[0]!.cash).toBe(START_CASH + 40);
  });

  it("todas las cartas se pueden aplicar sin romper la plata", () => {
    for (const card of CARDS) {
      const after = ack(withCard(card.key));
      expect(total(after), card.key).toBe(0);
      expect(after.card, card.key).toBeNull();
    }
  });
});

describe("Gran Barrio · quiebra y final", () => {
  const debt = tweak(game(), (d) => {
    d.owner[kiosco] = 0;
    d.owner[verduleria] = 0;
    d.bank += d.players[0]!.cash - 5;
    d.players[0]!.cash = 5;
    d.phase = "pay";
    d.pay = { amount: 500, to: [1], why: "rent" };
  });

  it("sin plata no puede pagar: puede hipotecar o declararse en quiebra", () => {
    expect(can(debt, 0, { t: "pay" })).toBe(false);
    expect(can(debt, 0, { t: "bankrupt" })).toBe(true);
    expect(can(debt, 0, { t: "mortgage", s: kiosco })).toBe(true);
    expect(can(debt, 0, { t: "lift", s: kiosco })).toBe(false);
    const rich = tweak(debt, (d) => {
      d.pay!.amount = 5;
    });
    expect(can(rich, 0, { t: "bankrupt" })).toBe(false);
  });

  it("al quebrar contra un jugador, sus locales y su plata pasan al acreedor", () => {
    const after = apply(debt, "ana", { t: "bankrupt" }, ctx());
    expect(after.players[0]!.out).toBe(true);
    expect(after.players[0]!.cash).toBe(0);
    expect(after.owner[kiosco]).toBe(1);
    expect(after.owner[verduleria]).toBe(1);
    expect(after.players[1]!.cash).toBe(START_CASH + 5);
    expect(after.current).toBe(1);
    expect(total(after)).toBe(0);
    expect(apply(after, "ana", { t: "roll" }, ctx())).toBe(after);
    expect(privateView(after, "ana").actions).toEqual([]);
  });

  it("al quebrar contra el banco, los locales vuelven a estar libres", () => {
    const after = apply(
      tweak(debt, (d) => {
        d.pay = { amount: 500, to: [], why: "card" };
        d.mortgaged[kiosco] = true;
      }),
      "ana",
      { t: "bankrupt" },
      ctx(),
    );
    expect(after.owner[kiosco]).toBe(-1);
    expect(after.mortgaged[kiosco]).toBe(false);
    expect(total(after)).toBe(0);
  });

  it("si vence el reloj debiendo, junta plata sola (vende e hipoteca) o quiebra", () => {
    const saved = timeout(
      tweak(debt, (d) => {
        d.pay!.amount = 60;
      }),
      ctx(undefined, 10_000_000),
    );
    expect(saved.players[0]!.out).toBe(false);
    expect(saved.mortgaged[kiosco]).toBe(true);
    expect(saved.mortgaged[verduleria]).toBe(true);
    expect(saved.players[1]!.cash).toBe(START_CASH + 60);
    const lost = timeout(debt, ctx(undefined, 10_000_000));
    expect(lost.players[0]!.out).toBe(true);
    expect(total(lost)).toBe(0);
  });

  it("cuando queda uno solo, termina y el ranking pone primero al que sigue en pie", () => {
    const two = tweak(debt, (d) => {
      d.players.pop();
      d.bank += START_CASH;
    });
    const after = apply(two, "ana", { t: "bankrupt" }, ctx());
    expect(after.phase).toBe("over");
    expect(ranking(after)).toEqual([1, 0]);
    expect(publicView(after, 0).ranking).toEqual([1, 0]);
  });

  it("al terminar por rondas gana el de mayor patrimonio", () => {
    const state = tweak(game(3, "corta"), (d) => {
      d.round = 12;
      d.current = 2;
      d.phase = "manage";
      d.owner[27] = 1;
      d.players[2]!.cash -= 500;
      d.bank += 500;
    });
    const after = apply(state, "caro", { t: "end" }, ctx());
    expect(after.phase).toBe("over");
    expect(ranking(after)).toEqual([1, 0, 2]);
  });
});

describe("Gran Barrio · relojes y vistas", () => {
  it("un celular dormido no frena la partida: cada fase tiene su acción automática", () => {
    let state = game();
    expect(timeout(state, ctx(undefined, 1000))).toBe(state);
    state = timeout(state, { random: dice(1, 3), now: 10_000_000 });
    expect(state.phase).toBe("buy");
    state = timeout(state, ctx(undefined, 20_000_000));
    expect(state.phase).toBe("auction");
    state = timeout(state, ctx(undefined, 30_000_000));
    expect(state.phase).toBe("manage");
    state = timeout(state, ctx(undefined, 40_000_000));
    expect(state.current).toBe(1);
    // Con `force` no espera (jugador desconectado).
    expect(timeout(state, ctx(undefined, 0), true)).not.toBe(state);
  });

  it("la vista privada lista lo que se puede hacer ahora", () => {
    const state = tweak(game(), (d) => {
      for (const s of CUADRAS[0]!) d.owner[s] = 0;
      d.level[kiosco] = 1;
    });
    const mine = privateView(state, "ana");
    expect(mine.index).toBe(0);
    expect(mine.actions).toEqual(["roll"]);
    expect(mine.canOffer).toBe(true);
    expect(mine.lots.find((lot) => lot.s === kiosco)).toEqual({
      s: kiosco,
      level: 1,
      mortgaged: false,
      can: ["upgrade", "sell"],
      tradable: false,
    });
    const other = privateView(state, "beto");
    expect(other.actions).toEqual([]);
    expect(other.canOffer).toBe(false);
    expect(privateView(state, "espectador")).toEqual({
      index: -1,
      actions: [],
      lots: [],
      canOffer: false,
    });
  });

  it("la vista pública entra holgada en un mensaje de la sala", () => {
    const state = tweak(
      createGame([...SEATS, ...SEATS, ...SEATS].slice(0, 6), "media", ctx()),
      (d) => {
        d.owner = d.owner.map((_, s) => s % 6);
        d.level = d.level.map(() => 3);
        d.log = Array.from({ length: 7 }, () => ({ k: "rent", p: 1, q: 2, n: 1234, s: 20 }));
      },
    );
    const view = publicView(state, 123);
    expect(JSON.stringify(view).length).toBeLessThan(4000);
    expect(view.players[0]).toMatchObject({ id: "ana", cash: START_CASH, lots: 5 });
    expect(view.deadline).toBe(nextDeadline(state));
    expect(view.at).toBe(123);
  });

  it("el esquema de entradas rechaza basura", () => {
    const bad = [
      null,
      42,
      {},
      { t: "hack" },
      { t: "bid", n: 1000 },
      { t: "upgrade", s: 99 },
      { t: "upgrade", s: 1.5 },
      { t: "offer", to: "", giveLot: null, giveCash: 0, getLot: null, getCash: 0 },
      { t: "offer", to: "beto", giveLot: null, giveCash: -5, getLot: 2, getCash: 0 },
    ];
    for (const input of bad) expect(BarrioAction.safeParse(input).success).toBe(false);
    expect(BarrioAction.safeParse({ t: "bid", n: 50 }).success).toBe(true);
  });
});

describe("Gran Barrio · invariantes en partidas al azar", () => {
  it.each([1, 2, 3, 4, 5, 6])(
    "semilla %i: la plata se conserva y el estado siempre es coherente",
    (seed) => {
      const random = seededRandom(seed);
      const count = 2 + (seed % 5);
      const seats = Array.from({ length: count }, (_, i) => ({
        id: `p${i}`,
        name: `P${i}`,
        color: "#fff",
      }));
      let now = 0;
      let state = createGame(seats, seed % 2 ? "media" : "larga", { random, now });
      const pickAction = (index: number): BarrioAction | null => {
        const view = privateView(state, seats[index]!.id);
        const options: BarrioAction[] = view.actions.flatMap((t): BarrioAction[] => {
          if (t === "bid")
            return [
              { t: "bid", n: 10 },
              { t: "bid", n: 50 },
            ];
          if (t === "bankrupt" && random() < 0.7) return [];
          return [{ t } as BarrioAction];
        });
        for (const lot of view.lots) for (const t of lot.can) options.push({ t, s: lot.s });
        if (view.canOffer && random() < 0.15) {
          const other = (index + 1 + Math.floor(random() * (count - 1))) % count;
          const theirs = state.owner.flatMap((owner, s) => (owner === other ? [s] : []));
          const mine = view.lots.filter((lot) => lot.tradable);
          options.push({
            t: "offer",
            to: seats[other]!.id,
            giveLot: mine[0]?.s ?? null,
            giveCash: mine[0] ? 0 : 50,
            getLot: theirs[0] ?? null,
            getCash: theirs[0] === undefined ? 20 : 0,
          });
        }
        return options.length > 0 ? options[Math.floor(random() * options.length)]! : null;
      };
      let steps = 0;
      for (; steps < 4000 && state.phase !== "over"; steps++) {
        now += 500;
        const index = Math.floor(random() * count);
        const action = random() < 0.25 ? null : pickAction(index);
        const before = state;
        if (action) state = apply(state, seats[index]!.id, action, { random, now });
        else {
          now = Math.max(now, nextDeadline(state) ?? now);
          state = timeout(state, { random, now });
        }
        if (state === before) continue;
        expect(total(state)).toBe(0);
        for (const [i, player] of state.players.entries()) {
          expect(player.cash).toBeGreaterThanOrEqual(0);
          expect(Number.isInteger(player.cash)).toBe(true);
          expect(player.pos).toBeGreaterThanOrEqual(0);
          expect(player.pos).toBeLessThan(SPACE_COUNT);
          if (player.out) expect(state.owner.includes(i)).toBe(false);
        }
        expect(state.players[state.current]!.out && state.phase !== "over").toBe(false);
        state.owner.forEach((owner, space) => {
          expect(owner).toBeGreaterThanOrEqual(-1);
          expect(owner).toBeLessThan(count);
          if (owner === -1) {
            expect(state.level[space]).toBe(0);
            expect(state.mortgaged[space]).toBe(false);
            expect(SPACES[space]!.price > 0 || owner === -1).toBe(true);
          }
          expect(state.level[space]).toBeGreaterThanOrEqual(0);
          expect(state.level[space]).toBeLessThanOrEqual(3);
          if (state.level[space]! > 0) {
            expect(
              CUADRAS[SPACES[space]!.cuadra]!.every(
                (s) => state.owner[s] === owner && !state.mortgaged[s],
              ),
            ).toBe(true);
          }
        });
        expect(JSON.stringify(publicView(state, now)).length).toBeLessThan(8000);
      }
      expect(steps).toBeGreaterThan(50);
    },
    60_000,
  );
});
