import {
  DRAW_SECONDS,
  EXTRA_SECONDS_MAX,
  HINTS_PER_GAME,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MIN_AUTO_ROUNDS,
  MIN_PLAYERS,
  ROUNDS_LIMITS,
  ROUNDS_PER_PLAYER,
  SPARKS_PER_GAME,
  type Timings,
} from "./constants";
import { judgeGuess } from "./guess";
import { isBlockedText } from "./moderation";
import type {
  ErrorCode,
  GameEventMessage,
  GameResult,
  Phase,
  RoomView,
  RoundOutcome,
  RoundRecord,
  Settings,
  SettingsPatch,
} from "./protocol";
import { randomInt, type Seed } from "./random";
import { roundMaxPoints, scoreSolvedRound, starsFor } from "./scoring";
import { pickReplacement, pickWordOptions, type Difficulty, type Word } from "./words";

/**
 * Máquina de estados de una sala de Aura Flow. Pura: no lee el reloj, no hace I/O
 * ni usa aleatoriedad global. Mismo estado + comando + contexto ⇒ mismo resultado.
 *
 * LOBBY → ROUND_INTRO → CHOOSING → DRAWING → REVEAL → (ROUND_INTRO | RESULTS)
 */

// ── Estado ──────────────────────────────────────────────────────────────────

export interface Player {
  id: string;
  name: string;
  color: number;
  connected: boolean;
  joinedSeq: number;
  timesDrawn: number;
}

export interface Round {
  index: number;
  drawerId: string;
  options: Word[];
  word: Word | null;
  drawMs: number;
  revealed: number[];
  hintsUsed: number;
  passed: boolean;
  solvedBy: string | null;
  points: number;
  cheatReports: string[];
  outcome: RoundOutcome | null;
  /** Milisegundos desde el inicio del dibujo hasta el acierto. */
  solveMs: number | null;
}

export interface Team {
  aura: number;
  maxAura: number;
  sparks: number;
  hintsLeft: number;
  combo: number;
  bestCombo: number;
  solvedCount: number;
  playedCount: number;
}

export interface RoomState {
  code: string;
  phase: Phase;
  phaseEndsAt: number | null;
  settings: Settings;
  players: Player[];
  hostId: string | null;
  round: Round | null;
  roundsPlayed: number;
  totalRounds: number | null;
  team: Team;
  usedWordIds: string[];
  lastDrawerId: string | null;
  drawerGraceEndsAt: number | null;
  result: GameResult | null;
  /** Rondas jugadas en esta partida (para resultados, votación y timelapse). */
  history: RoundRecord[];
  /** Voto del mejor dibujo de cada jugador: índice de ronda. */
  votes: Record<string, number>;
  joinSeq: number;
  seed: Seed;
}

export const DEFAULT_SETTINGS: Settings = {
  mode: "classic",
  rounds: null,
  drawSeconds: DRAW_SECONDS.default,
  extraSeconds: 0,
  language: "es-AR",
  kidsMode: false,
};

// ── Comandos y resultado ────────────────────────────────────────────────────

export type Actor = { kind: "player"; id: string } | { kind: "board" };

export type Command =
  | { type: "player.join"; playerId: string; name: string; color: number }
  | { type: "player.connection"; playerId: string; connected: boolean }
  | { type: "player.leave"; playerId: string }
  | { type: "player.kick"; by: Actor; playerId: string }
  | { type: "profile.update"; playerId: string; name?: string; color?: number }
  | { type: "settings.update"; by: Actor; settings: SettingsPatch }
  | { type: "game.start"; by: Actor }
  | { type: "word.choose"; playerId: string; index: number }
  | { type: "word.pass"; playerId: string }
  | { type: "guess"; playerId: string; text: string }
  | { type: "hint.use"; playerId: string }
  | { type: "cheat.report"; playerId: string }
  | { type: "drawing.vote"; playerId: string; round: number }
  | { type: "tick" };

