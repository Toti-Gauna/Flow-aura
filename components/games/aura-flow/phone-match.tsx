"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import type {
  AuraFlowClient,
  AuraFlowClientState,
  FeedEntry,
} from "@/lib/games/aura-flow/client/session";
import { MAX_GUESS_LENGTH } from "@/lib/games/aura-flow/constants";
import type { RoomView } from "@/lib/games/aura-flow/protocol";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { AuraOrb } from "./aura-orb";
import { BoardCanvas } from "./board-canvas";
import { DrawPad } from "./draw-pad";
import { AuraMeter, GuessFeed, HintTokens, revealMessage, Sparks } from "./game-pieces";
import { LeaveButton } from "./leave-button";
import { MatchStatus } from "./match-status";
import { PlayerRoster } from "./player-roster";
import { PhoneResults } from "./results";
import { SoundToggle, useGameSounds } from "./sound";
import { useCountdown } from "./use-aura-flow";
import { WordMask } from "./word-mask";

const copy = defineCopy({
  es: {
    roundDrawing: "El dibujo de la ronda",
    wordWas: "La palabra era",
    choosing: (name: string) => `${name} está eligiendo la palabra…`,
    yourTurn: "Te toca dibujar",
    pickWord: "Elegí una palabra",
    autoPick: (seconds: number) => `Si no elegís en ${seconds} s, va una al azar.`,
    noLetters: "Sin letras ni números en el dibujo. Más difícil, más Aura.",
    difficulty: ["Fácil", "Media", "Difícil"] as readonly string[],
    difficultyLabel: (label: string) => `Dificultad ${label}`,
    passConfirm: "¿Pasar? −50 %",
    pass: "Pasar",
    draws: (name: string) => `Dibuja ${name}`,
    secondsLeft: (seconds: number) => `Quedan ${seconds} segundos`,
    drawingOf: (name: string | null) => `Lo que dibuja ${name ?? "quien dibuja"}`,
    yourGuess: "Tu intento",
    placeholder: "¿Qué es?",
    guess: "Probar",
    hint: "Pedir pista",
    report: "Reportar trampa",
    reportQuestion: "¿Está escribiendo letras o números? La ronda se anula sin penalidad.",
    no: "No",
    reportConfirm: "Reportar",
  },
  en: {
    roundDrawing: "This round's drawing",
    wordWas: "The word was",
    choosing: (name: string) => `${name} is choosing the word…`,
    yourTurn: "Your turn to draw",
    pickWord: "Pick a word",
    autoPick: (seconds: number) => `If you don't pick in ${seconds} s, one is chosen at random.`,
    noLetters: "No letters or numbers in the drawing. Harder words, more Aura.",
    difficulty: ["Easy", "Medium", "Hard"],
    difficultyLabel: (label: string) => `${label} difficulty`,
    passConfirm: "Pass? −50 %",
    pass: "Pass",
    draws: (name: string) => `${name} is drawing`,
    secondsLeft: (seconds: number) => `${seconds} seconds left`,
    drawingOf: (name: string | null) => (name ? `What ${name} is drawing` : "The drawing"),
    yourGuess: "Your guess",
    placeholder: "What is it?",
    guess: "Guess",
    hint: "Get a hint",
    report: "Report cheating",
    reportQuestion: "Are they writing letters or numbers? The round is voided with no penalty.",
    no: "No",
    reportConfirm: "Report",
  },
});

