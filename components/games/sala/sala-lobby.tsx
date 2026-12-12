"use client";

import { Smartphone, WifiOff } from "lucide-react";
import type { ReactNode } from "react";

import { JoinQr } from "@/components/games/aura-flow/join-qr";
import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { displayUrl } from "@/lib/games/aura-flow/client/urls";
import type { SalaPlayer } from "@/lib/games/sala/protocol";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { useControllerUrl, type SalaHost } from "./use-sala";

const copy = defineCopy({
  es: {
    scan: "Escaneá con el celular",
    or: "o entrá a",
    code: "Código",
    qr: (code: string) => `Código QR para entrar a la sala ${code}`,
    players: "Jugadores",
    waiting: "Esperando jugadores…",
    need: (n: number) => (n === 1 ? "Falta 1 jugador" : `Faltan ${n} jugadores`),
    start: "Empezar",
    opening: "Abriendo la sala…",
    offline:
      "No hay conexión con el servicio de salas. Para jugar con celulares hace falta levantarlo (pnpm dev:all).",
    away: "sin conexión",
    kick: (name: string) => `Sacar a ${name}`,
  },
  en: {
    scan: "Scan with your phone",
    or: "or go to",
    code: "Code",
    qr: (code: string) => `QR code to join room ${code}`,
    players: "Players",
    waiting: "Waiting for players…",
    need: (n: number) => (n === 1 ? "1 more player needed" : `${n} more players needed`),
    start: "Start",
    opening: "Opening the room…",
    offline: "Can't reach the rooms service. Playing with phones needs it running (pnpm dev:all).",
    away: "offline",
    kick: (name: string) => `Remove ${name}`,
  },
});

export interface SalaLobbyProps {
  sala: SalaHost;
  /** Nombre del juego. */
  title: string;
  /** Una línea de cómo se juega. */
  pitch?: string;
  min: number;
  max: number;
  onStart(): void;
  /** Opciones de la partida (se muestran sobre el botón de empezar). */
  children?: ReactNode;
  className?: string;
}

/**
 * Sala de espera de la pantalla grande: QR y código para entrar con el celular, quiénes ya
 * están y el botón de empezar (cuando hay suficientes).
 */
export function SalaLobby({
  sala,
  title,
  pitch,
  min,
  max,
  onStart,
  children,
  className,
}: SalaLobbyProps) {
  const t = copy[useLocale()];
  const url = useControllerUrl(sala.code);
  const present = sala.players.filter((player) => player.connected).length;
  const missing = Math.max(0, min - present);
  const offline = sala.status === "reconnecting" && !sala.code;

  return (
    <div
      className={cn(
        "grid w-full max-w-5xl items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14",
        className,
      )}
    >
      <section className="glass-strong flex flex-col items-center gap-5 rounded-3xl p-8 text-center">
        <p className="flex items-center gap-2 eyebrow">
          <Smartphone aria-hidden className="size-4" />
          {t.scan}
        </p>
        {offline ? (
          <p
            role="status"
            className="flex max-w-xs flex-col items-center gap-3 text-body text-text-secondary"
          >
            <WifiOff aria-hidden className="size-8 text-warning" />
            {t.offline}
          </p>
        ) : sala.code && url ? (
          <>
            <JoinQr url={url} label={t.qr(sala.code)} className="size-52 tv:size-72" />
            <p className="text-caption text-text-secondary">
              {t.or}{" "}
              <span className="font-semibold text-text-primary">
                {displayUrl(url).split("?")[0]}
              </span>
            </p>
            <p className="flex flex-col items-center gap-1">
              <span className="eyebrow">{t.code}</span>
              <span
                data-testid="sala-code"
                className="text-aura font-display text-display font-semibold tracking-[0.18em]"
              >
                {sala.code}
              </span>
            </p>
          </>
        ) : (
          <p role="status" className="py-16 text-body text-text-secondary">
            {t.opening}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-aura font-display text-display font-semibold">{title}</h1>
          {pitch ? <p className="text-lead text-text-secondary">{pitch}</p> : null}
        </header>
        <div className="flex flex-col gap-3">
          <h2 className="eyebrow">
            {t.players} · {sala.players.length}/{max}
          </h2>
          {sala.players.length === 0 ? (
            <p className="text-body text-text-secondary">{t.waiting}</p>
          ) : (
            <ul className="flex flex-wrap gap-2.5">
              {sala.players.map((player) => (
                <li key={player.id}>
                  <PlayerChip player={player} away={t.away} />
                </li>
              ))}
            </ul>
          )}
        </div>
        {children}
        <div className="flex flex-wrap items-center gap-4">
          <FocusableButton
            className={buttonVariants({ size: "lg" })}
            disabled={missing > 0}
            onClick={onStart}
          >
            {t.start}
          </FocusableButton>
          {missing > 0 ? (
            <p role="status" className="text-body text-text-secondary">
              {t.need(missing)}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}

/** Ficha de un jugador: su color y su nombre. */
export function PlayerChip({
  player,
  away,
  className,
}: {
  player: SalaPlayer;
  away?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "glass-subtle inline-flex items-center gap-2.5 rounded-full py-1.5 pr-4 pl-1.5 text-body font-semibold",
        !player.connected && "opacity-50",
        className,
      )}
    >
      <span
        aria-hidden
        className="grid size-8 place-items-center rounded-full text-caption font-bold text-bg"
        style={{ backgroundColor: player.color }}
      >
        {player.name.slice(0, 1).toUpperCase()}
      </span>
      {player.name}
      {!player.connected && away ? (
        <span className="text-caption font-normal text-text-secondary">· {away}</span>
      ) : null}
    </span>
  );
}

/** Código de la sala en una esquina durante la partida, para quien llega tarde o se cayó. */
export function SalaCode({ code, className }: { code: string | null; className?: string }) {
  const t = copy[useLocale()];
  if (!code) return null;
  return (
    <p
      className={cn(
        "glass-subtle inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-caption text-text-secondary",
        className,
      )}
    >
      <Smartphone aria-hidden className="size-4" />
      {t.code}
      <span className="font-display text-body font-semibold tracking-[0.2em] text-text-primary">
        {code}
      </span>
    </p>
  );
}
