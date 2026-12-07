import Link from "next/link";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { BASE_PATH, phonePath } from "@/lib/games/aura-flow/client/demo";
import type { EndReason } from "@/lib/games/aura-flow/client/session";
import type { TransportStatus } from "@/lib/games/aura-flow/realtime/transport";
import { cn } from "@/lib/utils/cn";

/** Aviso fijo mientras se recupera la conexión. El juego sigue al volver. */
export function ConnectionBanner({ connection }: { connection: TransportStatus | undefined }) {
  const visible = connection === "reconnecting" || connection === "connecting";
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
          {connection === "reconnecting" ? "Reconectando…" : "Conectando…"}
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

const ENDED_COPY: Record<EndReason, { title: string; body: string }> = {
  kicked: { title: "Te sacaron de la sala", body: "Quien maneja la partida te quitó del equipo." },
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
  connection_lost: { title: "Se perdió la conexión", body: "Volvé a entrar para seguir jugando." },
};

export function EndedMessage({ reason, code }: { reason: EndReason; code: string | null }) {
  const copy = ENDED_COPY[reason];
  const canRejoin = code !== null && (reason === "left" || reason === "connection_lost");
  return (
    <CenteredMessage
      title={copy.title}
      actions={
        <>
          {canRejoin ? (
            <a
              href={`${BASE_PATH}${phonePath(code)}`}
              className={buttonVariants({ variant: "primary" })}
            >
              Volver a entrar
            </a>
          ) : null}
          <Link href="/j" className={buttonVariants({ variant: canRejoin ? "ghost" : "primary" })}>
            Entrar con otro código
          </Link>
        </>
      }
    >
      {copy.body}
    </CenteredMessage>
  );
}
