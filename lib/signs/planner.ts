/**
 * Del texto en español a una secuencia de señas con tiempos.
 *
 * Es español signado palabra por palabra: cada palabra conocida se reemplaza por su seña, las
 * desconocidas (nombres) se deletrean y los artículos y las palabras de enlace se omiten. NO
 * es gramática de LSA (docs/SIGNS.md). Todo es puro y determinista.
 */
import { letterSign } from "./alphabet";
import { LEXICON, lexiconSign } from "./lexicon";
import { REST_POSE } from "./pose";
import { appendSettle, appendSign, signDuration, type PoseKey } from "./timeline";
import type { BodyPose, SignDefinition } from "./types";

/* ── Normalización ──────────────────────────────────────────────────────────────── */

/** Minúsculas y sin tildes ni diéresis; la ñ se conserva. */
export function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .replace(/ñ/g, "\u0001")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\u0001/g, "ñ");
}

export interface Token {
  /** La palabra como vino (para mostrarla). */
  readonly text: string;
  /** Normalizada: minúsculas, sin tildes. */
  readonly word: string;
  /** En minúsculas pero con sus tildes («sí» no es «si»). */
  readonly accented: string;
  /** Está dentro de una pregunta (¿…?). */
  readonly question: boolean;
}

const WORD = /[\p{L}\p{N}]+/gu;

/** Parte un texto en palabras (letras y números); descarta signos, etiquetas y música. */
export function tokenize(text: string): Token[] {
  const clean = text
    .replace(/<[^>]*>/g, " ")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
    .replace(/[♪♫]+/g, " ");
  const tokens: Token[] = [];
  let question = false;
  let cursor = 0;
  for (const match of clean.matchAll(WORD)) {
    const between = clean.slice(cursor, match.index);
    if (between.includes("¿")) question = true;
    else if (between.includes("?") || /[.!…]/.test(between)) question = false;
    cursor = match.index + match[0].length;
    const closes = /^\s*\?/.test(clean.slice(cursor));
    tokens.push({
      text: match[0],
      word: normalizeWord(match[0]),
      accented: match[0].toLowerCase(),
      question: question || closes,
    });
  }
  return tokens;
}

/* ── Del texto a las señas ──────────────────────────────────────────────────────── */

/** Se omiten siempre. */
const ARTICLES = new Set([
  "el",
  "la",
  "los",
  "las",
  "un",
  "una",
  "unos",
  "unas",
  "lo",
  "al",
  "del",
]);

/** Palabras de enlace: sin seña propia en este vocabulario, se omiten (no se deletrean). */
const FUNCTION_WORDS = new Set([
  "a", "ante", "con", "de", "desde", "en", "entre", "hacia", "hasta", "para", "por", "sin",
  "sobre", "y", "e", "o", "u", "ni", "pero", "porque", "pues", "que", "si", "se", "le", "les",
  "nos", "os", "su", "sus", "mis", "tus", "es", "son", "soy", "sos", "eres", "somos", "era",
  "eran", "fue", "fueron", "ser", "estar", "esta", "estan", "estoy", "estas", "estamos", "ha",
  "he", "has", "han", "hemos", "hay", "muy", "tan", "este", "ese", "esa", "esto", "eso", "estos",
  "esos", "esas", "aquel", "aquella", "cuando", "como", "donde", "adonde", "cual", "quien",
  "ah", "eh", "oh", "uh", "mmm", "ay",
]); // prettier-ignore

/** Con tilde cambian de sentido: «sí» afirma, «qué» pregunta, «bebé» es el bebé. */
const ACCENTED: Readonly<Record<string, string>> = {
  sí: "si",
  qué: "que",
  cuál: "que",
  cómo: "que",
  dónde: "donde",
  adónde: "donde",
  bebé: "bebe",
  mamá: "mama",
  papá: "papa",
};

/** Sin tilde y dentro de una pregunta también cuentan como interrogativos. */
const QUESTION_WORDS: Readonly<Record<string, string>> = {
  que: "que",
  cual: "que",
  como: "que",
  donde: "donde",
  adonde: "donde",
};