export interface MachineContext {
  now: number;
  words: readonly Word[];
  timings: Timings;
}

export type Audience = { kind: "all" } | { kind: "player"; id: string };

export interface Outgoing {
  to: Audience;
  msg: GameEventMessage;
}

export interface Transition {
  state: RoomState;
  events: Outgoing[];
  error: { code: ErrorCode; message: string } | null;
  /** El tablero debe vaciarse (nueva ronda, palabra pasada). */
  boardReset: boolean;
  /** Jugadores que dejaron la sala: el motor cierra sus conexiones e invalida sus tokens. */
  removedPlayerIds: string[];
}

const ALL: Audience = { kind: "all" };

function ok(
  state: RoomState,
  extra: Partial<Omit<Transition, "state" | "error">> = {},
): Transition {
  return { state, events: [], error: null, boardReset: false, removedPlayerIds: [], ...extra };
}

function fail(state: RoomState, code: ErrorCode, message: string): Transition {
  return { ...ok(state), error: { code, message } };
}

/** Une transiciones encadenadas conservando eventos y efectos de todas. */
function merge(first: Partial<Transition>, second: Transition): Transition {
  return {
    ...second,
    events: [...(first.events ?? []), ...second.events],
    boardReset: Boolean(first.boardReset) || second.boardReset,
    removedPlayerIds: [...(first.removedPlayerIds ?? []), ...second.removedPlayerIds],
  };
}

// ── Creación y utilidades ───────────────────────────────────────────────────

export function normalizeSettings(settings: Settings): Settings {
  const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, Math.round(value)));
  return {
    ...settings,
    drawSeconds: clamp(settings.drawSeconds, DRAW_SECONDS.min, DRAW_SECONDS.max),
    extraSeconds: clamp(settings.extraSeconds, 0, EXTRA_SECONDS_MAX),
    rounds:
      settings.rounds === null
        ? null
        : clamp(settings.rounds, ROUNDS_LIMITS.min, ROUNDS_LIMITS.max),
  };
}

function freshTeam(): Team {
  return {
    aura: 0,
    maxAura: 0,
    sparks: SPARKS_PER_GAME,
    hintsLeft: HINTS_PER_GAME,
    combo: 0,
    bestCombo: 0,
    solvedCount: 0,
    playedCount: 0,
  };
}

export function createRoomState(code: string, seed: Seed, patch: SettingsPatch = {}): RoomState {
  return {
    code,
    phase: "LOBBY",
    phaseEndsAt: null,
    settings: normalizeSettings({ ...DEFAULT_SETTINGS, ...patch }),
    players: [],
    hostId: null,
    round: null,
    roundsPlayed: 0,
    totalRounds: null,
    team: freshTeam(),
    usedWordIds: [],
    lastDrawerId: null,
    drawerGraceEndsAt: null,
    result: null,
    history: [],
    votes: {},
    joinSeq: 0,
    seed: seed >>> 0,
  };
}

const ACTIVE_ROUND_PHASES: readonly Phase[] = ["ROUND_INTRO", "CHOOSING", "DRAWING"];

function findPlayer(state: RoomState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id);
}

function connectedPlayers(state: RoomState): Player[] {
  return state.players.filter((p) => p.connected);
}

function isActiveDrawer(state: RoomState, playerId: string): boolean {
  return state.round?.drawerId === playerId && ACTIVE_ROUND_PHASES.includes(state.phase);
}

/** ¿Puede este jugador enviar trazos ahora? Lo usa el motor para validar strokes. */
export function canDraw(state: RoomState, playerId: string): boolean {
  return state.phase === "DRAWING" && state.round?.drawerId === playerId;
}

function canManage(state: RoomState, actor: Actor): boolean {
  return actor.kind === "board" || actor.id === state.hostId;
}

/** Próximo instante en que la sala necesita un `tick` (fin de fase o de gracia del dibujante). */
export function nextDeadline(state: RoomState): number | null {
  const deadlines = [state.phaseEndsAt, state.drawerGraceEndsAt].filter(
    (d): d is number => d !== null,
  );
  return deadlines.length > 0 ? Math.min(...deadlines) : null;
}

