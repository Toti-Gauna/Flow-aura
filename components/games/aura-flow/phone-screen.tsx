"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { gameErrorMessage } from "@/lib/games/aura-flow/client/errors";
import type { AuraFlowClient } from "@/lib/games/aura-flow/client/session";
import { AURA_PALETTE } from "@/lib/games/aura-flow/palette";
import { RoomCodeSchema, type RoomView } from "@/lib/games/aura-flow/protocol";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { AuraOrb } from "./aura-orb";
import { CodeEntry } from "./code-entry";
import { JoinForm } from "./join-form";
import { LeaveButton } from "./leave-button";
import { PhoneMatch } from "./phone-match";
import { PlayerRoster } from "./player-roster";
import { SettingsPanel } from "./settings-panel";
import { SoundControl } from "./sound";
import { CenteredMessage, ConnectionBanner, EndedMessage, Spinner } from "./status";
import { useAuraFlowClient, useAuraFlowState, useWakeLock } from "./use-aura-flow";

const copy = defineCopy({
  es: {
    connecting: "Conectando con la sala…",
    connectingTo: (code: string) => `Conectando con la sala ${code}…`,
    room: (code: string) => `Sala ${code}`,
    hello: (name: string) => `¡Hola, ${name}!`,
    backupHost: "Sos anfitrión de respaldo: podés configurar y empezar desde acá.",
    waiting: (host: string | null) => `Esperando a que ${host ?? "la TV"} empiece la partida…`,
    changeColor: "Cambiar color",
    pickColor: "Elegí tu color",
    team: (count: number, max: number) => `Equipo · ${count} de ${max}`,
    alone: "Todavía estás solo. Pasale el código a alguien.",
    game: "Partida",
    sound: "Sonido en este celular",
    start: "Empezar partida",
    needPlayers: "Hacen falta al menos 2 jugadores.",
  },
  en: {
    connecting: "Connecting to the room…",
    connectingTo: (code: string) => `Connecting to room ${code}…`,
    room: (code: string) => `Room ${code}`,
    hello: (name: string) => `Hi, ${name}!`,
    backupHost: "You're the backup host: you can set up and start from here.",
    waiting: (host: string | null) => `Waiting for ${host ?? "the TV"} to start the game…`,
    changeColor: "Change color",
    pickColor: "Pick your color",
    team: (count: number, max: number) => `Team · ${count} of ${max}`,
    alone: "You're alone so far. Share the code with someone.",
    game: "Game",
    sound: "Sound on this phone",
    start: "Start game",
    needPlayers: "You need at least 2 players.",
  },
});

/** Contenido estático mientras se lee el código de la URL (prerender con Suspense). */
export function PhoneScreenFallback() {
  const t = copy[useLocale()];
  return (
    <PhoneShell>
      <CenteredMessage title={t.connecting}>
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

/** `/j/[code]`: el código viene en la ruta (QR del servidor de salas). */
export function PhoneRoute() {
  const params = useParams<{ code: string }>();
  return <PhoneScreen rawCode={params.code ?? ""} />;
}

/**
 * `/j`: sin código muestra la entrada manual; con `?code=` (la demo estática, que no puede
 * tener una página por sala) abre directamente la sala.
 */
export function PhoneQueryRoute() {
  const code = useSearchParams().get("code");
  if (code === null) {
    return (
      <PhoneShell>
        <div className="flex w-full justify-center">
          <CodeEntry />
        </div>
      </PhoneShell>
    );
  }
  return <PhoneScreen rawCode={code} />;
}

/** Control del celular: entrar, esperar en la sala y seguir la partida. */
export function PhoneScreen({ rawCode }: { rawCode: string }) {
  const parsed = RoomCodeSchema.safeParse(rawCode);
  const code = parsed.success ? parsed.data : null;
  const client = useAuraFlowClient(code ? { kind: "player", code } : null);
  const state = useAuraFlowState(client);
  useWakeLock(state?.stage === "in-room");
  const drawing = state?.view?.phase === "DRAWING" && state.view.role === "drawer";
  const locale = useLocale();
  const t = copy[locale];
  const error = gameErrorMessage(state?.error ?? null, locale);

  let content: ReactNode;
  if (!code) {
    content = <CodeEntry invalidCode />;
  } else if (!client || !state || state.stage === "connecting") {
    content = (
      <CenteredMessage title={t.connectingTo(code)}>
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
        error={error}
        onSubmit={(profile) => client.join(profile)}
      />
    );
  } else if (state.view) {
    content =
      state.view.phase === "LOBBY" ? (
        <PhoneLobby client={client} view={state.view} error={error} />
      ) : (
        <PhoneMatch
          client={client}
          view={state.view}
          feed={state.feed}
          drawings={state.drawings}
          error={error}
        />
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
  const locale = useLocale();
  const t = copy[locale];

  if (!me) return null;

  return (
    <div className="flex w-full flex-col gap-8">
      <header className="flex flex-col items-center gap-4 text-center">
        <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">
          {t.room(view.code)}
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
          <h1 className="font-display text-title font-semibold">{t.hello(me.name)}</h1>
          <p className="text-body text-text-secondary">
            {isHost ? t.backupHost : t.waiting(host?.name ?? null)}
          </p>
        </div>
        <Button
          variant="ghost"
          onClick={() => setEditingColor((value) => !value)}
          aria-expanded={editingColor}
        >
          {t.changeColor}
        </Button>
        {editingColor ? (
          <div
            role="group"
            aria-label={t.pickColor}
            className="grid animate-fade-up grid-cols-8 gap-2"
          >
            {AURA_PALETTE.map((option, index) => (
              <button
                key={option.hex}
                type="button"
                aria-label={option.name[locale]}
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
          {t.team(view.players.length, 8)}
        </h2>
        {others.length > 0 ? (
          <PlayerRoster players={others} size="sm" />
        ) : (
          <p className="text-body text-text-secondary">{t.alone}</p>
        )}
      </section>

      <section aria-labelledby="settings-title" className="flex flex-col gap-4">
        <h2
          id="settings-title"
          className="text-caption tracking-[0.14em] text-text-secondary uppercase"
        >
          {t.game}
        </h2>
        <SettingsPanel
          settings={view.settings}
          playerCount={view.players.length}
          editable={isHost}
          onChange={(patch) => client.updateSettings(patch)}
        />
      </section>

      <section aria-labelledby="sound-title" className="flex flex-col gap-3">
        <h2
          id="sound-title"
          className="text-caption tracking-[0.14em] text-text-secondary uppercase"
        >
          {t.sound}
        </h2>
        <SoundControl />
      </section>

      {isHost ? (
        <div className="flex flex-col gap-2">
          <Button
            variant="primary"
            size="lg"
            disabled={connected < 2}
            onClick={() => client.startGame()}
          >
            {t.start}
          </Button>
          {connected < 2 ? (
            <p className="text-center text-caption text-text-secondary">{t.needPlayers}</p>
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
