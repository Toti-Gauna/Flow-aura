import { CARDS, SPACES, type CardEffect } from "@/lib/games/gran-barrio/board";
import type { BarrioPublicView, LogEntry } from "@/lib/games/gran-barrio/engine";
import { defineCopy } from "@/lib/i18n/copy";
import { formatNumber } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";

/** Textos de Gran Barrio que comparten la pantalla grande y el celular. */

/** Plata: «$1.500». */
export const money = (locale: Locale, amount: number): string =>
  `$${formatNumber(locale, Math.round(amount))}`;

/** Nombre completo y etiqueta corta (la que entra en el tablero) de cada casillero, por clave. */
const SPACE_NAMES: Record<string, { es: string; en: string; short: string }> = {
  plaza: { es: "La Plaza", en: "La Plaza", short: "La Plaza" },
  sorpresa: { es: "Sorpresa", en: "Surprise", short: "Sorpresa" },
  siesta: { es: "La Siesta", en: "La Siesta", short: "La Siesta" },
  kiosco: { es: "Kiosco 24", en: "Kiosco 24", short: "Kiosco 24" },
  verduleria: { es: "Verdulería Don Tito", en: "Don Tito's Greengrocer", short: "Don Tito" },
  ferreteria: { es: "Ferretería El Tornillo", en: "El Tornillo Hardware", short: "Tornillo" },
  linea12: { es: "Colectivo 12 · Costanera", en: "Bus 12 · Riverside", short: "Línea 12" },
  panaderia: { es: "Panadería La Medialuna", en: "La Medialuna Bakery", short: "Medialuna" },
  libreria: { es: "Librería del Faro", en: "Lighthouse Bookshop", short: "El Faro" },
  usina: { es: "Usina La Chispa", en: "La Chispa Power Plant", short: "La Chispa" },
  bicicleteria: { es: "Bicicletería Rueda Libre", en: "Rueda Libre Bike Shop", short: "Rueda" },
  heladeria: { es: "Heladería La Glaciar", en: "La Glaciar Ice Cream", short: "Glaciar" },
  pizzeria: { es: "Pizzería El Fainá", en: "El Fainá Pizzeria", short: "El Fainá" },
  vivero: { es: "Vivero Los Jazmines", en: "Los Jazmines Garden Shop", short: "Jazmines" },
  cafe: { es: "Café La Vereda", en: "Café La Vereda", short: "La Vereda" },
  linea47: { es: "Colectivo 47 · Centro", en: "Bus 47 · Downtown", short: "Línea 47" },
  disqueria: { es: "Disquería Vinilo", en: "Vinilo Record Shop", short: "Vinilo" },
  jugueteria: { es: "Juguetería El Trompo", en: "El Trompo Toy Shop", short: "El Trompo" },
  cine: { es: "Cine Aurora", en: "Aurora Cinema", short: "Aurora" },
  teatro: { es: "Teatro El Telón", en: "El Telón Theatre", short: "El Telón" },
  aguas: { es: "Aguas del Estuario", en: "Estuary Waterworks", short: "Estuario" },
  parrilla: { es: "Parrilla La Brasa", en: "La Brasa Grill", short: "La Brasa" },
  linea108: { es: "Colectivo 108 · Mirador", en: "Bus 108 · Lookout", short: "Línea 108" },
  hotel: { es: "Hotel Mirador", en: "Mirador Hotel", short: "Mirador" },
  galeria: { es: "Galería Pasaje Luna", en: "Pasaje Luna Arcade", short: "Pje. Luna" },
  club: { es: "Club Social Estrella", en: "Estrella Social Club", short: "Estrella" },
};

export const spaceName = (locale: Locale, space: number): string =>
  SPACE_NAMES[SPACES[space]?.key ?? ""]?.[locale] ?? "";
export const spaceShort = (space: number): string =>
  SPACE_NAMES[SPACES[space]?.key ?? ""]?.short ?? "";

