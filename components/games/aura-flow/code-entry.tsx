"use client";

import { useId, useState, type FormEvent } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { Button } from "@/components/ui/button";
import { phonePath } from "@/lib/games/aura-flow/client/demo";
import { ROOM_CODE_LENGTH } from "@/lib/games/aura-flow/constants";
import { RoomCodeSchema } from "@/lib/games/aura-flow/protocol";
import { defineCopy } from "@/lib/i18n/copy";

const copy = defineCopy({
  es: {
    unknown: "Ese código no existe: tiene que tener 4 letras.",
    invalid: "El código tiene 4 letras, como aparece en la TV.",
    title: "Entrá a la sala",
    intro: "Escribí el código que ves en la TV.",
    label: "Código de sala",
    next: "Continuar",
  },
  en: {
    unknown: "That code doesn't exist: it has to be 4 letters.",
    invalid: "The code has 4 letters, as shown on the TV.",
    title: "Join the room",
    intro: "Type the code you see on the TV.",
    label: "Room code",
    next: "Continue",
  },
});

export interface CodeEntryProps {
  /** Se llegó con un código que no tiene la forma correcta. */
  invalidCode?: boolean;
}

/** Entrada manual del código de 4 letras (para quien no puede escanear el QR). */
export function CodeEntry({ invalidCode = false }: CodeEntryProps) {
  const router = useRouter();
  const t = copy[useLocale()];
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(invalidCode ? t.unknown : null);
  const inputId = useId();
  const errorId = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = RoomCodeSchema.safeParse(value);
    if (!parsed.success) {
      setError(t.invalid);
      return;
    }
    router.push(phonePath(parsed.data));
  };

  return (
    <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-6" noValidate>
      <header className="flex flex-col gap-2 text-center">
        <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">Aura Flow</p>
        <h1 className="font-display text-title font-semibold">{t.title}</h1>
        <p className="text-body text-text-secondary">{t.intro}</p>
      </header>
      <label htmlFor={inputId} className="sr-only">
        {t.label}
      </label>
      <input
        id={inputId}
        value={value}
        onChange={(event) => {
          setValue(
            event.target.value
              .toUpperCase()
              .replace(/[^A-Z]/g, "")
              .slice(0, ROOM_CODE_LENGTH),
          );
          setError(null);
        }}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        inputMode="text"
        placeholder="ABCD"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="h-20 rounded-xl border border-white/12 bg-surface-2 text-center font-display text-[2.75rem] font-semibold tracking-[0.4em] text-text-primary uppercase placeholder:text-text-secondary/30 focus:border-transparent"
      />
      {error ? (
        <p id={errorId} role="alert" className="text-center text-body text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="primary" size="lg" disabled={value.length < ROOM_CODE_LENGTH}>
        {t.next}
      </Button>
    </form>
  );
}
