import type { Locale } from "@/lib/i18n/locales";

/**
 * Números y duraciones dichos en voz alta, ya normalizados (minúsculas, sin tildes): el
 * reconocimiento a veces entrega cifras ("10 segundos") y a veces palabras ("diez segundos").
 */

const ES_NUMBERS: Readonly<Record<string, number>> = {
  cero: 0,
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiun: 21,
  veintiuno: 21,
  veintiuna: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
  cien: 100,
  ciento: 100,
};

const EN_NUMBERS: Readonly<Record<string, number>> = {
  zero: 0,
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
};

const NUMBERS: Readonly<Record<Locale, Readonly<Record<string, number>>>> = {
  es: ES_NUMBERS,
  en: EN_NUMBERS,
};

/** Palabras que unen números ("treinta y cinco", "one hundred and five"). */
const JOINERS: Readonly<Record<Locale, readonly string[]>> = { es: ["y"], en: ["and"] };

/** "Medio minuto", "half a minute", "un minuto y medio". */
const HALVES: Readonly<Record<Locale, readonly string[]>> = {
  es: ["medio", "media"],
  en: ["half"],
};

/** Segundos que vale cada unidad de tiempo. */
const UNITS: Readonly<Record<Locale, Readonly<Record<string, number>>>> = {
  es: {
    segundo: 1,
    segundos: 1,
    seg: 1,
    segs: 1,
    s: 1,
    minuto: 60,
    minutos: 60,
    min: 60,
    mins: 60,
    hora: 3600,
    horas: 3600,
  },
  en: {
    second: 1,
    seconds: 1,
    sec: 1,
    secs: 1,
    s: 1,
    minute: 60,
    minutes: 60,
    min: 60,
    mins: 60,
    hour: 3600,
    hours: 3600,
  },
};

/** "10s", "30seg", "2min": cifra y unidad pegadas. */
const GLUED = /^(\d+)(s|seg|segs|sec|secs|m|min|mins)$/;

function isDigits(token: string): boolean {
  return /^\d+$/.test(token);
}

/** ¿La palabra es parte de un número o de una duración? (cifras, "veinte", "y", "minutos"…) */
export function isNumberToken(token: string, locale: Locale): boolean {
  return (
    isDigits(token) ||
    GLUED.test(token) ||
    token in NUMBERS[locale] ||
    token in UNITS[locale] ||
    JOINERS[locale].includes(token) ||
    HALVES[locale].includes(token)
  );
}

/**
 * Un número a partir de sus palabras: `["treinta", "y", "cinco"]` → 35, `["10"]` → 10,
 * `["one", "hundred", "twenty"]` → 120. `null` si alguna palabra no es un número.
 */
export function parseNumber(tokens: readonly string[], locale: Locale): number | null {
  const table = NUMBERS[locale];
  let total = 0;
  let seen = false;
  for (const token of tokens) {
    if (JOINERS[locale].includes(token)) continue;
    if (isDigits(token)) {
      total += Number(token);
      seen = true;
      continue;
    }
    const value = table[token];
    if (value === undefined) return null;
    // "one hundred" multiplica; "ciento veinte" suma.
    if (token === "hundred" && seen && total > 0) total *= 100;
    else total += value;
    seen = true;
  }
  return seen ? total : null;
}

/**
 * Los segundos de una duración dentro de una frase: "10 segundos", "dos minutos", "un minuto
 * y medio", "half a minute", "1 minuto 30 segundos". Un número suelto ("adelantar 30") son
 * segundos. `null` si la frase no trae ninguna duración.
 */
export function parseDuration(tokens: readonly string[], locale: Locale): number | null {
  const units = UNITS[locale];
  const halves = HALVES[locale];
  const joiners = JOINERS[locale];
  let total = 0;
  let found = false;

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    const glued = GLUED.exec(token);
    if (glued) {
      total += Number(glued[1]) * (glued[2]!.startsWith("m") ? 60 : 1);
      found = true;
      continue;
    }
    const unit = units[token];
    if (unit === undefined) continue;

    // Hacia atrás: las palabras del número que están pegadas a la unidad.
    const amount: string[] = [];
    let half = false;
    for (let back = index - 1; back >= 0; back--) {
      const word = tokens[back]!;
      if (halves.includes(word)) {
        half = true;
        continue;
      }
      // Otra unidad corta el número ("un minuto y treinta segundos").
      if (word in units) break;
      if (isDigits(word) || word in NUMBERS[locale] || joiners.includes(word)) amount.unshift(word);
      else break;
    }
    while (amount.length > 0 && joiners.includes(amount[0]!)) amount.shift();
    // "medio minuto" / "half a minute": el artículo no suma.
    const counted = half
      ? amount.filter((word) => !["a", "an", "un", "una"].includes(word))
      : amount;
    let quantity = parseNumber(counted, locale) ?? (half ? 0 : 1);
    if (half) quantity += 0.5;
    // Hacia adelante: "… y medio", "… and a half".
    const after = tokens.slice(index + 1, index + 4);
    if (
      joiners.includes(after[0] ?? "") &&
      (halves.includes(after[1] ?? "") || (after[1] === "a" && halves.includes(after[2] ?? "")))
    ) {
      quantity += 0.5;
    }
    total += quantity * unit;
    found = true;
  }
  if (found) return Math.round(total);

  // Sin unidad: el primer número suelto son segundos.
  let run: string[] = [];
  for (const token of [...tokens, ""]) {
    // Los artículos no cuentan solos: "adelantar un poco" no es un segundo.
    const numeric =
      isDigits(token) || (token in NUMBERS[locale] && !["a", "an", "un", "una"].includes(token));
    if (numeric || (run.length > 0 && joiners.includes(token))) {
      run.push(token);
      continue;
    }
    if (run.length > 0) break;
    run = [];
  }
  while (run.length > 0 && joiners.includes(run[run.length - 1]!)) run.pop();
  return run.length > 0 ? parseNumber(run, locale) : null;
}
