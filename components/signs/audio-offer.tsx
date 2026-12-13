"use client";

import { FlaskConical, Mic } from "lucide-react";
import { useState } from "react";

import { useCopy } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import type { SignSourceStatus } from "@/lib/signs/sources";
import { cn } from "@/lib/utils/cn";

import { signsCopy } from "./copy";

export type AudioChoice = "microphone" | "model";

const smallButton = cn(
  "inline-flex min-h-8 items-center justify-center gap-1.5 rounded-full px-3 text-[0.75rem] font-semibold outline-none",
  "transition-[background-color,color,transform] duration-(--duration-fast) ease-(--ease-standard) active:[transform:scale(0.96)]",
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-aura-1",
  "data-[focused=true]:bg-white data-[focused=true]:text-black [&_svg]:size-3.5 [&_svg]:shrink-0",
);
const quiet = "bg-white/10 text-text-primary inset-ring inset-ring-white/14 hover:bg-white/16";
const strong = "bg-aura text-bg hover:brightness-110";

/** Punto que late mientras el micrófono (o el modelo) está escuchando. */
export function ListeningDot({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        active ? "bg-live motion-safe:animate-pulse" : "bg-white/30",
      )}
    />
  );
}

/** Estado de una fuente de audio en una línea: abriendo, bajando el modelo, escuchando. */
export function SourceStatusLine({ status }: { status: SignSourceStatus }) {
  const t = useCopy(signsCopy);
  if (status.state === "error" && status.error) {
    return (
      <p role="alert" className="text-[0.75rem] leading-snug text-warning">
        {t.errors[status.error]}
      </p>
    );
  }
  const text =
    status.state === "listening"
      ? t.listening
      : status.state === "loading"
        ? status.progress
          ? t.loadingModel(Math.round(status.progress * 100))
          : t.preparing
        : status.state === "starting"
          ? t.starting
          : null;
  if (!text) return null;
  return (
    <p
      role="status"
      data-sign-source-state={status.state}
      className="flex items-center justify-center gap-1.5 text-[0.75rem] font-semibold text-text-primary"
    >
      <ListeningDot active={status.state === "listening"} />
      {text}
    </p>
  );
}

/**
 * Ofrece las fuentes de audio cuando no hay subtítulos. Antes de abrir el micrófono o de
 * bajar el modelo explica en palabras simples qué va a pasar y pide una confirmación.
 */
export function AudioOffer({
  microphone,
  model,
  onChoose,
  focusPrefix,
}: {
  microphone: boolean;
  model: boolean;
  onChoose: (choice: AudioChoice) => void;
  focusPrefix: string;
}) {
  const t = useCopy(signsCopy);
  const [asking, setAsking] = useState<AudioChoice | null>(null);
  if (!microphone && !model) {
    return <p className="text-[0.75rem] leading-snug text-text-secondary">{t.micUnsupported}</p>;
  }
  if (asking) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-[0.75rem] leading-snug text-text-secondary">
          {asking === "microphone" ? `${t.audioMicHint} ${t.micExplain}` : t.audioModelHint}
        </p>
        <div className="flex flex-wrap justify-center gap-1.5">
          <FocusableButton
            focusKey={`${focusPrefix}:confirm`}
            remember={false}
            onClick={() => {
              setAsking(null);
              onChoose(asking);
            }}
            className={cn(smallButton, strong)}
          >
            {asking === "microphone" ? t.micAllow : t.audioModelStart}
          </FocusableButton>
          <FocusableButton
            focusKey={`${focusPrefix}:cancel`}
            remember={false}
            onClick={() => setAsking(null)}
            className={cn(smallButton, quiet)}
          >
            {t.notNow}
          </FocusableButton>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-center text-[0.72rem] font-semibold tracking-wide text-text-secondary uppercase">
        {t.audioTitle}
      </p>
      {microphone && (
        <FocusableButton
          focusKey={`${focusPrefix}:microphone`}
          remember={false}
          onClick={() => setAsking("microphone")}
          className={cn(smallButton, quiet)}
        >
          <Mic aria-hidden />
          {t.audioMic}
        </FocusableButton>
      )}
      {model && (
        <FocusableButton
          focusKey={`${focusPrefix}:model`}
          remember={false}
          onClick={() => setAsking("model")}
          className={cn(smallButton, quiet, "h-auto py-1.5 whitespace-normal")}
        >
          <FlaskConical aria-hidden />
          {t.audioModel}
        </FocusableButton>
      )}
    </div>
  );
}

export { quiet as quietButton, smallButton, strong as strongButton };
