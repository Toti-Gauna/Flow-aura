"use client";

import { LoaderCircle, Popcorn } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { FocusableButton, FocusableLink, NumberPad } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { defineCopy } from "@/lib/i18n/copy";
import type { PartyClient } from "@/lib/party/client";
import { LOCAL_PARTY, withParty } from "@/lib/party/links";
import { PARTY_CODE_LENGTH, type PartyError } from "@/lib/party/protocol";
import { watchHref } from "@/lib/player/playback";
import { useActiveProfile } from "@/lib/profiles";
import { cn } from "@/lib/utils/cn";

import { createPartyClient, partyMemberId } from "./party-connection";

const noop = () => () => {};

type Step =
  | { kind: "enter" }
  | { kind: "looking"; code: string; waiting: boolean }
  | { kind: "error"; reason: PartyError | "timeout" };

const copy = defineCopy({
  es: {
    errors: {
      "not-found": LOCAL_PARTY
        ? "No encontramos esa sala. En esta demo, la Watch Party funciona entre pestañas del mismo navegador: abrila con “Ver juntos” en otra pestaña."
        : "No encontramos esa sala. Revisá el código o pedile a quien la abrió que te lo pase de nuevo.",
      full: "La sala está llena (son hasta 12).",
      taken: "Ese código ya está en uso.",
      invalid: "El código tiene 6 números.",
      "slow-down": "Demasiados intentos. Probá de nuevo en un momento.",
      timeout: "La sala no respondió. Probá de nuevo en un momento.",
    } satisfies Record<PartyError | "timeout", string>,
    guest: "Invitado",
    title: "Sumate a una Watch Party",
    intro: "Escribí el código de 6 números que aparece en la pantalla de quien abrió la sala.",
    code: (digits: string) => `Código: ${digits || "vacío"}`,
    waiting: "Adentro. Esperando a que el anfitrión le dé play…",
    looking: "Buscando la sala…",
    cancel: "Cancelar",
    open: "¿Querés abrir una? Elegí un título y tocá “Ver juntos”.",
    home: "Ir al inicio",
  },
  en: {
    errors: {
      "not-found": LOCAL_PARTY
        ? "We couldn't find that room. In this demo, Watch Party works between tabs of the same browser: open it with “Watch together” in another tab."
        : "We couldn't find that room. Check the code or ask whoever opened it to send it again.",
      full: "The room is full (up to 12 people).",
      taken: "That code is already in use.",
      invalid: "The code has 6 digits.",
      "slow-down": "Too many attempts. Try again in a moment.",
      timeout: "The room didn't answer. Try again in a moment.",
    },
    guest: "Guest",
    title: "Join a Watch Party",
    intro: "Type the 6-digit code shown on the screen of whoever opened the room.",
    code: (digits: string) => `Code: ${digits || "empty"}`,
    waiting: "You're in. Waiting for the host to press play…",
    looking: "Looking for the room…",
    cancel: "Cancel",
    open: "Want to open one? Pick a title and tap “Watch together”.",
    home: "Go home",
  },
});

/** Hasta que el anfitrión manda qué se está viendo (si todavía no le dio play, se espera). */
const LOOKUP_TIMEOUT_MS = 12_000;

/**
 * `/party`: sumarse a una Watch Party con el código de 6 números (o desde el QR, con
 * `?code=`). Entra a la sala, espera a saber qué se está viendo y abre el player ahí.
 */