/** Sin tilde y fuera de una pregunta son enlaces, aunque el léxico tenga una seña parecida. */
const PLAIN_LINKS = new Set(["si", "que", "cual", "como", "donde", "adonde"]);

/** Dos palabras que forman una sola seña. */
const PHRASES: Readonly<Record<string, string>> = {
  "por favor": "por-favor",
  "te quiero": "amor",
};
const PHRASE_STARTS = new Set(Object.keys(PHRASES).map((phrase) => phrase.split(" ")[0]!));

/** ¿Esta palabra puede ser el comienzo de una frase de dos palabras? */
export const startsPhrase = (word: string) => PHRASE_STARTS.has(normalizeWord(word));

const INDEX = new Map<string, SignDefinition>();
for (const sign of LEXICON) {
  for (const word of sign.words) {
    const key = normalizeWord(word);
    if (!INDEX.has(key)) INDEX.set(key, sign);
  }
}

const VERB_ENDINGS = [
  "andonos", "iendonos", "ando", "iendo", "yendo", "aremos", "eremos", "iremos", "abamos",
  "aban", "aron", "ieron", "amos", "emos", "imos", "aste", "iste", "aba", "ian", "ia", "ais",
  "eis", "are", "ere", "ire", "ara", "era", "ira", "an", "en", "as", "es", "ar", "er", "ir",
  "io", "a", "e", "o",
]; // prettier-ignore

/** Formas cercanas para probar en el léxico: plural, género, diminutivo y conjugación. */
export function wordVariants(word: string): string[] {
  const variants: string[] = [];
  const push = (candidate: string) => {
    if (candidate.length >= 2 && candidate !== word && !variants.includes(candidate)) {
      variants.push(candidate);
    }
  };
  const singular = word.endsWith("ces")
    ? `${word.slice(0, -3)}z`
    : word.endsWith("es") && word.length > 4
      ? word.slice(0, -2)
      : word.endsWith("s") && word.length > 3
        ? word.slice(0, -1)
        : word;
  push(singular);
  if (word.endsWith("s")) push(word.slice(0, -1));
  for (const base of [word, singular]) {
    const small = /^(.*?)(c?it)([oa])s?$/.exec(base);
    if (small) {
      push(`${small[1]}${small[3]}`);
      push(`${small[1]}o`);
      push(`${small[1]}a`);
      push(small[1]!);
    }
    if (base.endsWith("a")) push(`${base.slice(0, -1)}o`);
    if (base.endsWith("o")) push(`${base.slice(0, -1)}a`);
  }
  for (const ending of VERB_ENDINGS) {
    if (word.length - ending.length < 2 || !word.endsWith(ending)) continue;
    const stem = word.slice(0, -ending.length);
    push(`${stem}ar`);
    push(`${stem}er`);
    push(`${stem}ir`);
  }
  return variants;
}

/** La seña del léxico para una palabra normalizada (directa o por una forma cercana). */
export function lookupSign(word: string): SignDefinition | undefined {
  const direct = INDEX.get(word);
  if (direct) return direct;
  for (const variant of wordVariants(word)) {
    const sign = INDEX.get(variant);
    if (sign) return sign;
  }
  return undefined;
}

/** Una palabra ya resuelta: una seña del léxico o un deletreo. */
export interface PlanEntry {
  readonly kind: "sign" | "spell";
  /** La palabra (o frase) original. */
  readonly text: string;
  readonly gloss: string;
  /** Seña del léxico (`kind: "sign"`). */
  readonly sign: SignDefinition | null;
  /** Letras del deletreo (`kind: "spell"`). */
  readonly letters: readonly SignDefinition[];
  /** 3 = seña de contenido, 2 = deletreo o pronombre: lo primero que se omite si no entra. */
  readonly priority: number;
  /** Duración a velocidad 1. */
  readonly duration: number;
}

const LOW_PRIORITY_SIGNS = new Set(["yo", "vos", "mas"]);

function signEntry(text: string, sign: SignDefinition): PlanEntry {
  return {
    kind: "sign",
    text,
    gloss: sign.gloss,
    sign,
    letters: [],
    priority: LOW_PRIORITY_SIGNS.has(sign.id) ? 2 : 3,
    duration: signDuration(sign),
  };
}

