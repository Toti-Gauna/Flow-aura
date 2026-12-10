"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { useSpatialNavigation } from "@/lib/device/spatial-navigation";
import { deservesCelebration } from "@/lib/games/aura-flow/celebration";
import { DEMO_MODE, STATIC_SITE } from "@/lib/games/aura-flow/client/demo";
import { gameErrorMessage } from "@/lib/games/aura-flow/client/errors";
import type {
  AuraFlowClient,
  AuraFlowClientState,
  FeedEntry,
  Intent,
} from "@/lib/games/aura-flow/client/session";
import {
  displayUrl,
  isLoopback,
  joinUrl,
  resolveJoinBase,
} from "@/lib/games/aura-flow/client/urls";
import { MIN_PLAYERS } from "@/lib/games/aura-flow/constants";
import type { PlayerView, RoomView } from "@/lib/games/aura-flow/protocol";
import { defineCopy } from "@/lib/i18n/copy";
import { localePrefix } from "@/lib/i18n/locales";

import { AuraBackdrop } from "./aura-backdrop";
import { BOARD_PHASES, BoardStage } from "./board-stage";
import { Celebration } from "./celebration";
import { AuraMeter } from "./game-pieces";
import { JoinQr } from "./join-qr";
import { MatchStatus } from "./match-status";
import { PlayerRoster } from "./player-roster";
import { BoardResults } from "./results";
import { RoomCode } from "./room-code";
import { SettingsPanel } from "./settings-panel";
import { SoundToggle, useGameSounds } from "./sound";
import { CenteredMessage, ConnectionBanner, Spinner } from "./status";
import {
  useAuraFlowClient,
  useAuraFlowState,
  useCountdown,
  useHostRoom,
  useIsBrowser,
} from "./use-aura-flow";

const BOARD_INTENT: Intent = { kind: "board" };

const copy = defineCopy({
  es: {
    closed: "La sala se cerró",
    lost: "Se perdió la conexión",
    newRoom: "Crear una sala nueva",
    closedDetail: "Estuvo inactiva demasiado tiempo.",
    lostDetail: "No pudimos volver a conectar con el servidor de salas.",
    preparing: "Preparando la sala…",
    scan: "Escaneá para jugar",
    qr: (code: string) => `Código QR para entrar a la sala ${code}`,
    orGoTo: "o entrá a",
    withCode: "con el código",
    team: "Equipo",
    of: (count: number, max: number) => `${count} de ${max}`,
    waitingFirst:
      "Esperando al primer jugador. Quien entre primero puede iniciar desde su celular.",
    start: "Empezar partida",
    missing: (count: number) =>
      count === 1 ? "Falta 1 jugador para empezar" : `Faltan ${count} jugadores para empezar`,
    ready: "Todo listo. ¡A dibujar!",
    demoTitle: "Probalo en este navegador",
    demoBody:
      "Esta es la demo sin servidor: los celulares son ventanas de este mismo navegador. Abrí al menos dos y jugá alternando entre ellas.",
    openPhone: "Abrir un celular",
    roomCode: "Código de la sala",
    playerOptions: (name: string) => `Opciones para ${name}`,
    kickQuestion: (name: string) =>
      `¿Sacar a ${name} de la sala? Va a poder volver a entrar con el código.`,
    cancel: "Cancelar",
    kick: "Expulsar",
    joinLater: "Para sumarte, entrá con el código",
  },
  en: {
    closed: "The room closed",
    lost: "Connection lost",
    newRoom: "Create a new room",
    closedDetail: "It was idle for too long.",
    lostDetail: "We couldn't reconnect to the room server.",
    preparing: "Getting the room ready…",
    scan: "Scan to play",
    qr: (code: string) => `QR code to join room ${code}`,
    orGoTo: "or go to",
    withCode: "with the code",
    team: "Team",
    of: (count: number, max: number) => `${count} of ${max}`,
    waitingFirst: "Waiting for the first player. Whoever joins first can start from their phone.",
    start: "Start game",
    missing: (count: number) =>
      count === 1 ? "1 more player needed to start" : `${count} more players needed to start`,
    ready: "All set. Let's draw!",
    demoTitle: "Try it in this browser",
    demoBody:
      "This is the serverless demo: the phones are windows of this same browser. Open at least two and play switching between them.",
    openPhone: "Open a phone",
    roomCode: "Room code",
    playerOptions: (name: string) => `Options for ${name}`,
    kickQuestion: (name: string) =>
      `Remove ${name} from the room? They can join again with the code.`,
    cancel: "Cancel",
    kick: "Remove",
    joinLater: "To join, enter the code",
  },
});

