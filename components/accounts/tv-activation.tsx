"use client";

import { ExternalLink, RefreshCw, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { JoinQr } from "@/components/games/aura-flow/join-qr";
import { FocusableButton, setFocus } from "@/components/tv";
import { buttonVariants } from "@/components/ui";
import {
  accountErrorMessage,
  accountsBackend,
  adoptSnapshot,
  deviceName,
  formatUserCode,
  type ActivationTicket,
} from "@/lib/accounts";
import { useDeviceTier } from "@/lib/device";
import { cn } from "@/lib/utils/cn";

import { activationPath, activationUrl } from "./activation-url";

type Phase =
  | { kind: "loading" }
  /** `receivedAt`: hora (ms) en que llegó el código, para la cuenta regresiva. */
  | { kind: "waiting"; ticket: ActivationTicket; receivedAt: number }
  | { kind: "ended"; message: string };

function useCountdown(expiresAt: string | null, receivedAt: number): number {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!expiresAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);
  return expiresAt ? Math.max(0, Date.parse(expiresAt) - Math.max(now ?? 0, receivedAt)) : 0;
}

function formatRemaining(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * Activación por código: la TV muestra un código y un QR, y espera a que alguien con sesión
 * lo apruebe desde el celular o la compu (`/activar`). Al aprobarse, queda con sesión y va a
 * los perfiles. Sirve también en desktop, para ingresar sin tipear la contraseña.
 */
export function TvActivation({ className }: { className?: string }) {
  const router = useRouter();
  const tier = useDeviceTier();
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [origin, setOrigin] = useState("");
  const remaining = useCountdown(
    phase.kind === "waiting" ? phase.ticket.expiresAt : null,
    phase.kind === "waiting" ? phase.receivedAt : 0,
  );
  const demo = accountsBackend().kind === "device";

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    const backend = accountsBackend();
    const end = (message: string) => {
      if (!cancelled) setPhase({ kind: "ended", message });
    };

    const poll = (ticket: ActivationTicket, interval: number) => {
      timer = window.setTimeout(async () => {
        if (cancelled) return;
        try {
          const result = await backend.pollActivation(ticket.deviceCode);
          if (cancelled) return;
          if (result.status === "approved") {
            adoptSnapshot(result.snapshot);
            router.push("/perfiles");
          } else if (result.status === "pending") poll(ticket, interval);
          else if (result.status === "slow_down") poll(ticket, interval + 5);
          else if (result.status === "denied") end("Rechazaron la activación. Pedí otro código.");
          else end("El código venció. Pedí otro para seguir.");
        } catch {
          // Sin red: se reintenta con calma.
          poll(ticket, interval * 2);
        }
      }, interval * 1000);
    };

    backend
      .startActivation(tier, deviceName(navigator.userAgent, tier))
      .then((ticket) => {
        if (cancelled) return;
        setOrigin(window.location.origin);
        setPhase({ kind: "waiting", ticket, receivedAt: Date.now() });
        poll(ticket, ticket.interval);
      })
      .catch((error: unknown) => end(accountErrorMessage(error)));

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [round, tier, router]);

  const expired = phase.kind === "waiting" && remaining === 0;
  const ticket = phase.kind === "waiting" && !expired ? phase.ticket : null;
  const message =
    phase.kind === "ended" ? phase.message : expired ? "El código venció. Pedí otro." : null;
  const url = ticket ? activationUrl(origin, ticket.userCode) : "";

  // Con el control, si el código venció o lo rechazaron, el foco va a pedir otro.
  const ended = message !== null;
  useEffect(() => {
    if (ended && tier === "tv") setFocus("activation:retry");
  }, [ended, tier]);
  const shortUrl = origin ? activationUrl(origin).replace(/^https?:\/\//, "") : "";

  return (
    <section
      aria-labelledby="activation-title"
      className={cn(
        "glass flex flex-col items-center gap-6 rounded-[2rem] p-6 text-center sm:p-8 tv:flex-row tv:justify-between tv:gap-12 tv:p-10 tv:text-left",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col items-center gap-5 tv:flex-1 tv:items-start">
        <h2
          id="activation-title"
          className="flex items-center gap-2 font-display text-title font-semibold"
        >
          <Smartphone aria-hidden className="size-6 text-aura-1" />
          Ingresá con el celular
        </h2>
        <ol className="flex flex-col gap-2 text-body text-text-secondary">
          <li>
            1. Entrá a <strong className="text-text-primary">{shortUrl || "…/activar"}</strong> o
            escaneá el QR.
          </li>
          <li>2. Ingresá con tu cuenta y escribí este código:</li>
        </ol>
        <p
          aria-live="polite"
          aria-label={
            ticket ? `Código ${formatUserCode(ticket.userCode).split("").join(" ")}` : undefined
          }
          className={cn(
            "font-display text-[2.5rem] leading-none font-semibold tracking-[0.18em] whitespace-nowrap text-text-primary tabular-nums tv:text-[4rem]",
            !ticket && "opacity-40",
          )}
        >
          {ticket ? formatUserCode(ticket.userCode) : "····-····"}
        </p>
        {ticket ? (
          <p className="text-caption text-text-secondary tv:text-body" aria-live="off">
            Esperando la aprobación · vence en {formatRemaining(remaining)}
          </p>
        ) : message ? (
          <p role="alert" className="text-body text-text-secondary">
            {message}
          </p>
        ) : (
          <p className="text-caption text-text-secondary">Pidiendo un código…</p>
        )}
        <div className="flex flex-wrap justify-center gap-3 tv:justify-start">
          {message && (
            <FocusableButton
              focusKey="activation:retry"
              initialFocus
              onClick={() => {
                setPhase({ kind: "loading" });
                setRound((value) => value + 1);
              }}
              className={buttonVariants({ variant: "primary" })}
            >
              <RefreshCw aria-hidden />
              Pedir otro código
            </FocusableButton>
          )}
          {demo && ticket && (
            <a
              href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${activationPath(ticket.userCode)}`}
              target="_blank"
              rel="noopener"
              className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "tv:hidden")}
            >
              <ExternalLink aria-hidden />
              Abrir en otra pestaña
            </a>
          )}
        </div>
        {demo && (
          <p className="max-w-sm text-caption text-text-secondary tv:max-w-md">
            Demo sin servidor: la cuenta vive en este navegador, así que el código se aprueba desde
            otra pestaña.
          </p>
        )}
      </div>
      <div className="w-44 shrink-0 sm:w-52 tv:w-60">
        {ticket ? (
          <JoinQr
            url={url}
            label={`QR para activar con el código ${formatUserCode(ticket.userCode)}`}
          />
        ) : (
          <div aria-hidden className="aspect-square rounded-xl bg-white/6" />
        )}
      </div>
    </section>
  );
}