const CARD_TEXTS: Record<string, { es: string; en: string }> = {
  asado: {
    es: "Ganaste el concurso de asado del barrio.",
    en: "You won the neighbourhood barbecue contest.",
  },
  feria: { es: "Vendiste empanadas en la feria.", en: "You sold empanadas at the street fair." },
  reintegro: {
    es: "La municipalidad te devolvió plata de más.",
    en: "City hall refunded an overpayment.",
  },
  saco: { es: "Encontraste plata en un saco viejo.", en: "You found cash in an old jacket." },
  tele: { es: "Tu local salió en la tele.", en: "Your shop was on TV." },
  rifa: { es: "Ganaste la rifa del club.", en: "You won the club raffle." },
  termotanque: { es: "Se rompió el termotanque.", en: "The water heater broke." },
  rampa: { es: "Multa por estacionar en la rampa.", en: "Fined for parking on the ramp." },
  facturas: {
    es: "Pagaste las facturas para todo el barrio.",
    en: "You bought pastries for the whole block.",
  },
  vereda: { es: "Hay que arreglar la vereda.", en: "The pavement needs fixing." },
  apagon: {
    es: "Apagón: comprás velas y alquilás un generador.",
    en: "Blackout: you buy candles and rent a generator.",
  },
  sueldo: {
    es: "Día de cobro: andá a La Plaza y cobrá el sueldo.",
    en: "Payday: go to La Plaza and collect your salary.",
  },
  bondi: { es: "Viene justo el 12: subite.", en: "Bus 12 is right here: hop on." },
  estreno: {
    es: "Noche de estreno: andá al Cine Aurora.",
    en: "Premiere night: go to the Aurora Cinema.",
  },
  antojo: {
    es: "Antojo de helado: andá a La Glaciar.",
    en: "Ice cream craving: go to La Glaciar.",
  },
  viento: {
    es: "Viento a favor: avanzá 4 casilleros.",
    en: "Tailwind: move forward 4 spaces.",
  },
  llaves: {
    es: "Te olvidaste las llaves: retrocedé 3 casilleros.",
    en: "You forgot your keys: go back 3 spaces.",
  },
  almuerzo: {
    es: "Almuerzo pesado: derecho a La Siesta.",
    en: "Heavy lunch: straight to La Siesta.",
  },
  cumple: { es: "¡Es tu cumpleaños!", en: "It's your birthday!" },
  guitarreada: {
    es: "Guitarreada en la plaza: te dejan unas monedas.",
    en: "You play guitar in the square and get some tips.",
  },
  cafes: { es: "Hoy los cafés los invitás vos.", en: "Coffee is on you today." },
  feriado: {
    es: "¡Feriado! Nadie cobra alquiler hasta tu próximo turno.",
    en: "Holiday! Nobody collects rent until your next turn.",
  },
  inspeccion: { es: "Inspección municipal de los locales.", en: "City inspection of the shops." },
  temporada: { es: "Buena temporada en el barrio.", en: "A good season for the neighbourhood." },
};

