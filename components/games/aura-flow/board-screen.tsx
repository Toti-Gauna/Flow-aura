"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { useSpatialNavigation } from "@/lib/device/spatial-navigation";
import { deservesCelebration } from "@/lib/games/aura-flow/celebration";
import { DEMO_MODE } from "@/lib/games/aura-flow/client/demo";
import type { AuraFlowClient, FeedEntry, Intent } from "@/lib/games/aura-flow/client/session";
import {
  displayUrl,
  isLoopback,
  joinUrl,
  resolveJoinBase,
} from "@/lib/games/aura-flow/client/urls";
import { MIN_PLAYERS } from "@/lib/games/aura-flow/constants";
import type { PlayerView, RoomView } from "@/lib/games/aura-flow/protocol";

import { AuraBackdrop } from "./aura-backdrop";
import { BOARD_PHASES, BoardStage } from "./board-stage";
import { Button } from "./button";
import { Celebration } from "./celebration";
import { AuraMeter, ResultsSummary } from "./game-pieces";
import { JoinQr } from "./join-qr";
import { MatchStatus } from "./match-status";
import { PlayerRoster } from "./player-roster";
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

  let content: ReactNode;
  if (state?.stage === "ended") {
    content = (
      <CenteredMessage
        title={state.ended === "room_closed" ? "La sala se cerró" : "Se perdió la conexión"}
        actions={
          <Button
            variant="primary"
            size="lg"
            data-autofocus
            onClick={() => window.location.reload()}
          >
            Crear una sala nueva
          </Button>
        }
      >
        {state.ended === "room_closed"
          ? "Estuvo inactiva demasiado tiempo."
          : "No pudimos volver a conectar con el servidor de salas."}
      </CenteredMessage>
    );
  } else if (client && state?.stage === "in-room" && state.view) {
    content =
      state.view.phase === "LOBBY" ? (
        <BoardLobby client={client} view={state.view} error={state.error?.message ?? null} />
      ) : (
        <BoardMatch client={client} view={state.view} feed={state.feed} secondsLeft={secondsLeft} />
      );
  } else {
    content = (
      <CenteredMessage title="Preparando la sala…">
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
  const [selected, setSelected] = useState<PlayerView | null>(null);
  const connected = view.players.filter((player) => player.connected).length;
  const missing = Math.max(0, MIN_PLAYERS - connected);
  const url = joinBase ? joinUrl(joinBase, view.code) : null;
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
              Escaneá para jugar
            </h1>
            <div className="aspect-square w-[min(22vw,34vh)]">
              {url ? (
                <JoinQr url={url} label={`Código QR para entrar a la sala ${view.code}`} />
              ) : (
                <div className="size-full animate-pulse rounded-xl bg-surface-2" />
              )}
            </div>
            <p className="text-body text-text-secondary">
              o entrá a{" "}
              <strong className="font-semibold text-text-primary">
                {joinBase ? `${displayUrl(joinBase)}/j` : "…"}
              </strong>{" "}
              con el código
            </p>
          </>
        )}
        <RoomCode code={view.code} />
      </section>

      <section aria-labelledby="team-title" className="flex flex-col gap-7">
        <header className="flex items-baseline justify-between gap-4">
          <h2 id="team-title" className="font-display text-title font-semibold">
            Equipo
          </h2>
          <p className="text-lead text-text-secondary tabular-nums">{view.players.length} de 8</p>
        </header>

        {view.players.length === 0 ? (
          <p className="rounded-lg border border-dashed border-white/10 p-6 text-center text-lead text-text-secondary">
            Esperando al primer jugador. Quien entre primero puede iniciar desde su celular.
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
            Empezar partida
          </Button>
          <p className="flex-1 text-body text-text-secondary" aria-live="polite">
            {error ??
              (missing > 0
                ? `Falta${missing === 1 ? "" : "n"} ${missing} jugador${missing === 1 ? "" : "es"} para empezar`
                : "Todo listo. ¡A dibujar!")}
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
  return (
    <>
      <h1 id="join-title" className="font-display text-title font-semibold">
        Probalo en este navegador
      </h1>
      <p className="max-w-[28rem] text-body text-text-secondary">
        Esta es la demo sin servidor: los celulares son ventanas de este mismo navegador. Abrí al
        menos dos y jugá alternando entre ellas.
      </p>
      <Button
        variant="primary"
        size="lg"
        disabled={!url}
        onClick={() => {
          if (url) window.open(url, "_blank", "popup,width=430,height=880");
        }}
      >
        Abrir un celular
      </Button>
      <p className="text-body text-text-secondary">Código de la sala</p>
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
  return (
    <div
      role="group"
      aria-label={`Opciones para ${name}`}
      className="flex animate-fade-up flex-col gap-5 rounded-xl border border-danger/30 bg-surface-1/80 p-5 backdrop-blur"
    >
      <p className="text-lead">
        ¿Sacar a {name} de la sala? Va a poder volver a entrar con el código.
      </p>
      <div className="flex gap-3">
        <Button ref={cancelRef} variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          Expulsar
        </Button>
      </div>
    </div>
  );
}

function BoardMatch({
  client,
  view,
  feed,
  secondsLeft,
}: {
  client: AuraFlowClient;
  view: RoomView;
  feed: readonly FeedEntry[];
  secondsLeft: number | null;
}) {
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
          <span className="text-body">Para sumarte, entrá con el código</span>
          <RoomCode code={view.code} size="md" />
        </div>
        {view.phase === "RESULTS" ? (
          <>
            <ResultsSummary view={view} size="xl" />
            <div className="flex items-center gap-6">
              <Button variant="primary" size="lg" data-autofocus onClick={() => client.startGame()}>
                Revancha
              </Button>
              <SoundToggle />
            </div>
          </>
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
  // La demo estática no tiene servidor que conozca la red local: los celulares son pestañas.
  const loopback = isBrowser && !DEMO_MODE && isLoopback(window.location.hostname);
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