export function sanitizeName(raw: string, fallbackNumber: number): string {
  const clean = raw
    .normalize("NFC")
    .replace(/[\p{C}]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NAME_LENGTH)
    .trim();
  // Los nombres se ven en la TV de todos: uno ofensivo se reemplaza por el genérico.
  // También con los separadores quitados dentro de cada palabra ("F.U.C.K").
  const squeezed = clean
    .split(" ")
    .map((word) => word.replace(/[^\p{L}\p{N}]+/gu, ""))
    .join(" ");
  if (!clean || isBlockedText(clean) || isBlockedText(squeezed)) {
    return `Jugador ${fallbackNumber}`;
  }
  return clean;
}

function uniqueName(name: string, players: readonly Player[], selfId?: string): string {
  const taken = new Set(
    players.filter((p) => p.id !== selfId).map((p) => p.name.toLocaleLowerCase("es")),
  );
  if (!taken.has(name.toLocaleLowerCase("es"))) return name;
  for (let n = 2; ; n++) {
    const suffix = ` ${n}`;
    const candidate = `${name.slice(0, MAX_NAME_LENGTH - suffix.length).trim()}${suffix}`;
    if (!taken.has(candidate.toLocaleLowerCase("es"))) return candidate;
  }
}

function updatePlayer(state: RoomState, id: string, patch: Partial<Player>): RoomState {
  return { ...state, players: state.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) };
}

function nextHost(players: readonly Player[], excludeId: string): string | null {
  const candidates = players.filter((p) => p.id !== excludeId);
  return (candidates.find((p) => p.connected) ?? candidates[0])?.id ?? null;
}

/** Letras (y números) de la palabra: lo que se oculta con guiones. */
export function letterIndices(text: string): number[] {
  const indices: number[] = [];
  Array.from(text).forEach((char, i) => {
    if (/[\p{L}\p{N}]/u.test(char)) indices.push(i);
  });
  return indices;
}

export function maskWord(text: string, revealed: readonly number[]): string {
  const visible = new Set(revealed);
  return Array.from(text)
    .map((char, i) => (/[\p{L}\p{N}]/u.test(char) && !visible.has(i) ? "_" : char))
    .join("");
}

// ── Transiciones de fase ────────────────────────────────────────────────────

function pickDrawer(state: RoomState, candidates: Player[]): Player {
  return [...candidates].sort(
    (a, b) =>
      a.timesDrawn - b.timesDrawn ||
      Number(a.id === state.lastDrawerId) - Number(b.id === state.lastDrawerId) ||
      a.joinedSeq - b.joinedSeq,
  )[0]!;
}

function enterRoundIntro(state: RoomState, ctx: MachineContext): Transition {
  const connected = connectedPlayers(state);
  if (connected.length < MIN_PLAYERS) {
    return ok(
      {
        ...state,
        phase: "LOBBY",
        phaseEndsAt: null,
        round: null,
        drawerGraceEndsAt: null,
      },
      {
        events: [{ to: ALL, msg: { type: "game.aborted", reason: "not_enough_players" } }],
        boardReset: true,
      },
    );
  }
  const drawer = pickDrawer(state, connected);
  const round: Round = {
    index: state.roundsPlayed,
    drawerId: drawer.id,
    options: [],
    word: null,
    drawMs: 0,
    revealed: [],
    hintsUsed: 0,
    passed: false,
    solvedBy: null,
    points: 0,
    cheatReports: [],
    outcome: null,
    solveMs: null,
  };
  const next = updatePlayer(state, drawer.id, { timesDrawn: drawer.timesDrawn + 1 });
  return ok(
    {
      ...next,
      phase: "ROUND_INTRO",
      phaseEndsAt: ctx.now + ctx.timings.roundIntroMs,
      round,
      lastDrawerId: drawer.id,
      drawerGraceEndsAt: null,
    },
    { boardReset: true },
  );
}