/** El celular durante la partida: cambia según la fase y el rol de la ronda. */
export function PhoneMatch({
  client,
  view,
  feed,
  drawings,
  error,
}: {
  client: AuraFlowClient;
  view: RoomView;
  feed: readonly FeedEntry[];
  drawings: AuraFlowClientState["drawings"];
  error: string | null;
}) {
  const secondsLeft = useCountdown(client, view.phaseEndsAt);
  useMatchHaptics(client, view.you);
  useGameSounds(client, view, secondsLeft);
  const me = view.players.find((player) => player.id === view.you);
  const round = view.round;
  const drawer = view.players.find((player) => player.id === round?.drawerId) ?? null;
  const locale = useLocale();
  const t = copy[locale];

  if (view.phase === "DRAWING" && view.role === "drawer") {
    return (
      <DrawPad
        model={client.board}
        send={(message) => client.send(message)}
        word={round?.word ?? null}
        secondsLeft={secondsLeft}
        initialColor={me?.color ?? 0}
        actions={
          <>
            <SoundToggle className="min-h-11 min-w-11" />
            <PassButton client={client} passed={round?.passed ?? false} />
          </>
        }
      />
    );
  }

  if (view.phase === "CHOOSING" && view.role === "drawer" && round?.options) {
    return (
      <WordChoice
        options={round.options}
        secondsLeft={secondsLeft}
        onChoose={(index) => client.send({ type: "word.choose", index })}
      />
    );
  }

  if (view.phase === "DRAWING") {
    return (
      <GuessPanel client={client} view={view} feed={feed} error={error} secondsLeft={secondsLeft} />
    );
  }

  if (view.phase === "REVEAL" && round) {
    const message = revealMessage(view, locale);
    return (
      <div className="flex w-full flex-col items-center gap-6 text-center">
        <BoardCanvas
          model={client.board}
          variant="preview"
          role="img"
          aria-label={t.roundDrawing}
          className="w-full"
        />
        <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">{t.wordWas}</p>
        <p className="font-display text-headline font-semibold" data-testid="phone-word">
          {round.word}
        </p>
        <div
          className={cn(
            "flex w-full animate-fade-up flex-col gap-1 rounded-xl border p-4",
            round.outcome === "solved"
              ? "border-success/40 bg-success/10"
              : "border-white/10 bg-surface-1",
          )}
        >
          <p className="font-display text-title font-semibold">{message.title}</p>
          <p className="text-body text-text-secondary">{message.detail}</p>
        </div>
        <AuraMeter team={view.team} className="w-full" />
      </div>
    );
  }

  if (view.phase === "RESULTS") {
    return <PhoneResults client={client} view={view} drawings={drawings} />;
  }

  // Presentación de la ronda o elección de palabra de otra persona.
  return (
    <div className="flex w-full flex-col items-center gap-10">
      <MatchStatus view={view} secondsLeft={secondsLeft} />
      {view.phase === "CHOOSING" && drawer ? (
        <p className="animate-fade-up text-lead text-text-secondary">{t.choosing(drawer.name)}</p>
      ) : null}
      <PlayerRoster players={view.players} youId={view.you} size="sm" />
      <LeaveButton client={client} />
    </div>
  );
}

// ── Quien dibuja ────────────────────────────────────────────────────────────

function WordChoice({
  options,
  secondsLeft,
  onChoose,
}: {
  options: NonNullable<NonNullable<RoomView["round"]>["options"]>;
  secondsLeft: number | null;
  onChoose: (index: number) => void;
}) {
  const t = copy[useLocale()];
  return (
    <section
      aria-labelledby="choose-title"
      className="flex w-full flex-col items-center gap-6 text-center"
    >
      <div className="flex flex-col items-center gap-2">
        <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">{t.yourTurn}</p>
        <h1 id="choose-title" className="font-display text-headline font-semibold">
          {t.pickWord}
        </h1>
        <p className="text-body text-text-secondary">
          {secondsLeft !== null ? t.autoPick(secondsLeft) : ""}
        </p>
      </div>
      <div className="flex w-full flex-col gap-3">
        {options.map((option, index) => (
          <button
            key={option.id}
            type="button"
            onClick={() => onChoose(index)}
            className={cn(
              "flex min-h-20 animate-fade-up items-center justify-between gap-4 rounded-2xl border border-white/10 bg-surface-1 px-5 text-left",
              "transition-[transform,background-color] duration-(--duration-fast) hover:bg-surface-2 active:scale-[0.98]",
            )}
            style={{ animationDelay: `${index * 70}ms` }}
          >
            <span className="flex flex-col">
              <span className="font-display text-title font-semibold">{option.text}</span>
              <span className="text-caption text-text-secondary">{option.category}</span>
            </span>
            <Difficulty level={option.difficulty} />
          </button>
        ))}
      </div>
      <p className="text-caption text-text-secondary">{t.noLetters}</p>
    </section>
  );
}

function Difficulty({ level }: { level: 1 | 2 | 3 }) {
  const t = copy[useLocale()];
  const label = t.difficulty[level - 1] ?? "";
  return (
    <span className="flex shrink-0 flex-col items-end gap-1">
      <span className="sr-only">{t.difficultyLabel(label)}</span>
      <span aria-hidden className="flex gap-1">
        {[1, 2, 3].map((dot) => (
          <span
            key={dot}
            className={cn("size-2.5 rounded-full", dot <= level ? "bg-aura" : "bg-white/12")}
          />
        ))}
      </span>
      <span aria-hidden className="text-caption text-text-secondary">
        {label}
      </span>
    </span>
  );
}

