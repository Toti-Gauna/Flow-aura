import type { PitchChapterId, PitchCopy } from "./content";
import { DIAGRAM_LAYOUTS } from "./diagram";

/** Funciones por diapositiva en el capítulo "El producto". */
export const FEATURES_PER_SLIDE = 3;

export type PitchSlide =
  | { id: "opening"; kind: "opening" }
  | { id: "opportunity"; kind: "opportunity" }
  | { id: "proposal"; kind: "proposal" }
  | { id: string; kind: "features"; chapter: "product"; start: number; part: number; parts: number }
  | { id: string; kind: "diagram"; chapter: "how"; index: number }
  | { id: "cloud"; kind: "cloud"; chapter: "built" }
  | { id: "agents"; kind: "agents"; chapter: "built" }
  | { id: "repos"; kind: "repos"; chapter: "built" }
  | { id: "stack"; kind: "stack"; chapter: "built" }
  | { id: "prompts"; kind: "prompts"; chapter: "built" }
  | { id: "quality"; kind: "quality"; chapter: "built" }
  | { id: "value"; kind: "value"; chapter: "why" }
  | { id: "comparison"; kind: "comparison"; chapter: "why" }
  | { id: "roadmap"; kind: "roadmap"; chapter: "why" }
  | { id: "reception"; kind: "reception"; chapter: "why" }
  | { id: "closing"; kind: "closing" };

export type PitchSlideKind = PitchSlide["kind"];

/** Cantidad de funciones del producto (la misma en los dos idiomas: lo controla un test). */
const FEATURE_COUNT = 9;

function featureSlides(): PitchSlide[] {
  const parts = Math.ceil(FEATURE_COUNT / FEATURES_PER_SLIDE);
  return Array.from({ length: parts }, (_, part) => ({
    id: `features-${part + 1}`,
    kind: "features" as const,
    chapter: "product" as const,
    start: part * FEATURES_PER_SLIDE,
    part,
    parts,
  }));
}

/** El orden del pitch: apertura, los cuatro capítulos y el cierre con los QR. */
export const PITCH_SLIDES: readonly PitchSlide[] = [
  { id: "opening", kind: "opening" },
  { id: "opportunity", kind: "opportunity" },
  { id: "proposal", kind: "proposal" },
  ...featureSlides(),
  ...DIAGRAM_LAYOUTS.map((_, index) => ({
    id: `diagram-${index + 1}`,
    kind: "diagram" as const,
    chapter: "how" as const,
    index,
  })),
  { id: "cloud", kind: "cloud", chapter: "built" },
  { id: "agents", kind: "agents", chapter: "built" },
  { id: "repos", kind: "repos", chapter: "built" },
  { id: "stack", kind: "stack", chapter: "built" },
  { id: "prompts", kind: "prompts", chapter: "built" },
  { id: "quality", kind: "quality", chapter: "built" },
  { id: "value", kind: "value", chapter: "why" },
  { id: "comparison", kind: "comparison", chapter: "why" },
  { id: "roadmap", kind: "roadmap", chapter: "why" },
  { id: "reception", kind: "reception", chapter: "why" },
  { id: "closing", kind: "closing" },
];

export function slideChapter(slide: PitchSlide): PitchChapterId | null {
  return "chapter" in slide ? slide.chapter : null;
}

/** Nombre corto de una diapositiva (contador, lector de pantalla). */
export function slideTitle(copy: PitchCopy, slide: PitchSlide): string {
  switch (slide.kind) {
    case "opening":
      return copy.ui.title;
    case "opportunity":
      return copy.opportunity.section;
    case "proposal":
      return copy.proposal.section;
    case "features":
      return `${copy.chapters.product.title} (${slide.part + 1}/${slide.parts})`;
    case "diagram":
      return copy.diagrams[slide.index]?.section ?? copy.chapters.how.title;
    case "cloud":
      return copy.cloud.section;
    case "agents":
      return copy.agents.section;
    case "repos":
      return copy.repos.section;
    case "stack":
      return copy.stack.section;
    case "prompts":
      return copy.prompts.section;
    case "quality":
      return copy.quality.section;
    case "value":
      return copy.value.section;
    case "comparison":
      return copy.comparison.section;
    case "roadmap":
      return copy.roadmap.section;
    case "reception":
      return copy.reception.section;
    case "closing":
      return copy.closing.title.text;
  }
}

/** Índice válido más cercano (el pitch no da la vuelta: frena en la primera y la última). */
export function clampSlide(index: number, total = PITCH_SLIDES.length): number {
  if (!Number.isFinite(index)) return index > 0 ? total - 1 : 0;
  return Math.min(total - 1, Math.max(0, Math.trunc(index)));
}

/** Normaliza una palabra para compararla: minúsculas y sin signos alrededor. */
function normalizeWord(word: string): string {
  return word.toLocaleLowerCase("es").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

export interface HighlightPart {
  text: string;
  highlight: boolean;
}

/**
 * Parte un texto en tramos normales y resaltados. Se resalta cada palabra que coincide con
 * alguna de `words` (sin importar mayúsculas ni la puntuación pegada); los espacios y signos
 * quedan como estaban.
 */
export function highlightParts(text: string, words: readonly string[]): HighlightPart[] {
  const wanted = new Set(words.map(normalizeWord).filter(Boolean));
  const tokens: HighlightPart[] = [];
  for (const token of text.split(/(\s+)/)) {
    if (!token) continue;
    if (/^\s+$/.test(token) || !wanted.has(normalizeWord(token))) {
      tokens.push({ text: token, highlight: false });
      continue;
    }
    // La puntuación pegada a la palabra ("casa.") queda afuera del degradé.
    const [, before = "", core = "", after = ""] =
      /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(token) ?? [];
    if (before) tokens.push({ text: before, highlight: false });
    tokens.push({ text: core, highlight: true });
    if (after) tokens.push({ text: after, highlight: false });
  }
  // El espacio entre dos palabras resaltadas también se resalta: el degradé sigue de largo.
  tokens.forEach((token, i) => {
    if (/^\s+$/.test(token.text) && tokens[i - 1]?.highlight && tokens[i + 1]?.highlight) {
      token.highlight = true;
    }
  });
  const parts: HighlightPart[] = [];
  for (const token of tokens) {
    const last = parts.at(-1);
    if (last && last.highlight === token.highlight) last.text += token.text;
    else parts.push({ ...token });
  }
  return parts;
}