function enterChoosing(state: RoomState, ctx: MachineContext): Transition {
  const difficulties: Difficulty[] = state.settings.mode === "lightning" ? [1, 1, 2] : [1, 2, 3];
  const [options, seed] = pickWordOptions(ctx.words, state.usedWordIds, difficulties, state.seed);
  return ok({
    ...state,
    seed,
    phase: "CHOOSING",
    phaseEndsAt: ctx.now + ctx.timings.choosingMs,
    round: { ...state.round!, options },
  });
}

function drawDurationMs(settings: Settings): number {
  const base = settings.mode === "lightning" ? DRAW_SECONDS.lightning : settings.drawSeconds;
  return (base + settings.extraSeconds) * 1000;
}

function enterDrawing(state: RoomState, ctx: MachineContext, word: Word): Transition {
  const drawMs = drawDurationMs(state.settings);
  return ok(
    {
      ...state,
      phase: "DRAWING",
      phaseEndsAt: ctx.now + drawMs,
      usedWordIds: [...state.usedWordIds, word.id],
      round: { ...state.round!, word, drawMs, revealed: [] },
    },
    { boardReset: true },
  );
}

function enterReveal(state: RoomState, ctx: MachineContext, outcome: RoundOutcome): Transition {
  const round = state.round!;
  const difficulty = round.word?.difficulty ?? 1;
  let team = state.team;
  if (outcome !== "voided") {
    team = {
      ...team,
      playedCount: team.playedCount + 1,
      maxAura: team.maxAura + roundMaxPoints(difficulty),
    };
  }
  if (outcome === "unsolved") {
    team = { ...team, sparks: Math.max(0, team.sparks - 1), combo: 0 };
  }
  const record: RoundRecord | null = round.word && {
    index: round.index,
    drawerId: round.drawerId,
    word: round.word.text,
    category: round.word.category,
    difficulty: round.word.difficulty,
    outcome,
    solvedBy: round.solvedBy,
    solveMs: round.solveMs,
    points: round.points,
    hintsUsed: round.hintsUsed,
    passed: round.passed,
  };
  return ok(
    {
      ...state,
      phase: "REVEAL",
      phaseEndsAt: ctx.now + ctx.timings.revealMs,
      round: { ...round, outcome },
      team,
      roundsPlayed: state.roundsPlayed + 1,
      drawerGraceEndsAt: null,
      history: record ? [...state.history, record] : state.history,
    },
    {
      events: [
        {
          to: ALL,
          msg: {
            type: "round.ended",
            outcome,
            word: round.word?.text ?? null,
            points: round.points,
            drawerId: round.drawerId,
            solvedBy: round.solvedBy,
          },
        },
      ],
    },
  );
}

function endGame(state: RoomState): Transition {
  const { team, settings } = state;
  const result: GameResult = {
    mode: settings.mode,
    aura: team.aura,
    maxAura: team.maxAura,
    stars: settings.mode === "marathon" ? null : starsFor(team.aura, team.maxAura),
    solvedCount: team.solvedCount,
    playedCount: team.playedCount,
    bestCombo: team.bestCombo,
    roundsPlayed: state.roundsPlayed,
    rounds: state.history,
  };
  return ok(
    { ...state, phase: "RESULTS", phaseEndsAt: null, round: null, result, votes: {} },
    { events: [{ to: ALL, msg: { type: "game.ended", result } }] },
  );
}

function afterReveal(state: RoomState, ctx: MachineContext): Transition {
  const marathonOver = state.settings.mode === "marathon" && state.team.sparks === 0;
  const roundsOver = state.totalRounds !== null && state.roundsPlayed >= state.totalRounds;
  return marathonOver || roundsOver ? endGame(state) : enterRoundIntro(state, ctx);
}