/** Pasar la palabra: una vez por ronda, con confirmación (cuesta la mitad del puntaje). */
function PassButton({ client, passed }: { client: AuraFlowClient; passed: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const t = copy[useLocale()];
  if (passed) return null;
  return confirming ? (
    <button
      type="button"
      onClick={() => {
        client.send({ type: "word.pass" });
        setConfirming(false);
      }}
      onBlur={() => setConfirming(false)}
      className="min-h-11 animate-fade-up rounded-lg bg-warning px-3 text-body font-semibold text-bg"
    >
      {t.passConfirm}
    </button>
  ) : (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="min-h-11 rounded-lg border border-white/10 bg-surface-2 px-3 text-body text-text-secondary"
    >
      {t.pass}
    </button>
  );
}

// ── Quienes adivinan ────────────────────────────────────────────────────────

function GuessPanel({
  client,
  view,
  feed,
  error,
  secondsLeft,
}: {
  client: AuraFlowClient;
  view: RoomView;
  feed: readonly FeedEntry[];
  error: string | null;
  secondsLeft: number | null;
}) {
  const [text, setText] = useState("");
  const [reporting, setReporting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const round = view.round;
  const drawer = view.players.find((player) => player.id === round?.drawerId);
  const t = copy[useLocale()];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const guess = text.trim();
    if (!guess) return;
    client.send({ type: "guess", text: guess });
    setText("");
    inputRef.current?.focus();
  };

  return (
    <div className="flex w-full flex-col gap-4">
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {drawer ? (
            <AuraOrb name={drawer.name} color={drawer.color} size="sm" showName={false} />
          ) : null}
          <div className="min-w-0">
            <p className="truncate text-body font-semibold">{t.draws(drawer?.name ?? "…")}</p>
            <p className="text-caption text-text-secondary">{round?.category ?? ""}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <SoundToggle className="min-h-11 min-w-11" />
          <p
            className={cn(
              "font-display text-title font-semibold tabular-nums",
              secondsLeft !== null && secondsLeft <= 10 && "text-danger",
            )}
            aria-label={secondsLeft !== null ? t.secondsLeft(secondsLeft) : undefined}
          >
            {secondsLeft ?? ""}
          </p>
        </div>
      </header>

      <BoardCanvas
        model={client.board}
        variant="preview"
        role="img"
        aria-label={t.drawingOf(drawer?.name ?? null)}
        className="w-full"
      />
      <WordMask text={round?.mask ?? ""} data-testid="phone-word" />

      <form onSubmit={submit} className="flex gap-2">
        <label htmlFor="guess" className="sr-only">
          {t.yourGuess}
        </label>
        <input
          ref={inputRef}
          id="guess"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_GUESS_LENGTH}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="send"
          placeholder={t.placeholder}
          className="min-h-14 min-w-0 flex-1 rounded-xl border border-white/12 bg-surface-1 px-4 text-lead outline-none focus:border-brand-violet focus:shadow-glow-md"
        />
        <Button type="submit" variant="primary" disabled={!text.trim()}>
          {t.guess}
        </Button>
      </form>
      {error ? (
        <p role="alert" className="text-body text-danger">
          {error}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <Button
          variant="secondary"
          disabled={view.team.hintsLeft === 0}
          onClick={() => client.send({ type: "hint.use" })}
        >
          {t.hint} <HintTokens left={view.team.hintsLeft} />
        </Button>
        <Sparks count={view.team.sparks} className="text-lead" />
      </div>

      <GuessFeed feed={feed} players={view.players} drawerId={round?.drawerId ?? null} limit={4} />

      {reporting ? (
        <div
          role="group"
          aria-label={t.report}
          className="flex animate-fade-up items-center justify-between gap-3 rounded-xl border border-danger/30 p-3"
        >
          <p className="text-body">{t.reportQuestion}</p>
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" onClick={() => setReporting(false)}>
              {t.no}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                client.send({ type: "cheat.report" });
                setReporting(false);
              }}
            >
              {t.reportConfirm}
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="ghost" className="self-center" onClick={() => setReporting(true)}>
          {t.report}
        </Button>
      )}
    </div>
  );
}

// ── Comunes ─────────────────────────────────────────────────────────────────

/**
 * Vibración sutil (si el celular la soporta): al acertar, al agotar el tiempo, al fin de la
 * partida y un toque mínimo a quien estuvo "¡Casi!".
 */
function useMatchHaptics(client: AuraFlowClient, you: string | null): void {
  useEffect(
    () =>
      client.onEvent((event) => {
        if (!("vibrate" in navigator)) return;
        if (event.type === "guess.solved") navigator.vibrate([30, 40, 60]);
        else if (event.type === "round.ended" && event.outcome === "unsolved")
          navigator.vibrate(120);
        else if (event.type === "guess.feed" && event.near && event.playerId === you)
          navigator.vibrate(15);
        else if (event.type === "game.ended") navigator.vibrate([40, 60, 40, 60, 120]);
      }),
    [client, you],
  );
}
