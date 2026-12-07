"use client";

import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";

import type { AuraFlowClient } from "@/lib/games/aura-flow/client/session";
import { AURA_PALETTE } from "@/lib/games/aura-flow/palette";
import { RoomCodeSchema, type RoomView } from "@/lib/games/aura-flow/protocol";
import { cn } from "@/lib/utils/cn";

import { AuraOrb } from "./aura-orb";
import { BoardCanvas } from "./board-canvas";
import { Button } from "./button";
import { CodeEntry } from "./code-entry";
import { DrawPad } from "./draw-pad";
import { JoinForm } from "./join-form";
import { MatchStatus } from "./match-status";
import { PlayerRoster } from "./player-roster";
import { SettingsPanel } from "./settings-panel";
import { CenteredMessage, ConnectionBanner, EndedMessage, Spinner } from "./status";
import { useAuraFlowClient, useAuraFlowState, useCountdown, useWakeLock } from "./use-aura-flow";
import { WordMask } from "./word-mask";

/** Contenido estático mientras se lee el código de la URL (prerender con Suspense). */
export function PhoneScreenFallback() {
  return (
    <PhoneShell>
      <CenteredMessage title="Conectando con la sala…">
        <Spinner className="mx-auto size-10" />
      </CenteredMessage>
    </PhoneShell>
  );
}