function restartRound(
  state: RoomState,
  ctx: MachineContext,
  reason: "drawer_left" | "drawer_disconnected",
): Transition {
  return merge(
    { events: [{ to: ALL, msg: { type: "round.restarted", reason } }] },
    enterRoundIntro({ ...state, round: null, drawerGraceEndsAt: null }, ctx),
  );
}

function solveRound(state: RoomState, ctx: MachineContext, solverId: string, text: string) {
  const round = state.round!;
  const remainingMs = Math.max(0, (state.phaseEndsAt ?? ctx.now) - ctx.now);
  const points = scoreSolvedRound({
    difficulty: round.word!.difficulty,
    remainingMs,
    totalMs: round.drawMs,
    combo: state.team.combo,
    hintsUsed: round.hintsUsed,
    passed: round.passed,
  });
  const combo = state.team.combo + 1;
  const next: RoomState = {
    ...state,
    round: {
      ...round,
      solvedBy: solverId,
      points,
      solveMs: Math.max(0, round.drawMs - remainingMs),
    },
    team: {
      ...state.team,
      aura: state.team.aura + points,
      combo,
      bestCombo: Math.max(state.team.bestCombo, combo),
      solvedCount: state.team.solvedCount + 1,
    },
  };
  return merge(
    {
      events: [{ to: ALL, msg: { type: "guess.solved", playerId: solverId, word: text, points } }],
    },
    enterReveal(next, ctx, "solved"),
  );
}

function removePlayer(
  state: RoomState,
  ctx: MachineContext,
  playerId: string,
  kicked: boolean,
): Transition {
  const wasActiveDrawer = isActiveDrawer(state, playerId);
  const next: RoomState = {
    ...state,
    players: state.players.filter((p) => p.id !== playerId),
    hostId: state.hostId === playerId ? nextHost(state.players, playerId) : state.hostId,
  };
  const events: Outgoing[] = [
    ...(kicked
      ? [{ to: { kind: "player", id: playerId } as Audience, msg: { type: "kicked" } as const }]
      : []),
    { to: ALL, msg: { type: "player.left", playerId, kicked } },
  ];
  const base = { events, removedPlayerIds: [playerId] };
  return wasActiveDrawer
    ? merge(base, restartRound(next, ctx, "drawer_left"))
    : merge(base, ok(next));
}

// ── Reductor ────────────────────────────────────────────────────────────────

