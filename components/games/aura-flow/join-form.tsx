"use client";

import { useId, useState, type FormEvent } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import type { Profile } from "@/lib/games/aura-flow/client/session";
import { MAX_NAME_LENGTH } from "@/lib/games/aura-flow/constants";
import { AURA_PALETTE } from "@/lib/games/aura-flow/palette";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { AuraOrb } from "./aura-orb";
import { Spinner } from "./status";

const copy = defineCopy({
  es: {
    room: (code: string) => `Sala ${code}`,
    title: "¿Cómo te llamamos?",
    name: "Tu nombre",
    placeholder: "Ej.: Sofi",
    color: "Tu color de aura",
    joining: "Entrando…",
    join: "Entrar a la sala",
  },
  en: {
    room: (code: string) => `Room ${code}`,
    title: "What should we call you?",
    name: "Your name",
    placeholder: "E.g.: Sam",
    color: "Your aura color",
    joining: "Joining…",
    join: "Join the room",
  },
});

export interface JoinFormProps {
  code: string;
  initialProfile?: Profile | null;
  busy?: boolean;
  error?: string | null;
  onSubmit: (profile: Profile) => void;
}

/** Entrada a la sala desde el celular: nombre y color de aura. Sin cuenta ni datos personales. */
export function JoinForm({ code, initialProfile, busy = false, error, onSubmit }: JoinFormProps) {
  const [name, setName] = useState(initialProfile?.name ?? "");
  const [color, setColor] = useState(initialProfile?.color ?? 0);
  const nameId = useId();
  const errorId = useId();
  const trimmed = name.trim();
  const locale = useLocale();
  const t = copy[locale];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!trimmed || busy) return;
    onSubmit({ name: trimmed, color });
  };

  return (
    <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-8" noValidate>
      <header className="flex flex-col items-center gap-4 text-center">
        <AuraOrb name={trimmed || "?"} color={color} size="lg" showName={false} />
        <div>
          <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">
            {t.room(code)}
          </p>
          <h1 className="font-display text-title font-semibold">{t.title}</h1>
        </div>
      </header>

      <div className="flex flex-col gap-2">
        <label htmlFor={nameId} className="text-body font-medium">
          {t.name}
        </label>
        <input
          id={nameId}
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="nickname"
          autoCapitalize="words"
          enterKeyHint="go"
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          placeholder={t.placeholder}
          className="h-14 rounded-lg border border-white/12 bg-surface-2 px-4 text-lead text-text-primary placeholder:text-text-secondary/60 focus:border-transparent"
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-body font-medium">{t.color}</legend>
        <div className="grid grid-cols-4 gap-3">
          {AURA_PALETTE.map((option, index) => (
            <label
              key={option.hex}
              className="group relative flex cursor-pointer flex-col items-center gap-1"
            >
              <input
                type="radio"
                name="color"
                value={index}
                checked={color === index}
                onChange={() => setColor(index)}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "size-12 rounded-full transition-transform duration-(--duration-fast) peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-aura-1",
                  color === index
                    ? "scale-110 ring-2 ring-text-primary ring-offset-4 ring-offset-bg"
                    : "opacity-80",
                )}
                style={{
                  background: `radial-gradient(circle at 32% 28%, #fff 0%, ${option.hex} 40%, color-mix(in oklab, ${option.hex} 55%, #07070b) 100%)`,
                  boxShadow: `0 0 18px -4px ${option.hex}`,
                }}
              />
              <span className="text-caption text-text-secondary">{option.name[locale]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="rounded-md bg-danger/15 px-4 py-3 text-body text-text-primary"
        >
          {error}
        </p>
      ) : null}

      <Button type="submit" variant="primary" size="lg" disabled={!trimmed || busy}>
        {busy ? (
          <>
            <Spinner className="size-5 border-bg/30 border-t-bg" /> {t.joining}
          </>
        ) : (
          t.join
        )}
      </Button>
    </form>
  );
}
