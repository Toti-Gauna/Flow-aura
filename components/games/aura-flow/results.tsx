"use client";

import { useEffect, useState } from "react";

import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { hashString } from "@/lib/content/mock/random";
import { galleryId, isSaved, saveToGallery } from "@/lib/games/aura-flow/client/gallery";
import type { AuraFlowClientState, AuraFlowClient } from "@/lib/games/aura-flow/client/session";
import { createBrowserStore } from "@/lib/games/aura-flow/client/storage";
import { xpPreview } from "@/lib/games/aura-flow/meta/xp";
import type { GameResult, RoomView, Stroke } from "@/lib/games/aura-flow/protocol";
import {
  bestDrawingRound,
  fastestRound,
  formatSeconds,
  votableRounds,
} from "@/lib/games/aura-flow/results";
import { track } from "@/lib/gamification/store";
import { defineCopy } from "@/lib/i18n/copy";
import { useActiveProfile } from "@/lib/profiles";
import { creditXp, useProfileXp } from "@/lib/profiles/xp";
import { cn } from "@/lib/utils/cn";

import { DrawingPreview, Timelapse } from "./drawing-views";
import { ResultsSummary } from "./game-pieces";
import { LeaveButton } from "./leave-button";
import { PlayerRoster } from "./player-roster";
import { SoundToggle } from "./sound";

type Drawings = AuraFlowClientState["drawings"];

const copy = defineCopy({
  es: {
    someone: "Alguien",
    fastest: "Más rápido",
    fastestValue: (word: string, time: string, drawer: string, solver: string) =>
      `«${word}» en ${time} · dibujó ${drawer}, acertó ${solver}`,
    combo: "Mayor combo",
    comboValue: (rounds: number) => `×${rounds} rondas seguidas`,
    bestDrawing: "Mejor dibujo",
    bestValue: (word: string, drawer: string, votes: string) => `«${word}» de ${drawer} · ${votes}`,
    votes: (count: number) => `${count} ${count === 1 ? "voto" : "votos"}`,
    moments: "Momentos de la partida",
    rematch: "Revancha",
    gallery: "Ver galería",
    votedBest: "El mejor dibujo, votado por el equipo",
    timelapse: "Timelapse",
    timelapseOf: (word: string) => `Timelapse del dibujo de «${word}»`,
    by: (name: string | null) => `de ${name ?? "alguien"}`,
    loading: "Cargando el dibujo…",
    noDrawings: "No hubo dibujos en esta partida.",
    voteFromPhone: "Votá el mejor dibujo desde tu celular.",
    saved: "Guardado en la galería",
    save: "Guardar en la galería",
    savedHint: "Se guarda solo en esta pantalla.",
    crediting: "Sumando XP…",
    forProfile: (name: string) => `para ${name}.`,
    capped: (name: string) => `${name} ya llegó al tope de XP de hoy. Mañana suma de nuevo.`,
    withAccountBefore: "Con una cuenta de Aura, esta partida te sumaba",
    withAccountAfter: "y avanzaba tus logros.",
    rematchHint: "La TV o el anfitrión pueden pedir revancha.",
    vote: "Votá el mejor dibujo",
    drawingOf: (word: string) => `Dibujo de «${word}»`,
    previous: "Dibujo anterior",
    next: "Dibujo siguiente",
    position: (index: number, total: number) => `${index} de ${total}`,
    yourVote: "Tu voto",
    voteThis: "Votar este dibujo",
  },
  en: {
    someone: "Someone",
    fastest: "Fastest",
    fastestValue: (word: string, time: string, drawer: string, solver: string) =>
      `“${word}” in ${time} · drawn by ${drawer}, guessed by ${solver}`,
    combo: "Biggest combo",
    comboValue: (rounds: number) => `×${rounds} rounds in a row`,
    bestDrawing: "Best drawing",
    bestValue: (word: string, drawer: string, votes: string) => `“${word}” by ${drawer} · ${votes}`,
    votes: (count: number) => `${count} ${count === 1 ? "vote" : "votes"}`,
    moments: "Game highlights",
    rematch: "Rematch",
    gallery: "View gallery",
    votedBest: "The best drawing, voted by the team",
    timelapse: "Timelapse",
    timelapseOf: (word: string) => `Timelapse of the drawing of “${word}”`,
    by: (name: string | null) => `by ${name ?? "someone"}`,
    loading: "Loading the drawing…",
    noDrawings: "There were no drawings in this game.",
    voteFromPhone: "Vote for the best drawing from your phone.",
    saved: "Saved to the gallery",
    save: "Save to the gallery",
    savedHint: "It's only saved on this screen.",
    crediting: "Adding XP…",
    forProfile: (name: string) => `for ${name}.`,
    capped: (name: string) => `${name} already hit today's XP cap. It adds up again tomorrow.`,
    withAccountBefore: "With an Aura account, this game would have earned you",
    withAccountAfter: "and advanced your achievements.",
    rematchHint: "The TV or the host can ask for a rematch.",
    vote: "Vote for the best drawing",
    drawingOf: (word: string) => `Drawing of “${word}”`,
    previous: "Previous drawing",
    next: "Next drawing",
    position: (index: number, total: number) => `${index} of ${total}`,
    yourVote: "Your vote",
    voteThis: "Vote for this drawing",
  },
});

