"use client";

import { Volume2, VolumeX } from "lucide-react";

import { useCopy } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { useSound } from "./use-sound";

const copy = defineCopy({
  es: { label: "Sonidos de la interfaz", on: "Sonidos", off: "Sin sonidos" },
  en: { label: "Interface sounds", on: "Sounds", off: "Sounds off" },
});

/**
 * Enciende o silencia los sonidos de la interfaz (se recuerda en `flow-aura:sound`). Va en
 * "Mi cuenta" y en las pantallas de ingreso. Movimiento reducido no silencia: son
 * preferencias distintas.
 */
export function SoundToggle({ focusKey, className }: { focusKey?: string; className?: string }) {
  const t = useCopy(copy);
  const { muted, toggle } = useSound();
  const Icon = muted ? VolumeX : Volume2;
  return (
    <FocusableButton
      focusKey={focusKey}
      aria-label={t.label}
      aria-pressed={!muted}
      // El propio botón confirma con un sonido al encender: sin el `select` genérico encima.
      data-sound="off"
      onClick={toggle}
      className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "gap-2", className)}
    >
      <Icon aria-hidden className="size-4" />
      {muted ? t.off : t.on}
    </FocusableButton>
  );
}
