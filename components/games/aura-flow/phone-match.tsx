"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import type { AuraFlowClient, FeedEntry } from "@/lib/games/aura-flow/client/session";
import { MAX_GUESS_LENGTH } from "@/lib/games/aura-flow/constants";
import type { RoomView } from "@/lib/games/aura-flow/protocol";
import { cn } from "@/lib/utils/cn";

import { AuraOrb } from "./aura-orb";
import { BoardCanvas } from "./board-canvas";
import { Button } from "./button";
import { DrawPad } from "./draw-pad";
import {
  AuraMeter,
  GuessFeed,
  HintTokens,
  ResultsSummary,
  revealMessage,
  Sparks,
} from "./game-pieces";
import { MatchStatus } from "./match-status";
import { PlayerRoster } from "./player-roster";
import { SoundToggle, useGameSounds } from "./sound";
import { useCountdown } from "./use-aura-flow";
import { WordMask } from "./word-mask";

/** El celular durante la partida: cambia según la fase y el rol de la ronda. */
export function PhoneMatch({
  client,
  view,
  feed,
  error,
}: {
  client: AuraFlowClient;
  view: RoomView;
  feed: readonly FeedEntry[];
  error: string | null;
}) {
  const secondsLeft = useCountdown(client, view.phaseEndsAt);
  useMatchHaptics(client, view.you);
  useGameSounds(client, view, secondsLeft);
  const me = view.players.find((player) => player.id === view.you);
  const round = view.round;
  const drawer = view.players.find((player) => player.id === round?.drawerId) ?? null;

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
    const message = revealMessage(view);
    return (
      <div className="flex w-full flex-col items-center gap-6 text-center">
        <BoardCanvas
          model={client.board}
          variant="preview"
          role="img"
          aria-label="El dibujo de la ronda"
          className="w-full"
        />
        <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">
          La palabra era
        </p>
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
    const isHost = view.you !== null && view.you === view.hostId;
    return (
      <div className="flex w-full flex-col items-center gap-10">
        <ResultsSummary view={view} />
        {isHost ? (
          <Button variant="primary" size="lg" onClick={() => client.startGame()}>
            Revancha
          </Button>
        ) : (
          <p className="text-body text-text-secondary">
            La TV o el anfitrión pueden pedir revancha.
          </p>
        )}
        <PlayerRoster players={view.players} youId={view.you} size="sm" />
        <LeaveButton client={client} />
      </div>
    );
  }

  // Presentación de la ronda o elección de palabra de otra persona.
  return (
    <div className="flex w-full flex-col items-center gap-10">
      <MatchStatus view={view} secondsLeft={secondsLeft} />
      {view.phase === "CHOOSING" && drawer ? (
        <p className="animate-fade-up text-lead text-text-secondary">
          {drawer.name} está eligiendo la palabra…
        </p>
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
  return (
    <section
      aria-labelledby="choose-title"
      className="flex w-full flex-col items-center gap-6 text-center"
    >
      <div className="flex flex-col items-center gap-2">
        <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">
          Te toca dibujar
        </p>
        <h1 id="choose-title" className="font-display text-headline font-semibold">
          Elegí una palabra
        </h1>
        <p className="text-body text-text-secondary">
          {secondsLeft !== null ? `Si no elegís en ${secondsLeft} s, va una al azar.` : ""}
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
      <p className="text-caption text-text-secondary">
        Sin letras ni números en el dibujo. Más difícil, más Aura.
      </p>
    </section>
  );
}

function Difficulty({ level }: { level: 1 | 2 | 3 }) {
  const label = ["Fácil", "Media", "Difícil"][level - 1]!;
  return (
    <span className="flex shrink-0 flex-col items-end gap-1" aria-label={`Dificultad ${label}`}>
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
      ¿Pasar? −50 %
    </button>
  ) : (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="min-h-11 rounded-lg border border-white/10 bg-surface-2 px-3 text-body text-text-secondary"
    >
      Pasar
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
            <p className="truncate text-body font-semibold">Dibuja {drawer?.name ?? "…"}</p>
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
            aria-label={secondsLeft !== null ? `Quedan ${secondsLeft} segundos` : undefined}
          >
            {secondsLeft ?? ""}
          </p>
        </div>
      </header>

      <BoardCanvas
        model={client.board}
        variant="preview"
        role="img"
        aria-label={`Lo que dibuja ${drawer?.name ?? "quien dibuja"}`}
        className="w-full"
      />
      <WordMask text={round?.mask ?? ""} data-testid="phone-word" />

      <form onSubmit={submit} className="flex gap-2">
        <label htmlFor="guess" className="sr-only">
          Tu intento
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
          placeholder="¿Qué es?"
          className="min-h-14 min-w-0 flex-1 rounded-xl border border-white/12 bg-surface-1 px-4 text-lead outline-none focus:border-brand-violet focus:shadow-glow-md"
        />
        <Button type="submit" variant="primary" disabled={!text.trim()}>
          Probar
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
          Pedir pista <HintTokens left={view.team.hintsLeft} />
        </Button>
        <Sparks count={view.team.sparks} className="text-lead" />
      </div>

      <GuessFeed feed={feed} players={view.players} drawerId={round?.drawerId ?? null} limit={4} />

      {reporting ? (
        <div
          role="group"
          aria-label="Reportar trampa"
          className="flex animate-fade-up items-center justify-between gap-3 rounded-xl border border-danger/30 p-3"
        >
          <p className="text-body">
            ¿Está escribiendo letras o números? La ronda se anula sin penalidad.
          </p>
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" onClick={() => setReporting(false)}>
              No
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                client.send({ type: "cheat.report" });
                setReporting(false);
              }}
            >
              Reportar
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="ghost" className="self-center" onClick={() => setReporting(true)}>
          Reportar trampa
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

/** Salir pide confirmación: es definitivo (el lugar en la sala se libera). */
export function LeaveButton({ client }: { client: AuraFlowClient }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button variant="ghost" className="self-center" onClick={() => setConfirming(true)}>
        Salir de la sala
      </Button>
    );
  }
  return (
    <div
      role="group"
      aria-label="Confirmar salida"
      className="flex animate-fade-up items-center justify-center gap-3"
    >
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        Quedarme
      </Button>
      <Button variant="danger" onClick={() => client.leave()}>
        Salir
      </Button>
    </div>
  );
}