export const copy = defineCopy({
  es: {
    title: "Gran Barrio",
    pitch:
      "Comprá locales, cobrá alquileres y armá la mejor cuadra. La tele es el tablero; cada celular, un control.",
    length: "Duración",
    lengths: {
      corta: "Corta · 12 rondas",
      media: "Media · 20 rondas",
      larga: "Larga · hasta el final",
    },
    cuadras: [
      "Cuadra del Puerto",
      "Cuadra de la Estación",
      "Cuadra del Mercado",
      "Cuadra del Parque",
      "Cuadra del Río",
      "Cuadra del Mirador",
    ],
    others: "Colectivos y servicios",
    tokens: ["Mate", "Bici", "Perro", "Pelota", "Guitarra", "Paraguas"],
    levels: ["Sin mejoras", "Puesto", "Local", "Galería"],
    round: (n: number, max: number) => (max > 0 ? `Ronda ${n} de ${max}` : `Ronda ${n}`),
    holiday: "Feriado: nadie cobra",
    salary: "Sueldo",
    board: "Tablero de Gran Barrio",
    players: "Jugadores",
    log: "Lo último",
    cash: "Efectivo",
    worth: "Patrimonio",
    lots: (n: number) => (n === 1 ? "1 local" : `${n} locales`),
    asleep: "Durmiendo",
    out: "Quebró",
    turnOf: (name: string) => `Turno de ${name}`,
    yourTurn: "Te toca",
    prompts: {
      roll: "Tirá los dados desde el celular",
      rollAgain: "¡Dobles! Tirá de nuevo",
      asleep: "Está en La Siesta: ¿se despierta o sigue durmiendo?",
      buy: "¿Compra o va a subasta?",
      pay: "Tiene que pagar",
      card: "Sorpresa",
      manage: "Puede mejorar, proponer un trueque o terminar el turno",
      auction: "Subasta en curso",
      trade: "Trueque sobre la mesa",
    },
    price: "Precio",
    rent: "Alquiler",
    rentNow: "Alquiler hoy",
    owner: "Dueño",
    free: "Libre",
    mortgaged: "Hipotecado",
    auction: "Subasta",
    bid: "Oferta",
    noBid: "Sin ofertas",
    leading: (name: string) => `Va ganando ${name}`,
    passed: "pasó",
    trade: "Trueque",
    tradeFrom: (a: string, b: string) => `${a} le propone a ${b}`,
    gives: "Da",
    wants: "Pide",
    nothing: "Nada",
    surprise: "Sorpresa",
    payTo: (name: string) => `Le paga a ${name}`,
    payBank: "Paga al banco",
    payEach: "Le paga a cada jugador",
    effects: {
      gain: (n: string) => `Cobrás ${n}`,
      pay: (n: string) => `Pagás ${n}`,
      collectEach: (n: string) => `Cada jugador te da ${n}`,
      payEach: (n: string) => `Le das ${n} a cada jugador`,
      perUpgrade: (n: string) => `Pagás ${n} por cada mejora`,
      gainPerLot: (n: string) => `Cobrás ${n} por cada local tuyo`,
      move: "",
    },
    final: "Fin de la partida",
    winner: (name: string) => `¡${name} se quedó con el barrio!`,
    again: "Jugar de nuevo",
    exit: "Salir a Aura",
    seconds: (n: number) => `${n} s`,
    logs: {
      roll: (p: string, a: number, b: number) => `${p} tiró ${a} y ${b}`,
      salary: (p: string, n: string) => `${p} pasó por La Plaza: +${n}`,
      buy: (p: string, s: string, n: string) => `${p} compró ${s} por ${n}`,
      rent: (p: string, q: string, n: string) => `${p} le pagó ${n} de alquiler a ${q}`,
      paid: (p: string, n: string) => `${p} pagó ${n}`,
      card: (p: string) => `${p} sacó una Sorpresa`,
      auction: (s: string) => `${s} sale a subasta`,
      won: (p: string, s: string, n: string) => `${p} ganó ${s} en la subasta por ${n}`,
      nosale: (s: string) => `${s} quedó sin vender`,
      siesta: (p: string) => `${p} se fue a La Siesta`,
      wake: (p: string) => `${p} pagó para despertarse`,
      sleep: (p: string) => `${p} siguió durmiendo`,
      upgrade: (p: string, s: string) => `${p} mejoró ${s}`,
      sell: (p: string, s: string) => `${p} vendió una mejora de ${s}`,
      mortgage: (p: string, s: string) => `${p} hipotecó ${s}`,
      lift: (p: string, s: string) => `${p} levantó la hipoteca de ${s}`,
      offer: (p: string, q: string) => `${p} le propuso un trueque a ${q}`,
      trade: (p: string, q: string) => `${p} y ${q} cerraron un trueque`,
      noTrade: (p: string, q: string) => `No hubo trueque entre ${p} y ${q}`,
      bankrupt: (p: string) => `${p} quebró`,
      holidayFree: (p: string) => `Feriado: ${p} no paga alquiler`,
      mortgagedFree: (p: string, s: string) => `${s} está hipotecado: ${p} no paga`,
      over: "Terminó la partida",
    },
  },
  en: {
    title: "Gran Barrio",
    pitch:
      "Buy shops, collect rent and build the best block. The TV is the board; every phone is a controller.",
    length: "Length",
    lengths: {
      corta: "Short · 12 rounds",
      media: "Medium · 20 rounds",
      larga: "Long · to the end",
    },
    cuadras: [
      "Harbour Block",
      "Station Block",
      "Market Block",
      "Park Block",
      "River Block",
      "Lookout Block",
    ],
    others: "Buses and utilities",
    tokens: ["Mate", "Bike", "Dog", "Ball", "Guitar", "Umbrella"],
    levels: ["No upgrades", "Stall", "Shop", "Arcade"],
    round: (n: number, max: number) => (max > 0 ? `Round ${n} of ${max}` : `Round ${n}`),
    holiday: "Holiday: no rent",
    salary: "Salary",
    board: "Gran Barrio board",
    players: "Players",
    log: "Latest",
    cash: "Cash",
    worth: "Net worth",
    lots: (n: number) => (n === 1 ? "1 shop" : `${n} shops`),
    asleep: "Asleep",
    out: "Bankrupt",
    turnOf: (name: string) => `${name}'s turn`,
    yourTurn: "Your turn",
    prompts: {
      roll: "Roll the dice from your phone",
      rollAgain: "Doubles! Roll again",
      asleep: "In La Siesta: wake up or keep sleeping?",
      buy: "Buy it or send it to auction?",
      pay: "Has to pay",
      card: "Surprise",
      manage: "Can upgrade, propose a trade or end the turn",
      auction: "Auction in progress",
      trade: "A trade is on the table",
    },
    price: "Price",
    rent: "Rent",
    rentNow: "Rent today",
    owner: "Owner",
    free: "Free",
    mortgaged: "Mortgaged",
    auction: "Auction",
    bid: "Bid",
    noBid: "No bids",
    leading: (name: string) => `${name} is leading`,
    passed: "passed",
    trade: "Trade",
    tradeFrom: (a: string, b: string) => `${a} offers ${b}`,
    gives: "Gives",
    wants: "Wants",
    nothing: "Nothing",
    surprise: "Surprise",
    payTo: (name: string) => `Pays ${name}`,
    payBank: "Pays the bank",
    payEach: "Pays every player",
    effects: {
      gain: (n: string) => `You collect ${n}`,
      pay: (n: string) => `You pay ${n}`,
      collectEach: (n: string) => `Every player gives you ${n}`,
      payEach: (n: string) => `You give every player ${n}`,
      perUpgrade: (n: string) => `You pay ${n} per upgrade`,
      gainPerLot: (n: string) => `You collect ${n} per shop you own`,
      move: "",
    },
    final: "Game over",
    winner: (name: string) => `${name} runs the neighbourhood!`,
    again: "Play again",
    exit: "Back to Aura",
    seconds: (n: number) => `${n} s`,
    logs: {
      roll: (p: string, a: number, b: number) => `${p} rolled ${a} and ${b}`,
      salary: (p: string, n: string) => `${p} passed La Plaza: +${n}`,
      buy: (p: string, s: string, n: string) => `${p} bought ${s} for ${n}`,
      rent: (p: string, q: string, n: string) => `${p} paid ${q} ${n} in rent`,
      paid: (p: string, n: string) => `${p} paid ${n}`,
      card: (p: string) => `${p} drew a Surprise`,
      auction: (s: string) => `${s} goes to auction`,
      won: (p: string, s: string, n: string) => `${p} won ${s} at auction for ${n}`,
      nosale: (s: string) => `${s} went unsold`,
      siesta: (p: string) => `${p} went to La Siesta`,
      wake: (p: string) => `${p} paid to wake up`,
      sleep: (p: string) => `${p} kept sleeping`,
      upgrade: (p: string, s: string) => `${p} upgraded ${s}`,
      sell: (p: string, s: string) => `${p} sold an upgrade on ${s}`,
      mortgage: (p: string, s: string) => `${p} mortgaged ${s}`,
      lift: (p: string, s: string) => `${p} lifted the mortgage on ${s}`,
      offer: (p: string, q: string) => `${p} offered ${q} a trade`,
      trade: (p: string, q: string) => `${p} and ${q} closed a trade`,
      noTrade: (p: string, q: string) => `No trade between ${p} and ${q}`,
      bankrupt: (p: string) => `${p} went bankrupt`,
      holidayFree: (p: string) => `Holiday: ${p} pays no rent`,
      mortgagedFree: (p: string, s: string) => `${s} is mortgaged: ${p} pays nothing`,
      over: "The game is over",
    },
  },
});