function spellEntry(text: string, word: string): PlanEntry | null {
  const letters = [...word].flatMap((char) => letterSign(char) ?? []);
  if (letters.length === 0) return null;
  return {
    kind: "spell",
    text,
    gloss: letters.map((letter) => letter.gloss).join("-"),
    sign: null,
    letters,
    priority: 2,
    duration: letters.reduce((sum, letter) => sum + signDuration(letter), 0) + SPELL_ENTER,
  };
}

/** El deletreo tarda un poco más en llegar a su primera letra que entre letras. */
const SPELL_ENTER = 0.16;

/** Una seña suelta como entrada de plan (para mostrarla desde el alfabeto o el vocabulario). */
export function entryForSign(sign: SignDefinition, text = sign.gloss): PlanEntry {
  return signEntry(text, sign);
}

/**
 * Resuelve un texto a entradas: frases conocidas, palabras del léxico (con formas cercanas),
 * deletreo para lo desconocido; artículos y enlaces se omiten.
 */
export function resolveText(text: string): PlanEntry[] {
  const tokens = tokenize(text);
  const entries: PlanEntry[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    const next = tokens[index + 1];
    const phrase = next ? PHRASES[`${token.word} ${next.word}`] : undefined;
    const phraseSign = phrase ? lexiconSign(phrase) : undefined;
    if (phraseSign && next) {
      entries.push(signEntry(`${token.text} ${next.text}`, phraseSign));
      index += 1;
      continue;
    }
    if (ARTICLES.has(token.word)) continue;
    const special =
      ACCENTED[token.accented] ?? (token.question ? QUESTION_WORDS[token.word] : undefined);
    const specialSign = special ? lexiconSign(special) : undefined;
    if (specialSign) {
      entries.push(signEntry(token.text, specialSign));
      continue;
    }
    if (PLAIN_LINKS.has(token.word)) continue;
    const sign = lookupSign(token.word);
    if (sign) {
      entries.push(signEntry(token.text, sign));
      continue;
    }
    if (FUNCTION_WORDS.has(token.word)) continue;
    const spelled = spellEntry(token.text, token.word);
    if (spelled) entries.push(spelled);
  }
  return entries;
}

/* ── Plan con tiempos ───────────────────────────────────────────────────────────── */

export interface PlanLetter {
  readonly char: string;
  readonly start: number;
  readonly end: number;
}

export interface PlanItem {
  readonly kind: "sign" | "spell";
  readonly text: string;
  readonly gloss: string;
  readonly signId: string | null;
  /** ¿La seña (o todas las letras) fue revisada por la comunidad? */
  readonly reviewed: boolean;
  readonly start: number;
  readonly end: number;
  /** Tiempos de cada letra del deletreo. */
  readonly letters: readonly PlanLetter[];
}

export interface SignPlan {
  readonly items: readonly PlanItem[];
  readonly keys: readonly PoseKey[];
  /** Fin de la última seña (segundos). */
  readonly duration: number;
  /** Fin del plan, con la vuelta al descanso. */
  readonly total: number;
  /** Velocidad aplicada (1 = natural). */
  readonly speed: number;
  /** Palabras que se dejaron afuera para entrar en el tiempo. */
  readonly omitted: readonly string[];
}

export interface PlanOptions {
  /** Tiempo disponible (la duración del subtítulo). Sin límite si falta. */
  readonly duration?: number;
  /** Velocidad pedida (por defecto 1). */
  readonly speed?: number;
  /** Hasta cuánto se puede acelerar para entrar en `duration` (por defecto 1,6). */
  readonly maxSpeed?: number;
  /** Pose desde la que arranca (por defecto, el descanso). */
  readonly from?: BodyPose;
  /** Volver al descanso al final (por defecto sí). */
  readonly settle?: boolean;
  /** Segundos que se sostiene la última pose antes de volver al descanso (para mirarla). */
  readonly linger?: number;
}

export const MAX_SPEEDUP = 1.6;

export const EMPTY_PLAN: SignPlan = {
  items: [],
  keys: [{ time: 0, pose: REST_POSE }],
  duration: 0,
  total: 0,
  speed: 1,
  omitted: [],
};