/** Pantalla anfitriona (TV, desktop o tablet): crea la sala, muestra el QR y la partida. */
export function BoardScreen() {
  const client = useAuraFlowClient(BOARD_INTENT);
  const state = useAuraFlowState(client);
  const containerRef = useRef<HTMLDivElement>(null);
  useSpatialNavigation(containerRef);
  useTvDevice();
  useHostRoom(state?.stage === "in-room" ? state.code : null);
  const view = state?.stage === "in-room" ? state.view : null;
  const secondsLeft = useCountdown(client, view?.phaseEndsAt ?? null);
  useGameSounds(client, view, secondsLeft);
  const locale = useLocale();
  const t = copy[locale];

  let content: ReactNode;
  if (state?.stage === "ended") {
    content = (
      <CenteredMessage
        title={state.ended === "room_closed" ? t.closed : t.lost}
        actions={
          <Button
            variant="primary"
            size="lg"
            data-autofocus
            onClick={() => window.location.reload()}
          >
            {t.newRoom}
          </Button>
        }
      >
        {state.ended === "room_closed" ? t.closedDetail : t.lostDetail}
      </CenteredMessage>
    );
  } else if (client && state?.stage === "in-room" && state.view) {
    content =
      state.view.phase === "LOBBY" ? (
        <BoardLobby
          client={client}
          view={state.view}
          error={gameErrorMessage(state.error, locale)}
        />
      ) : (
        <BoardMatch
          client={client}
          view={state.view}
          feed={state.feed}
          drawings={state.drawings}
          secondsLeft={secondsLeft}
        />
      );
  } else {
    content = (
      <CenteredMessage title={t.preparing}>
        <Spinner className="mx-auto size-10" />
      </CenteredMessage>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-[max(var(--safe-x),2rem)] py-[max(var(--safe-y),2rem)]"
    >
      <AuraBackdrop />
      <ConnectionBanner connection={state?.connection} />
      {content}
    </div>
  );
}

function BoardLobby({
  client,
  view,
  error,
}: {
  client: AuraFlowClient;
  view: RoomView;
  error: string | null;
}) {
  const joinBase = useJoinBase();
  const locale = useLocale();
  const t = copy[locale];
  const [selected, setSelected] = useState<PlayerView | null>(null);
  const connected = view.players.filter((player) => player.connected).length;
  const missing = Math.max(0, MIN_PLAYERS - connected);
  const url = joinBase ? joinUrl(joinBase, view.code, { locale }) : null;
  const target = selected && view.players.find((player) => player.id === selected.id);

  return (
    <main
      id="main"
      className="grid w-full max-w-[110rem] grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center gap-[4vw]"
    >
      <section
        aria-labelledby="join-title"
        className="flex flex-col items-center gap-5 text-center"
      >
        <p className="text-caption tracking-[0.3em] text-text-secondary uppercase">Aura Flow</p>
        {DEMO_MODE ? (
          <DemoJoin url={url} />
        ) : (
          <>
            <h1 id="join-title" className="font-display text-title font-semibold">
              {t.scan}
            </h1>
            <div className="aspect-square w-[min(22vw,34vh)]">
              {url ? (
                <JoinQr url={url} label={t.qr(view.code)} />
              ) : (
                <div className="size-full animate-pulse rounded-xl bg-surface-2" />
              )}
            </div>
            <p className="text-body text-text-secondary">
              {t.orGoTo}{" "}
              <strong className="font-semibold text-text-primary">
                {joinBase ? `${displayUrl(joinBase)}${localePrefix(locale)}/j` : "…"}
              </strong>{" "}
              {t.withCode}
            </p>
          </>
        )}
        <RoomCode code={view.code} />
      </section>

      <section aria-labelledby="team-title" className="flex flex-col gap-7">
        <header className="flex items-baseline justify-between gap-4">
          <h2 id="team-title" className="font-display text-title font-semibold">
            {t.team}
          </h2>
          <p className="text-lead text-text-secondary tabular-nums">
            {t.of(view.players.length, 8)}
          </p>
        </header>

        {view.players.length === 0 ? (
          <p className="rounded-lg border border-dashed border-white/10 p-6 text-center text-lead text-text-secondary">
            {t.waitingFirst}
          </p>
        ) : null}
        <PlayerRoster
          players={view.players}
          showEmptySlots={view.players.length > 0}
          onSelect={(player) =>
            setSelected((current) => (current?.id === player.id ? null : player))
          }
          selectedId={target?.id ?? null}
          size="md"
          className="grid grid-cols-8 gap-x-2"
        />

        {target ? (
          <KickConfirm
            name={target.name}
            onCancel={() => setSelected(null)}
            onConfirm={() => {
              client.kick(target.id);
              setSelected(null);
            }}
          />
        ) : (
          <SettingsPanel
            settings={view.settings}
            playerCount={view.players.length}
            editable
            compact
            onChange={(patch) => client.updateSettings(patch)}
            className="rounded-xl border border-white/6 bg-surface-1/70 p-5 backdrop-blur"
          />
        )}

        <div className="flex items-center gap-6">
          <Button
            variant="primary"
            size="lg"
            data-autofocus
            disabled={missing > 0}
            onClick={() => client.startGame()}
          >
            {t.start}
          </Button>
          <p className="flex-1 text-body text-text-secondary" aria-live="polite">
            {error ?? (missing > 0 ? t.missing(missing) : t.ready)}
          </p>
          <SoundToggle />
        </div>
      </section>
    </main>
  );
}

/**
 * Demo sin servidor: los "celulares" son ventanas de este mismo navegador. Cada botón abre
 * una, que entra a la sala por `BroadcastChannel`.
 */
function DemoJoin({ url }: { url: string | null }) {
  const t = copy[useLocale()];
  return (
    <>
      <h1 id="join-title" className="font-display text-title font-semibold">
        {t.demoTitle}
      </h1>
      <p className="max-w-[28rem] text-body text-text-secondary">{t.demoBody}</p>
      <Button
        variant="primary"
        size="lg"
        disabled={!url}
        onClick={() => {
          if (url) window.open(url, "_blank", "popup,width=430,height=880");
        }}
      >
        {t.openPhone}
      </Button>
      <p className="text-body text-text-secondary">{t.roomCode}</p>
    </>
  );
}

/** Confirmación de expulsión. Ocupa el lugar de los ajustes y enfoca "Cancelar" (lo seguro). */
function KickConfirm({
  name,
  onCancel,
  onConfirm,
}: {
  name: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => cancelRef.current?.focus(), []);
  const t = copy[useLocale()];
  return (
    <div
      role="group"
      aria-label={t.playerOptions(name)}
      className="flex animate-fade-up flex-col gap-5 rounded-xl border border-danger/30 bg-surface-1/80 p-5 backdrop-blur"
    >
      <p className="text-lead">{t.kickQuestion(name)}</p>
      <div className="flex gap-3">
        <Button ref={cancelRef} variant="secondary" onClick={onCancel}>
          {t.cancel}
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {t.kick}
        </Button>
      </div>
    </div>
  );
}

function BoardMatch({
  client,
  view,
  feed,
  drawings,
  secondsLeft,
}: {
  client: AuraFlowClient;
  view: RoomView;
  feed: readonly FeedEntry[];
  drawings: AuraFlowClientState["drawings"];
  secondsLeft: number | null;
}) {
  const t = copy[useLocale()];
  if (BOARD_PHASES.has(view.phase) && view.round) {
    return <BoardStage client={client} view={view} feed={feed} secondsLeft={secondsLeft} />;
  }
  const celebrate = view.phase === "RESULTS" && deservesCelebration(view.result);
  return (
    <>
      {celebrate ? (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
          <Celebration
            stars={view.result?.stars ?? 3}
            seed={celebrationSeed(view.code, view.roundsPlayed)}
          />
        </div>
      ) : null}
      <main
        id="main"
        className="relative z-10 flex w-full max-w-[110rem] flex-col items-center gap-12"
      >
        <div className="flex w-full items-center justify-end gap-4 text-text-secondary">
          <span className="text-body">{t.joinLater}</span>
          <RoomCode code={view.code} size="md" />
        </div>
        {view.phase === "RESULTS" ? (
          <BoardResults client={client} view={view} drawings={drawings} />
        ) : (
          <>
            <MatchStatus view={view} secondsLeft={secondsLeft} size="xl" />
            <AuraMeter team={view.team} size="xl" className="w-[min(40rem,60vw)]" />
          </>
        )}
        <PlayerRoster players={view.players} size="sm" className="gap-x-8" />
      </main>
    </>
  );
}

/** Semilla estable por partida: la misma celebración si la TV se recarga. */
function celebrationSeed(code: string, rounds: number): number {
  let hash = rounds;
  for (const char of code) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

/** Mientras la pizarra está abierta, la app usa la escala de TV (texto ≥ 24 px, overscan). */
function useTvDevice(): void {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.device;
    root.dataset.device = "tv";
    return () => {
      if (previous === undefined) delete root.dataset.device;
      else root.dataset.device = previous;
    };
  }, []);
}

/**
 * Base de la URL del QR. Si la TV abrió la app como localhost, pide la IP de la red local
 * al servidor de desarrollo para que los celulares puedan llegar.
 */
function useJoinBase(): string | null {
  const isBrowser = useIsBrowser();
  // Un sitio estático no tiene servidor que conozca la red local.
  const loopback = isBrowser && !STATIC_SITE && !DEMO_MODE && isLoopback(window.location.hostname);
  const [lanBase, setLanBase] = useState<string | null>(null);

  useEffect(() => {
    if (!loopback) return;
    const location = window.location;
    const controller = new AbortController();
    fetch("/api/aura-flow/lan", { signal: controller.signal })
      .then((response) => response.json() as Promise<{ addresses?: string[] }>)
      .then((data) => setLanBase(resolveJoinBase(location, data.addresses ?? [])))
      .catch(() => {
        if (!controller.signal.aborted) setLanBase(location.origin);
      });
    return () => controller.abort();
  }, [loopback]);

  if (!isBrowser) return null;
  return loopback ? lanBase : window.location.origin;
}