export function reduce(state: RoomState, command: Command, ctx: MachineContext): Transition {
  switch (command.type) {
    case "player.join": {
      if (findPlayer(state, command.playerId))
        return fail(state, "invalid_message", "Jugador duplicado");
      if (state.players.length >= MAX_PLAYERS)
        return fail(state, "room_full", "La sala está llena");
      const name = uniqueName(sanitizeName(command.name, state.joinSeq + 1), state.players);
      const player: Player = {
        id: command.playerId,
        name,
        color: command.color,
        connected: true,
        joinedSeq: state.joinSeq,
        timesDrawn: 0,
      };
      return ok(
        {
          ...state,
          players: [...state.players, player],
          joinSeq: state.joinSeq + 1,
          hostId: state.hostId ?? player.id,
        },
        { events: [{ to: ALL, msg: { type: "player.joined", playerId: player.id } }] },
      );
    }

    case "player.connection": {
      const player = findPlayer(state, command.playerId);
      if (!player) return fail(state, "unknown_player", "Jugador desconocido");
      if (player.connected === command.connected) return ok(state);
      let next = updatePlayer(state, player.id, { connected: command.connected });
      if (!command.connected) {
        if (next.hostId === player.id) {
          const candidate = next.players.find((p) => p.id !== player.id && p.connected);
          if (candidate) next = { ...next, hostId: candidate.id };
        }
        if (isActiveDrawer(next, player.id)) {
          next = { ...next, drawerGraceEndsAt: ctx.now + ctx.timings.drawerGraceMs };
        }
      } else {
        if (isActiveDrawer(next, player.id)) next = { ...next, drawerGraceEndsAt: null };
        if (next.hostId === null) next = { ...next, hostId: player.id };
      }
      return ok(next);
    }

    case "player.leave": {
      if (!findPlayer(state, command.playerId))
        return fail(state, "unknown_player", "Jugador desconocido");
      return removePlayer(state, ctx, command.playerId, false);
    }

    case "player.kick": {
      if (!canManage(state, command.by))
        return fail(state, "not_host", "Solo el anfitrión puede expulsar");
      if (command.by.kind === "player" && command.by.id === command.playerId) {
        return fail(state, "cannot_kick_self", "No podés expulsarte a vos mismo");
      }
      if (!findPlayer(state, command.playerId))
        return fail(state, "unknown_player", "Jugador desconocido");
      return removePlayer(state, ctx, command.playerId, true);
    }

    case "profile.update": {
      const player = findPlayer(state, command.playerId);
      if (!player) return fail(state, "unknown_player", "Jugador desconocido");
      const name =
        command.name === undefined
          ? player.name
          : uniqueName(sanitizeName(command.name, player.joinedSeq + 1), state.players, player.id);
      return ok(updatePlayer(state, player.id, { name, color: command.color ?? player.color }));
    }

    case "settings.update": {
      if (!canManage(state, command.by))
        return fail(state, "not_host", "Solo el anfitrión cambia ajustes");
      if (state.phase !== "LOBBY" && state.phase !== "RESULTS") {
        return fail(state, "bad_phase", "Los ajustes se cambian antes de empezar");
      }
      return ok({
        ...state,
        settings: normalizeSettings({ ...state.settings, ...command.settings }),
      });
    }

    case "game.start": {
      if (!canManage(state, command.by)) return fail(state, "not_host", "Solo el anfitrión inicia");
      if (state.phase !== "LOBBY" && state.phase !== "RESULTS") {
        return fail(state, "bad_phase", "La partida ya está en curso");
      }
      const connected = connectedPlayers(state).length;
      if (connected < MIN_PLAYERS) {
        return fail(state, "not_enough_players", `Se necesitan al menos ${MIN_PLAYERS} jugadores`);
      }
      const totalRounds =
        state.settings.mode === "marathon"
          ? null
          : (state.settings.rounds ?? Math.max(MIN_AUTO_ROUNDS, ROUNDS_PER_PLAYER * connected));
      return enterRoundIntro(
        {
          ...state,
          team: freshTeam(),
          roundsPlayed: 0,
          totalRounds,
          result: null,
          round: null,
          lastDrawerId: null,
          history: [],
          votes: {},
          players: state.players.map((p) => ({ ...p, timesDrawn: 0 })),
        },
        ctx,
      );
    }

    case "word.choose": {
      if (state.phase !== "CHOOSING") return fail(state, "bad_phase", "No es momento de elegir");
      const round = state.round!;
      if (round.drawerId !== command.playerId)
        return fail(state, "not_drawer", "No te toca dibujar");
      const word = round.options[command.index];
      if (!word) return fail(state, "bad_choice", "Opción inválida");
      return enterDrawing(state, ctx, word);
    }

    case "word.pass": {
      if (state.phase !== "DRAWING") return fail(state, "bad_phase", "No es momento de pasar");
      const round = state.round!;
      if (round.drawerId !== command.playerId)
        return fail(state, "not_drawer", "No te toca dibujar");
      if (round.passed) return fail(state, "already_passed", "Ya pasaste en esta ronda");
      const [word, seed] = pickReplacement(ctx.words, state.usedWordIds, round.word!, state.seed);
      return ok(
        {
          ...state,
          seed,
          usedWordIds: [...state.usedWordIds, word.id],
          round: { ...round, word, passed: true, revealed: [] },
        },
        { events: [{ to: ALL, msg: { type: "word.passed" } }], boardReset: true },
      );
    }

    case "guess": {
      if (state.phase !== "DRAWING") return fail(state, "bad_phase", "No es momento de adivinar");
      const player = findPlayer(state, command.playerId);
      if (!player) return fail(state, "unknown_player", "Jugador desconocido");
      const round = state.round!;
      if (round.drawerId === player.id) return fail(state, "is_drawer", "Quien dibuja no adivina");
      const text = command.text.trim();
      if (!text) return fail(state, "invalid_message", "Intento vacío");
      const word = round.word!;
      const verdict = judgeGuess(text, [word.text, ...(word.synonyms ?? [])]);
      if (verdict === "correct") return solveRound(state, ctx, player.id, word.text);
      if (isBlockedText(text)) {
        return fail(state, "guess_blocked", "Ese intento no se puede mostrar");
      }
      return ok(state, {
        events: [
          {
            to: ALL,
            msg: { type: "guess.feed", playerId: player.id, text, near: verdict === "near" },
          },
        ],
      });
    }

    case "hint.use": {
      if (state.phase !== "DRAWING") return fail(state, "bad_phase", "No hay ronda en curso");
      const player = findPlayer(state, command.playerId);
      if (!player) return fail(state, "unknown_player", "Jugador desconocido");
      const round = state.round!;
      if (round.drawerId === player.id)
        return fail(state, "is_drawer", "Quien dibuja no pide pistas");
      if (state.team.hintsLeft <= 0) return fail(state, "no_hints", "No quedan pistas");
      const letters = letterIndices(round.word!.text);
      const hidden = letters.filter((i) => !round.revealed.includes(i));
      if (hidden.length <= 1)
        return fail(state, "no_letters_left", "No quedan letras para revelar");
      let seed = state.seed;
      let index: number;
      if (round.revealed.length === 0) {
        index = letters[0]!;
      } else {
        const [pick, next] = randomInt(seed, hidden.length);
        index = hidden[pick]!;
        seed = next;
      }
      const revealed = [...round.revealed, index];
      const hintsLeft = state.team.hintsLeft - 1;
      return ok(
        {
          ...state,
          seed,
          round: { ...round, revealed, hintsUsed: round.hintsUsed + 1 },
          team: { ...state.team, hintsLeft },
        },
        {
          events: [
            {
              to: ALL,
              msg: { type: "hint.revealed", mask: maskWord(round.word!.text, revealed), hintsLeft },
            },
          ],
        },
      );
    }

    case "cheat.report": {
      if (state.phase !== "DRAWING") return fail(state, "bad_phase", "No hay ronda en curso");
      const player = findPlayer(state, command.playerId);
      if (!player?.connected) return fail(state, "unknown_player", "Jugador desconocido");
      const round = state.round!;
      if (round.drawerId === player.id) return fail(state, "is_drawer", "No podés reportarte");
      if (round.cheatReports.includes(player.id)) {
        return fail(state, "already_reported", "Ya reportaste esta ronda");
      }
      const cheatReports = [...round.cheatReports, player.id];
      const guessers = connectedPlayers(state).filter((p) => p.id !== round.drawerId).length;
      const needed = Math.max(1, Math.ceil(guessers / 2));
      const next = { ...state, round: { ...round, cheatReports } };
      const reported: Partial<Transition> = {
        events: [{ to: ALL, msg: { type: "cheat.reported", count: cheatReports.length, needed } }],
      };
      return cheatReports.length >= needed
        ? merge(reported, enterReveal(next, ctx, "voided"))
        : merge(reported, ok(next));
    }

    case "drawing.vote": {
      if (state.phase !== "RESULTS") return fail(state, "bad_phase", "Se vota al final");
      if (!findPlayer(state, command.playerId))
        return fail(state, "unknown_player", "Jugador desconocido");
      const record = state.history.find((r) => r.index === command.round);
      if (!record || record.outcome === "voided") {
        return fail(state, "bad_vote", "Esa ronda no tiene dibujo para votar");
      }
      if (state.votes[command.playerId] === command.round) return ok(state);
      return ok({ ...state, votes: { ...state.votes, [command.playerId]: command.round } });
    }

    case "tick": {
      let next = state;
      if (next.drawerGraceEndsAt !== null && ctx.now >= next.drawerGraceEndsAt) {
        const drawer = next.round ? findPlayer(next, next.round.drawerId) : undefined;
        if (drawer && !drawer.connected) return restartRound(next, ctx, "drawer_disconnected");
        next = { ...next, drawerGraceEndsAt: null };
      }
      if (next.phaseEndsAt === null || ctx.now < next.phaseEndsAt) return ok(next);
      switch (next.phase) {
        case "ROUND_INTRO":
          return enterChoosing(next, ctx);
        case "CHOOSING": {
          const options = next.round!.options;
          const [index, seed] = randomInt(next.seed, options.length);
          return enterDrawing({ ...next, seed }, ctx, options[index]!);
        }
        case "DRAWING":
          return enterReveal(next, ctx, "unsolved");
        case "REVEAL":
          return afterReveal(next, ctx);
        default:
          return ok(next);
      }
    }
  }
}