export type BarrioCopy = (typeof copy)["es"];

/** Texto de una carta de Sorpresa: la anécdota y, si hace falta, lo que provoca. */
export function cardText(locale: Locale, index: number): { story: string; effect: string } {
  const card = CARDS[index];
  if (!card) return { story: "", effect: "" };
  const t = copy[locale];
  const story = CARD_TEXTS[card.key]?.[locale] ?? "";
  const effect = card.effect as CardEffect;
  const amount = "n" in effect ? money(locale, effect.n) : "";
  switch (effect.kind) {
    case "gain":
      return { story, effect: t.effects.gain(amount) };
    case "pay":
      return { story, effect: t.effects.pay(amount) };
    case "collectEach":
      return { story, effect: t.effects.collectEach(amount) };
    case "payEach":
      return { story, effect: t.effects.payEach(amount) };
    case "perUpgrade":
      return { story, effect: t.effects.perUpgrade(amount) };
    case "gainPerLot":
      return { story, effect: t.effects.gainPerLot(amount) };
    default:
      return { story, effect: "" };
  }
}

/** Una línea del registro, en el idioma de quien mira. */
export function logText(locale: Locale, entry: LogEntry, view: BarrioPublicView): string {
  const t = copy[locale].logs;
  const p = view.players[entry.p ?? -1]?.name ?? "";
  const q = view.players[entry.q ?? -1]?.name ?? "";
  const s = entry.s === undefined ? "" : spaceName(locale, entry.s);
  const n = money(locale, entry.n ?? 0);
  switch (entry.k) {
    case "roll":
      return t.roll(p, Math.floor((entry.n ?? 0) / 10), (entry.n ?? 0) % 10);
    case "salary":
      return t.salary(p, n);
    case "buy":
      return t.buy(p, s, n);
    case "rent":
      return t.rent(p, q, n);
    case "paid":
      return t.paid(p, n);
    case "card":
      return t.card(p);
    case "auction":
      return t.auction(s);
    case "won":
      return t.won(p, s, n);
    case "nosale":
      return t.nosale(s);
    case "siesta":
      return t.siesta(p);
    case "wake":
      return t.wake(p);
    case "sleep":
      return t.sleep(p);
    case "upgrade":
      return t.upgrade(p, s);
    case "sell":
      return t.sell(p, s);
    case "mortgage":
      return t.mortgage(p, s);
    case "lift":
      return t.lift(p, s);
    case "offer":
      return t.offer(p, q);
    case "trade":
      return t.trade(p, q);
    case "noTrade":
      return t.noTrade(p, q);
    case "bankrupt":
      return t.bankrupt(p);
    case "holidayFree":
      return t.holidayFree(p);
    case "mortgagedFree":
      return t.mortgagedFree(p, s);
    case "over":
      return t.over;
    default:
      return "";
  }
}