export function PartyJoin() {
  const router = useRouter();
  const profile = useActiveProfile();
  const fromUrl = useSyncExternalStore(
    noop,
    () => {
      const code = new URLSearchParams(window.location.search).get("code") ?? "";
      return /^\d{6}$/.test(code) ? code : "";
    },
    () => "",
  );
  const [typed, setTyped] = useState<string | null>(null);
  const code = typed ?? fromUrl;
  const [step, setStep] = useState<Step>({ kind: "enter" });
  const client = useRef<PartyClient | null>(null);
  const autoJoined = useRef(false);
  const t = copy[useLocale()];

  const stop = () => {
    client.current?.leave();
    client.current = null;
  };
  useEffect(() => stop, []);

  const look = (target: string) => {
    if (target.length !== PARTY_CODE_LENGTH) {
      setStep({ kind: "error", reason: "invalid" });
      return;
    }
    stop();
    setStep({ kind: "looking", code: target, waiting: false });
    const party = createPartyClient();
    client.current = party;
    const timeout = window.setTimeout(() => {
      if (client.current !== party) return;
      stop();
      setStep({ kind: "error", reason: "timeout" });
    }, LOOKUP_TIMEOUT_MS);
    party.onMessage((message) => {
      if (client.current !== party) return;
      if (message.t === "presence") {
        setStep({ kind: "looking", code: target, waiting: true });
      } else if (message.t === "state") {
        window.clearTimeout(timeout);
        const [season = 0, number = 0] = message.state.part.split("x").map(Number);
        const episode = season && number ? { season, number } : null;
        stop();
        router.push(withParty(watchHref(message.state.slug, episode), target, false));
      } else if (message.t === "error" || message.t === "ended") {
        window.clearTimeout(timeout);
        stop();
        setStep({ kind: "error", reason: message.t === "ended" ? "not-found" : message.reason });
      }
    });
    party.join(target, {
      id: partyMemberId(),
      name: (profile?.name ?? t.guest).slice(0, 24),
      color: profile?.palette[0] ?? "#00ddb3",
      host: false,
    });
  };

  // Desde el QR: con el código en la URL se entra sin tocar nada.
  useEffect(() => {
    if (!fromUrl || autoJoined.current) return;
    autoJoined.current = true;
    look(fromUrl);
  });

  const looking = step.kind === "looking";
  return (
    <section
      aria-labelledby="party-join-title"
      className="glass mx-auto my-8 flex w-[calc(100%-2*var(--page-inset))] max-w-md flex-col items-center gap-6 rounded-xl px-6 py-10 text-center sm:px-10 tv:my-0 desktop:my-14"
    >
      <span className="grid size-20 place-items-center rounded-full bg-aura-1/15 text-aura-1 shadow-glow-md inset-ring inset-ring-aura-1/40">
        <Popcorn aria-hidden className="size-10" />
      </span>
      <div className="flex flex-col gap-2">
        <h1 id="party-join-title" className="font-display text-headline font-semibold">
          {t.title}
        </h1>
        <p className="text-body text-text-secondary">{t.intro}</p>
      </div>

      <div role="group" aria-label={t.code(code.split("").join(" "))} className="flex gap-2">
        {Array.from({ length: PARTY_CODE_LENGTH }, (_, index) => (
          <span
            key={index}
            aria-hidden
            className={cn(
              "grid h-16 w-12 place-items-center rounded-md border-2 bg-black/25 font-display text-title font-semibold tabular-nums transition-colors",
              index < code.length ? "border-aura-1 bg-aura-1/12" : "border-white/15",
              index === code.length && !looking && "border-white/50",
            )}
          >
            {code[index] ?? ""}
          </span>
        ))}
      </div>

      <p role="status" aria-live="polite" className="min-h-6 text-body">
        {step.kind === "looking" ? (
          <span className="inline-flex items-center gap-2 text-text-secondary">
            <LoaderCircle aria-hidden className="size-5 animate-spin" />
            {step.waiting ? t.waiting : t.looking}
          </span>
        ) : step.kind === "error" ? (
          <span className="text-danger">{t.errors[step.reason]}</span>
        ) : null}
      </p>

      {looking ? (
        <FocusableButton
          focusKey="party-join:cancel"
          initialFocus
          onClick={() => {
            stop();
            setStep({ kind: "enter" });
          }}
          className={buttonVariants({ variant: "secondary" })}
        >
          {t.cancel}
        </FocusableButton>
      ) : (
        <div className="w-full max-w-xs">
          <NumberPad
            value={code}
            maxLength={PARTY_CODE_LENGTH}
            focusPrefix="party-join"
            onChange={(value) => {
              setTyped(value);
              if (step.kind === "error") setStep({ kind: "enter" });
            }}
            onSubmit={() => look(code)}
          />
        </div>
      )}

      <p className="text-caption text-text-secondary">
        {t.open}{" "}
        <FocusableLink
          href="/home"
          focusKey="party-join:home"
          className="font-semibold text-aura-1 underline-offset-4 hover:underline data-[focused=true]:underline"
        >
          {t.home}
        </FocusableLink>
      </p>
    </section>
  );
}