function PhoneShell({
  banner,
  wide = false,
  children,
}: {
  banner?: ReactNode;
  /** Pantalla completa (el pad de dibujo): sin ancho máximo y con márgenes mínimos. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex flex-col items-center",
        wide
          ? "h-dvh px-[max(0.75rem,env(safe-area-inset-left))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          : "min-h-dvh justify-center px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]",
      )}
    >
      {banner}
      <main
        id="main"
        className={cn("flex w-full flex-col items-center", wide ? "h-full" : "max-w-md")}
      >
        {children}
      </main>
    </div>
  );
}

/** Control del celular en `/j/[code]`: entrar, esperar en la sala y seguir la partida. */
export function PhoneScreen() {
  const params = useParams<{ code: string }>();
  const parsed = RoomCodeSchema.safeParse(params.code ?? "");
  const code = parsed.success ? parsed.data : null;
  const client = useAuraFlowClient(code ? { kind: "player", code } : null);
  const state = useAuraFlowState(client);
  useWakeLock(state?.stage === "in-room");
  const drawing = state?.view?.phase === "DRAWING" && state.view.role === "drawer";

  let content: ReactNode;
  if (!code) {
    content = <CodeEntry initialError="Ese código no existe: tiene que tener 4 letras." />;
  } else if (!client || !state || state.stage === "connecting") {
    content = (
      <CenteredMessage title={`Conectando con la sala ${code}…`}>
        <Spinner className="mx-auto size-10" />
      </CenteredMessage>
    );
  } else if (state.stage === "ended") {
    content = <EndedMessage reason={state.ended ?? "connection_lost"} code={code} />;
  } else if (state.stage === "entry" || state.stage === "joining") {
    content = (
      <JoinForm
        code={code}
        initialProfile={client.savedProfile()}
        busy={state.stage === "joining"}
        error={state.error?.message ?? null}
        onSubmit={(profile) => client.join(profile)}
      />
    );
  } else if (state.view) {
    content =
      state.view.phase === "LOBBY" ? (
        <PhoneLobby client={client} view={state.view} error={state.error?.message ?? null} />
      ) : (
        <PhoneMatch client={client} view={state.view} />
      );
  }

  return (
    <PhoneShell
      wide={drawing}
      banner={
        <ConnectionBanner connection={state?.stage === "in-room" ? state.connection : undefined} />
      }
    >
      {content}
    </PhoneShell>
  );
}

function PhoneLobby({
  client,
  view,
  error,
}: {
  client: AuraFlowClient;
  view: RoomView;
  error: string | null;
}) {
  const me = view.players.find((player) => player.id === view.you);
  const host = view.players.find((player) => player.id === view.hostId);
  const others = view.players.filter((player) => player.id !== view.you);
  const isHost = me !== undefined && me.id === view.hostId;
  const [editingColor, setEditingColor] = useState(false);
  const connected = view.players.filter((player) => player.connected).length;

  if (!me) return null;

  return (
    <div className="flex w-full flex-col gap-8">
      <header className="flex flex-col items-center gap-4 text-center">
        <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">
          Sala {view.code}
        </p>
        <AuraOrb
          name={me.name}
          color={me.color}
          isHost={me.isHost}
          size="lg"
          showName={false}
          landing
        />
        <div>
          <h1 className="font-display text-title font-semibold">¡Hola, {me.name}!</h1>
          <p className="text-body text-text-secondary">
            {isHost
              ? "Sos anfitrión de respaldo: podés configurar y empezar desde acá."
              : `Esperando a que ${host?.name ?? "la TV"} empiece la partida…`}
          </p>
        </div>
        <Button
          variant="ghost"
          onClick={() => setEditingColor((value) => !value)}
          aria-expanded={editingColor}
        >
          Cambiar color
        </Button>
        {editingColor ? (
          <div
            role="group"
            aria-label="Elegí tu color"
            className="grid animate-fade-up grid-cols-8 gap-2"
          >
            {AURA_PALETTE.map((option, index) => (
              <button
                key={option.name}
                type="button"
                aria-label={option.name}
                aria-pressed={me.color === index}
                onClick={() => {
                  client.updateProfile({ color: index });
                  setEditingColor(false);
                }}
                className={cn(
                  "size-9 rounded-full transition-transform duration-(--duration-fast)",
                  me.color === index &&
                    "scale-110 ring-2 ring-text-primary ring-offset-2 ring-offset-bg",
                )}
                style={{ backgroundColor: option.hex }}
              />
            ))}
          </div>
        ) : null}
      </header>

      <section aria-labelledby="team-title" className="flex flex-col gap-4">
        <h2
          id="team-title"
          className="text-caption tracking-[0.14em] text-text-secondary uppercase"
        >
          Equipo · {view.players.length} de 8
        </h2>
        {others.length > 0 ? (
          <PlayerRoster players={others} size="sm" />
        ) : (
          <p className="text-body text-text-secondary">
            Todavía estás solo. Pasale el código a alguien.
          </p>
        )}
      </section>

      <section aria-labelledby="settings-title" className="flex flex-col gap-4">
        <h2
          id="settings-title"
          className="text-caption tracking-[0.14em] text-text-secondary uppercase"
        >
          Partida
        </h2>
        <SettingsPanel
          settings={view.settings}
          playerCount={view.players.length}
          editable={isHost}
          onChange={(patch) => client.updateSettings(patch)}
        />
      </section>

      {isHost ? (
        <div className="flex flex-col gap-2">
          <Button
            variant="primary"
            size="lg"
            disabled={connected < 2}
            onClick={() => client.startGame()}
          >
            Empezar partida
          </Button>
          {connected < 2 ? (
            <p className="text-center text-caption text-text-secondary">
              Hacen falta al menos 2 jugadores.
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-md bg-danger/15 px-4 py-3 text-body">
          {error}
        </p>
      ) : null}

      <LeaveButton client={client} />
    </div>
  );
}

function PhoneMatch({ client, view }: { client: AuraFlowClient; view: RoomView }) {
  const secondsLeft = useCountdown(client, view.phaseEndsAt);
  const isHost = view.you !== null && view.you === view.hostId;
  const me = view.players.find((player) => player.id === view.you);

  if (view.phase === "DRAWING" && view.role === "drawer") {
    return (
      <DrawPad
        model={client.board}
        send={(message) => client.send(message)}
        word={view.round?.word ?? null}
        secondsLeft={secondsLeft}
        initialColor={me?.color ?? 0}
      />
    );
  }

  const showBoard = (view.phase === "DRAWING" || view.phase === "REVEAL") && view.round;
  const shown = view.phase === "REVEAL" ? view.round?.word : view.round?.mask;
  return (
    <div className="flex w-full flex-col items-center gap-10">
      {showBoard ? (
        <section aria-label="Pizarra" className="flex w-full flex-col items-center gap-3">
          <BoardCanvas
            model={client.board}
            variant="preview"
            role="img"
            aria-label="Lo que se está dibujando"
            className="w-full"
          />
          {view.phase === "REVEAL" ? (
            <p className="font-display text-title font-semibold" data-testid="phone-word">
              {shown ?? ""}
            </p>
          ) : (
            <WordMask text={shown ?? ""} data-testid="phone-word" />
          )}
        </section>
      ) : null}
      <MatchStatus view={view} secondsLeft={secondsLeft} />
      {view.phase === "RESULTS" && isHost ? (
        <Button variant="primary" size="lg" onClick={() => client.startGame()}>
          Revancha
        </Button>
      ) : null}
      <PlayerRoster players={view.players} youId={view.you} size="sm" />
      <LeaveButton client={client} />
    </div>
  );
}

/** Salir pide confirmación: es definitivo (el lugar en la sala se libera). */
function LeaveButton({ client }: { client: AuraFlowClient }) {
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