/**
 * Elige qué entradas entran en `duration` a la velocidad máxima: saca primero las de menor
 * prioridad y, entre iguales, la más larga. Devuelve las que quedan, en orden.
 */
export function fitEntries(
  entries: readonly PlanEntry[],
  duration: number,
  maxSpeed: number,
): { kept: PlanEntry[]; omitted: PlanEntry[] } {
  const kept = [...entries];
  const omitted: PlanEntry[] = [];
  const total = () => kept.reduce((sum, entry) => sum + entry.duration, 0);
  while (kept.length > 1 && total() / maxSpeed > duration) {
    let worst = 0;
    for (let index = 1; index < kept.length; index += 1) {
      const candidate = kept[index]!;
      const current = kept[worst]!;
      if (
        candidate.priority < current.priority ||
        (candidate.priority === current.priority && candidate.duration >= current.duration)
      ) {
        worst = index;
      }
    }
    omitted.push(...kept.splice(worst, 1));
  }
  return { kept, omitted };
}

/** Arma el plan con tiempos de una lista de entradas ya resueltas. */
export function planEntries(entries: readonly PlanEntry[], options: PlanOptions = {}): SignPlan {
  const maxSpeed = options.maxSpeed ?? MAX_SPEEDUP;
  let speed = options.speed ?? 1;
  let kept = [...entries];
  let omitted: PlanEntry[] = [];
  if (options.duration !== undefined && options.duration > 0) {
    const natural = kept.reduce((sum, entry) => sum + entry.duration, 0);
    if (natural / speed > options.duration) {
      speed = Math.min(Math.max(speed, maxSpeed), Math.max(speed, natural / options.duration));
      ({ kept, omitted } = fitEntries(kept, options.duration, speed));
    }
  }
  const from = options.from ?? REST_POSE;
  if (kept.length === 0) {
    return { ...EMPTY_PLAN, keys: [{ time: 0, pose: from }], omitted: omitted.map((e) => e.text) };
  }

  const keys: PoseKey[] = [{ time: 0, pose: from }];
  const items: PlanItem[] = [];
  let time = 0;
  for (const entry of kept) {
    const start = time;
    const letters: PlanLetter[] = [];
    if (entry.sign) {
      time = appendSign(keys, time, entry.sign, speed);
    } else {
      time += SPELL_ENTER / speed;
      let previous: SignDefinition | null = null;
      let nudge = 0;
      for (const letter of entry.letters) {
        // Letra repetida: la mano se corre un poco hacia afuera para que se note.
        nudge = letter === previous ? (nudge === 0 ? 0.07 : 0) : 0;
        const letterStart = time;
        time = appendSign(keys, time, letter, speed, { nudge });
        letters.push({ char: letter.gloss, start: letterStart, end: time });
        previous = letter;
      }
    }
    items.push({
      kind: entry.kind,
      text: entry.text,
      gloss: entry.gloss,
      signId: entry.sign?.id ?? null,
      reviewed: entry.sign ? entry.sign.reviewed : entry.letters.every((l) => l.reviewed),
      start,
      end: time,
      letters,
    });
  }
  const linger = Math.max(0, options.linger ?? 0);
  if (linger > 0) keys.push({ time: time + linger, pose: keys[keys.length - 1]!.pose });
  const total = options.settle === false ? time + linger : appendSettle(keys, time + linger, speed);
  return { items, keys, duration: time, total, speed, omitted: omitted.map((e) => e.text) };
}

/** Texto → plan. Con `duration`, acelera (hasta `maxSpeed`) y omite lo que no entra. */
export function planText(text: string, options: PlanOptions = {}): SignPlan {
  return planEntries(resolveText(text), options);
}

/** Índice de la seña que se está haciendo en `time` (−1 si ninguna). */
export function itemAt(plan: SignPlan, time: number): number {
  const { items } = plan;
  for (let index = items.length - 1; index >= 0; index -= 1) {
    if (time >= items[index]!.start) {
      const last = index === items.length - 1;
      // La última seña sigue en el rótulo mientras la mano la sostiene.
      const end = last ? Math.max(items[index]!.end + 0.25, plan.total - 0.3) : items[index]!.end;
      return time < end ? index : -1;
    }
  }
  return -1;
}