/** Momentos de la partida: el acierto más rápido, el mayor combo y el dibujo más votado. */
export function Highlights({
  view,
  size = "md",
  className,
}: {
  view: RoomView;
  size?: "md" | "xl";
  className?: string;
}) {
  const locale = useLocale();
  const t = copy[locale];
  const nameOf = (id: string | null) =>
    view.players.find((player) => player.id === id)?.name ?? t.someone;
  const fastest = fastestRound(view.result);
  const best = bestDrawingRound(view.result, view.votes);
  const items: [string, string][] = [];
  if (fastest) {
    items.push([
      t.fastest,
      t.fastestValue(
        fastest.word,
        formatSeconds(fastest.solveMs ?? 0, locale),
        nameOf(fastest.drawerId),
        nameOf(fastest.solvedBy),
      ),
    ]);
  }
  if ((view.result?.bestCombo ?? 0) > 1) {
    items.push([t.combo, t.comboValue(view.result?.bestCombo ?? 0)]);
  }
  if (best && best.votes > 0) {
    items.push([
      t.bestDrawing,
      t.bestValue(best.round.word, nameOf(best.round.drawerId), t.votes(best.votes)),
    ]);
  }
  if (items.length === 0) return null;
  return (
    <dl
      aria-label={t.moments}
      className={cn("flex flex-col gap-3", size === "xl" ? "text-lead" : "text-body", className)}
    >
      {items.map(([label, value]) => (
        <div key={label} className="flex flex-col gap-0.5">
          <dt className="text-caption tracking-[0.14em] text-text-secondary uppercase">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ── TV ──────────────────────────────────────────────────────────────────────

export function BoardResults({
  client,
  view,
  drawings,
}: {
  client: AuraFlowClient;
  view: RoomView;
  drawings: Drawings;
}) {
  const best = bestDrawingRound(view.result, view.votes);
  const round = best?.round ?? null;
  const strokes = round ? drawings[round.index] : undefined;
  const drawer = view.players.find((player) => player.id === round?.drawerId);
  const t = copy[useLocale()];

  useEffect(() => {
    if (round) client.requestDrawing(round.index);
  }, [client, round]);

  return (
    <div className="grid w-full grid-cols-[minmax(0,5fr)_minmax(0,6fr)] items-center gap-[4vw]">
      <div className="flex flex-col items-center gap-6">
        <ResultsSummary view={view} size="xl" />
        <Highlights view={view} size="xl" className="w-full max-w-[40rem]" />
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Button variant="primary" size="lg" data-autofocus onClick={() => client.startGame()}>
            {t.rematch}
          </Button>
          <Link
            href="/games/aura-flow/gallery"
            className="inline-flex min-h-14 items-center rounded-lg px-6 text-lead text-text-secondary hover:bg-white/6 hover:text-text-primary"
          >
            {t.gallery}
          </Link>
          <SoundToggle />
        </div>
      </div>

      <section aria-labelledby="best-drawing" className="flex flex-col gap-4">
        <h2
          id="best-drawing"
          className="text-caption tracking-[0.2em] text-text-secondary uppercase"
        >
          {best && best.votes > 0 ? t.votedBest : t.timelapse}
        </h2>
        {round && strokes && strokes.length > 0 ? (
          <>
            <Timelapse
              strokes={strokes}
              role="img"
              aria-label={t.timelapseOf(round.word)}
              className="w-full"
            />
            <div className="flex items-center justify-between gap-6">
              <p className="text-lead">
                <span className="font-display font-semibold">«{round.word}»</span>{" "}
                <span className="text-text-secondary">{t.by(drawer?.name ?? null)}</span>
              </p>
              <SaveToGallery
                id={galleryId(view.code, round.index, round.word)}
                entry={{
                  word: round.word,
                  category: round.category,
                  drawer: drawer?.name ?? "",
                  strokes,
                }}
              />
            </div>
          </>
        ) : (
          <div className="grid aspect-video w-full place-items-center rounded-xl border border-dashed border-white/10 text-lead text-text-secondary">
            {round ? t.loading : t.noDrawings}
          </div>
        )}
        <p className="text-body text-text-secondary">{t.voteFromPhone}</p>
      </section>
    </div>
  );
}

function SaveToGallery({
  id,
  entry,
}: {
  id: string;
  entry: { word: string; category: string; drawer: string; strokes: readonly Stroke[] };
}) {
  const [store] = useState(() => createBrowserStore());
  const [saved, setSaved] = useState(() => isSaved(store, id));
  const [shownId, setShownId] = useState(id);
  const t = copy[useLocale()];
  if (shownId !== id) {
    setShownId(id);
    setSaved(isSaved(store, id));
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="secondary"
        disabled={saved}
        onClick={() => {
          saveToGallery(store, { id, savedAt: Date.now(), ...entry });
          setSaved(true);
        }}
      >
        {saved ? t.saved : t.save}
      </Button>
      <p className="text-caption text-text-secondary">{t.savedHint}</p>
    </div>
  );
}

// ── Celular ─────────────────────────────────────────────────────────────────

export function PhoneResults({
  client,
  view,
  drawings,
}: {
  client: AuraFlowClient;
  view: RoomView;
  drawings: Drawings;
}) {
  const isHost = view.you !== null && view.you === view.hostId;
  const connected = view.players.filter((player) => player.connected).length;
  const xp = view.result && view.you ? xpPreview(view.result, view.you, connected) : 0;
  const profile = useActiveProfile();
  const ledger = useProfileXp();
  const credits = profile?.ref.kind === "account";
  const key = view.result && view.you ? gameKey(view.code, view.you, view.result) : null;
  const credited = key ? ledger.games[key] : undefined;

  const rounds = view.result?.roundsPlayed ?? 0;
  const hasProfile = profile !== null;
  const t = copy[useLocale()];

  // El XP de la partida se acredita una vez al perfil del celular (con el tope diario): pasa al
  // motor de gamificación, que suma nivel, logros y misiones. Con una cuenta, además, queda en
  // el registro de partidas que se sincroniza.
  useEffect(() => {
    if (!hasProfile || !key || xp <= 0) return;
    const amount = credits ? creditXp(key, xp) : xp;
    track({
      type: "aura-flow",
      id: `aura-flow:${key}`,
      rounds: Math.min(20, Math.max(1, rounds)),
      xp: amount,
    });
  }, [credits, hasProfile, key, xp, rounds]);

  return (
    <div className="flex w-full flex-col items-center gap-8">
      <ResultsSummary view={view} />
      <Highlights view={view} className="w-full" />
      <VoteCarousel client={client} view={view} drawings={drawings} />
      {xp > 0 && credits && profile ? (
        <p
          role="status"
          className="rounded-xl border border-brand-violet/30 bg-brand-violet/10 px-4 py-3 text-center text-body"
        >
          {credited === undefined ? (
            t.crediting
          ) : credited > 0 ? (
            <>
              <strong className="font-semibold">+{credited} XP</strong> {t.forProfile(profile.name)}
            </>
          ) : (
            t.capped(profile.name)
          )}
        </p>
      ) : xp > 0 && profile ? (
        <p
          role="status"
          className="rounded-xl border border-brand-violet/30 bg-brand-violet/10 px-4 py-3 text-center text-body"
        >
          <strong className="font-semibold">+{xp} XP</strong> {t.forProfile(profile.name)}
        </p>
      ) : xp > 0 ? (
        <p className="rounded-xl border border-brand-violet/30 bg-brand-violet/10 px-4 py-3 text-center text-body">
          {t.withAccountBefore} <strong className="font-semibold">{xp} XP</strong>{" "}
          {t.withAccountAfter}
        </p>
      ) : null}
      {isHost ? (
        <Button variant="primary" size="lg" onClick={() => client.startGame()}>
          {t.rematch}
        </Button>
      ) : (
        <p className="text-body text-text-secondary">{t.rematchHint}</p>
      )}
      <PlayerRoster players={view.players} youId={view.you} size="sm" />
      <LeaveButton client={client} />
    </div>
  );
}

function VoteCarousel({
  client,
  view,
  drawings,
}: {
  client: AuraFlowClient;
  view: RoomView;
  drawings: Drawings;
}) {
  const rounds = votableRounds(view.result);
  const [index, setIndex] = useState(0);
  const round = rounds[Math.min(index, rounds.length - 1)];
  const t = copy[useLocale()];

  useEffect(() => {
    if (round) client.requestDrawing(round.index);
  }, [client, round]);

  if (!round) return null;
  const drawer = view.players.find((player) => player.id === round.drawerId);
  const votes = view.votes.find((tally) => tally.round === round.index)?.count ?? 0;
  const mine = view.yourVote === round.index;
  const strokes = drawings[round.index];

  return (
    <section aria-labelledby="vote-title" className="flex w-full flex-col gap-3">
      <h2 id="vote-title" className="text-caption tracking-[0.14em] text-text-secondary uppercase">
        {t.vote}
      </h2>
      {strokes ? (
        <DrawingPreview
          strokes={strokes}
          role="img"
          aria-label={t.drawingOf(round.word)}
          className="w-full"
        />
      ) : (
        <div className="aspect-video w-full animate-pulse rounded-xl bg-surface-2" />
      )}
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          aria-label={t.previous}
          disabled={index === 0}
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
        >
          ‹
        </Button>
        <p className="min-w-0 flex-1 text-center text-body">
          <span className="font-semibold">«{round.word}»</span>{" "}
          <span className="text-text-secondary">
            {t.by(drawer?.name ?? null)} · {t.position(index + 1, rounds.length)}
          </span>
        </p>
        <Button
          variant="ghost"
          aria-label={t.next}
          disabled={index >= rounds.length - 1}
          onClick={() => setIndex((value) => Math.min(rounds.length - 1, value + 1))}
        >
          ›
        </Button>
      </div>
      <Button
        variant={mine ? "secondary" : "primary"}
        aria-pressed={mine}
        onClick={() => client.vote(round.index)}
      >
        {mine ? t.yourVote : t.voteThis}
        <span className="text-caption opacity-80">· {t.votes(votes)}</span>
      </Button>
    </section>
  );
}

/** Identifica la partida para no acreditarla dos veces (la revancha juega otras palabras). */
function gameKey(code: string, playerId: string, result: GameResult): string {
  const words = result.rounds.map((round) => `${round.index}:${round.word}`).join("|");
  return `${code}:${playerId}:${hashString(words).toString(36)}`;
}
