"use client";

import { ExternalLink, RefreshCw, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

import { JoinQr } from "@/components/games/aura-flow/join-qr";
import { useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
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
import { defineCopy } from "@/lib/i18n/copy";
import { localizePath } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils/cn";

import { activationPath, activationUrl } from "./activation-url";

type Phase =
  | { kind: "loading" }
  /** `receivedAt`: hora (ms) en que llegó el código, para la cuenta regresiva. */
  | { kind: "waiting"; ticket: ActivationTicket; receivedAt: number }
  | { kind: "ended"; reason: "denied" | "expired" }
  | { kind: "failed"; error: unknown };

const copy = defineCopy({
  es: {
    denied: "Rechazaron la activación. Pedí otro código.",
    expired: "El código venció. Pedí otro para seguir.",
    title: "Ingresá con el celular",
    stepOneBefore: "1. Entrá a",
    stepOneAfter: "o escaneá el QR.",
    stepTwo: "2. Ingresá con tu cuenta y escribí este código:",
    code: (spelled: string) => `Código ${spelled}`,
    waiting: (left: string) => `Esperando la aprobación · vence en ${left}`,
    requesting: "Pidiendo un código…",
    retry: "Pedir otro código",
    newTab: "Abrir en otra pestaña",
    demo: "Demo sin servidor: la cuenta vive en este navegador, así que el código se aprueba desde otra pestaña.",
    qr: (code: string) => `QR para activar con el código ${code}`,
  },
  en: {
    denied: "The activation was denied. Ask for a new code.",
    expired: "The code expired. Ask for a new one to continue.",
    title: "Sign in with your phone",
    stepOneBefore: "1. Go to",
    stepOneAfter: "or scan the QR code.",
    stepTwo: "2. Sign in with your account and type this code:",
    code: (spelled: string) => `Code ${spelled}`,
    waiting: (left: string) => `Waiting for approval · expires in ${left}`,
    requesting: "Requesting a code…",
    retry: "Get a new code",
    newTab: "Open in another tab",
    demo: "Serverless demo: the account lives in this browser, so the code is approved from another tab.",
    qr: (code: string) => `QR code to activate with code ${code}`,
  },
});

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
  const locale = useLocale();
  const t = copy[locale];

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    const backend = accountsBackend();
    const end = (next: Phase) => {
      if (!cancelled) setPhase(next);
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
          else if (result.status === "denied") end({ kind: "ended", reason: "denied" });
          else end({ kind: "ended", reason: "expired" });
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
      .catch((error: unknown) => end({ kind: "failed", error }));

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [round, tier, router]);

  const expired = phase.kind === "waiting" && remaining === 0;
  const ticket = phase.kind === "waiting" && !expired ? phase.ticket : null;
  const message =
    phase.kind === "ended"
      ? t[phase.reason]
      : phase.kind === "failed"
        ? accountErrorMessage(phase.error, locale)
        : expired
          ? t.expired
          : null;
  const url = ticket ? activationUrl(origin, ticket.userCode, locale) : "";

  // Con el control, si el código venció o lo rechazaron, el foco va a pedir otro.
  const ended = message !== null;
  useEffect(() => {
    if (ended && tier === "tv") setFocus("activation:retry");
  }, [ended, tier]);
  const shortUrl = origin
    ? activationUrl(origin, undefined, locale).replace(/^https?:\/\//, "")
    : "";

  return (
    <section
      aria-labelledby="activation-title"
      className={cn(
        "glass flex flex-col items-center gap-6 rounded-xl p-6 text-center sm:p-8 tv:flex-row tv:justify-between tv:gap-12 tv:p-10 tv:text-left",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col items-center gap-5 tv:flex-1 tv:items-start">
        <h2
          id="activation-title"
          className="flex items-center gap-2 font-display text-title font-semibold"
        >
          <Smartphone aria-hidden className="size-6 text-aura-1" />
          {t.title}
        </h2>
        <ol className="flex flex-col gap-2 text-body text-text-secondary">
          <li>
            {t.stepOneBefore}{" "}
            <strong className="text-text-primary">{shortUrl || "…/activar"}</strong>{" "}
            {t.stepOneAfter}
          </li>
          <li>{t.stepTwo}</li>
        </ol>
        <p
          aria-live="polite"
          aria-label={
            ticket ? t.code(formatUserCode(ticket.userCode).split("").join(" ")) : undefined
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
            {t.waiting(formatRemaining(remaining))}
          </p>
        ) : message ? (
          <p role="alert" className="text-body text-text-secondary">
            {message}
          </p>
        ) : (
          <p className="text-caption text-text-secondary">{t.requesting}</p>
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
              {t.retry}
            </FocusableButton>
          )}
          {demo && ticket && (
            <a
              href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${localizePath(activationPath(ticket.userCode), locale)}`}
              target="_blank"
              rel="noopener"
              className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "tv:hidden")}
            >
              <ExternalLink aria-hidden />
              {t.newTab}
            </a>
          )}
        </div>
        {demo && <p className="max-w-sm text-caption text-text-secondary tv:max-w-md">{t.demo}</p>}
      </div>
      <div className="w-44 shrink-0 sm:w-52 tv:w-60">
        {ticket ? (
          <JoinQr url={url} label={t.qr(formatUserCode(ticket.userCode))} />
        ) : (
          <div
            aria-hidden
            className="aspect-square rounded-lg bg-white/6 inset-ring inset-ring-white/10"
          />
        )}
      </div>
    </section>
  );
}
