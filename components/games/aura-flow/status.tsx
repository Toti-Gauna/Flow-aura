"use client";

import type { ReactNode } from "react";

import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { buttonVariants } from "@/components/ui/button";
import { BASE_PATH, phonePath } from "@/lib/games/aura-flow/client/demo";
import type { EndReason } from "@/lib/games/aura-flow/client/session";
import type { TransportStatus } from "@/lib/games/aura-flow/realtime/transport";
import { defineCopy } from "@/lib/i18n/copy";
import { localizePath } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils/cn";

const copy = defineCopy({
  es: {
    reconnecting: "Reconectando…",
    connecting: "Conectando…",
    ended: {
      kicked: {
        title: "Te sacaron de la sala",
        body: "Quien maneja la partida te quitó del equipo.",
      },
      left: { title: "Saliste de la sala", body: "Podés volver a entrar cuando quieras." },
      room_closed: { title: "La sala se cerró", body: "Estuvo inactiva demasiado tiempo." },
      room_not_found: {
        title: "No encontramos esa sala",
        body: "Revisá el código en la TV: son 4 letras.",
      },
      replaced: {
        title: "Abriste Aura Flow en otro lado",
        body: "Tu lugar en la sala sigue en la otra pestaña o dispositivo.",
      },
      abuse: { title: "Conexión cortada", body: "Se enviaron demasiados mensajes seguidos." },
      blocked: {
        title: "Demasiados intentos",
        body: "Se probaron muchos códigos que no existen. Esperá unos minutos y volvé a intentar.",
      },
      connection_lost: {
        title: "Se perdió la conexión",
        body: "Volvé a entrar para seguir jugando.",
      },
    } satisfies Record<EndReason, { title: string; body: string }>,
    rejoin: "Volver a entrar",
    otherCode: "Entrar con otro código",
  },
  en: {
    reconnecting: "Reconnecting…",
    connecting: "Connecting…",
    ended: {
      kicked: {
        title: "You were removed from the room",
        body: "The game's host took you off the team.",
      },
      left: { title: "You left the room", body: "You can join again whenever you want." },
      room_closed: { title: "The room closed", body: "It was idle for too long." },
      room_not_found: {
        title: "We couldn't find that room",
        body: "Check the code on the TV: it's 4 letters.",
      },
      replaced: {
        title: "You opened Aura Flow somewhere else",
        body: "Your spot in the room continues in the other tab or device.",
      },
      abuse: { title: "Connection cut", body: "Too many messages were sent in a row." },
      blocked: {
        title: "Too many attempts",
        body: "Many codes that don't exist were tried. Wait a few minutes and try again.",
      },
      connection_lost: { title: "Connection lost", body: "Join again to keep playing." },
    },
    rejoin: "Join again",
    otherCode: "Join with another code",
  },
});

/** Aviso fijo mientras se recupera la conexión. El juego sigue al volver. */
export function ConnectionBanner({ connection }: { connection: TransportStatus | undefined }) {
  const visible = connection === "reconnecting" || connection === "connecting";
  const t = copy[useLocale()];
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 flex justify-center transition-[opacity,transform] duration-(--duration-base)",
        visible ? "opacity-100" : "-translate-y-4 opacity-0",
      )}
    >
      {visible ? (
        <span className="flex items-center gap-3 rounded-full border border-white/10 bg-surface-2/90 px-5 py-2 text-body shadow-glow-sm backdrop-blur">
          <Spinner className="size-4" />
          {connection === "reconnecting" ? t.reconnecting : t.connecting}
        </span>
      ) : null}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-6 animate-spin rounded-full border-2 border-white/15 border-t-aura-1 motion-reduce:animate-pulse",
        className,
      )}
    />
  );
}

/** Pantalla central para estados de carga o de fin de sesión. */
export function CenteredMessage({
  title,
  children,
  actions,
}: {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md animate-fade-up flex-col items-center gap-5 text-center">
      <h1 className="font-display text-title font-semibold">{title}</h1>
      {children ? <div className="text-lead text-text-secondary">{children}</div> : null}
      {actions ? <div className="flex flex-wrap justify-center gap-3">{actions}</div> : null}
    </div>
  );
}

export function EndedMessage({ reason, code }: { reason: EndReason; code: string | null }) {
  const locale = useLocale();
  const t = copy[locale];
  const message = t.ended[reason];
  const canRejoin = code !== null && (reason === "left" || reason === "connection_lost");
  return (
    <CenteredMessage
      title={message.title}
      actions={
        <>
          {canRejoin ? (
            <a
              href={`${BASE_PATH}${localizePath(phonePath(code), locale)}`}
              className={buttonVariants({ variant: "primary" })}
            >
              {t.rejoin}
            </a>
          ) : null}
          <Link href="/j" className={buttonVariants({ variant: canRejoin ? "ghost" : "primary" })}>
            {t.otherCode}
          </Link>
        </>
      }
    >
      {message.body}
    </CenteredMessage>
  );
}
