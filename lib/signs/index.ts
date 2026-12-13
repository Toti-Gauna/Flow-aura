/**
 * Señas: modelo de pose, alfabeto y vocabulario (borradores sin revisar), planificador de
 * texto a señas, cola en vivo y fuentes de texto. Detalle y límites en docs/SIGNS.md.
 */
export * from "./types";
export { ALPHABET, DIGITS, letterSign } from "./alphabet";
export { LEXICON, lexiconSign } from "./lexicon";
export { HANDSHAPES, handshape, type HandshapeName } from "./handshapes";
export { BODY, HAND } from "./body";
export { mixPose, REST_POSE } from "./pose";
export {
  solveSkeleton,
  type FingerChain,
  type HandRig,
  type LimbRig,
  type Skeleton,
} from "./skeleton";
export { samplePose, signDuration, TIMING, type PoseKey } from "./timeline";
export {
  EMPTY_PLAN,
  entryForSign,
  itemAt,
  planEntries,
  planText,
  resolveText,
  type PlanEntry,
  type PlanItem,
  type SignPlan,
} from "./planner";
export { SignStream } from "./stream";
export {
  chooseSource,
  type SignSourceError,
  type SignSourceKind,
  type SignSourceListener,
  type SignSourceStatus,
  type SignTextSegment,
  type SignTextSource,
} from "./sources";
export { CueStore, cueStoreFor, tapTextDisplayer, type TextCue } from "./cues";
export {
  CHARACTERS,
  characterById,
  DEFAULT_CHARACTER,
  type Character,
  type CharacterId,
} from "./characters";