// ── Vista redactada ─────────────────────────────────────────────────────────

export type Viewer = { kind: "board" } | { kind: "player"; id: string };

/**
 * Lo que ve cada cliente. La palabra solo la ve quien dibuja (durante DRAWING) y
 * todos en REVEAL; las opciones, solo quien dibuja en CHOOSING. La TV (board) es
 * pública: nunca recibe la palabra antes de la revelación.
 */
export function viewFor(state: RoomState, viewer: Viewer, now: number): RoomView {
  const viewerId = viewer.kind === "player" ? viewer.id : null;
  const round = state.round;
  const isDrawer = round !== null && viewerId === round.drawerId;
  const word = round?.word ?? null;
  const inPlay = state.phase === "DRAWING" || state.phase === "REVEAL";

  return {
    code: state.code,
    phase: state.phase,
    phaseEndsAt: state.phaseEndsAt,
    serverNow: now,
    settings: state.settings,
    hostId: state.hostId,
    you: viewerId,
    role: viewer.kind === "board" ? "board" : isDrawer ? "drawer" : "guesser",
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      connected: p.connected,
      isHost: p.id === state.hostId,
      timesDrawn: p.timesDrawn,
    })),
    round: round && {
      index: round.index,
      drawerId: round.drawerId,
      category: inPlay && word ? word.category : null,
      difficulty: inPlay && word ? word.difficulty : null,
      mask:
        inPlay && word
          ? state.phase === "REVEAL"
            ? word.text
            : maskWord(word.text, round.revealed)
          : null,
      word:
        word && (state.phase === "REVEAL" || (state.phase === "DRAWING" && isDrawer))
          ? word.text
          : null,
      options:
        state.phase === "CHOOSING" && isDrawer
          ? round.options.map(({ id, text, category, difficulty }) => ({
              id,
              text,
              category,
              difficulty,
            }))
          : null,
      hintsUsed: round.hintsUsed,
      passed: round.passed,
      solvedBy: round.solvedBy,
      outcome: round.outcome,
      points: round.points,
      cheatReports: round.cheatReports.length,
    },
    team: {
      ...state.team,
      stars:
        state.settings.mode === "marathon" ? null : starsFor(state.team.aura, state.team.maxAura),
    },
    roundsPlayed: state.roundsPlayed,
    totalRounds: state.totalRounds,
    result: state.result,
    votes: voteTally(state.votes),
    yourVote: viewerId !== null ? (state.votes[viewerId] ?? null) : null,
  };
}

/** Votos por ronda, de la más votada a la menos. */
export function voteTally(
  votes: Readonly<Record<string, number>>,
): { round: number; count: number }[] {
  const counts = new Map<number, number>();
  for (const round of Object.values(votes)) counts.set(round, (counts.get(round) ?? 0) + 1);
  return [...counts]
    .map(([round, count]) => ({ round, count }))
    .sort((a, b) => b.count - a.count || a.round - b.round);
}
