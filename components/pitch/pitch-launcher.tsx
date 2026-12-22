"use client";

import { Presentation } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useState, useTransition } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { setFocus } from "@/components/tv/spatial";
import { useTvFocusable } from "@/components/tv/use-tv-focusable";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

/** Clave de foco del botón en TV (el pitch le devuelve el foco al cerrarse). */
export const PITCH_LAUNCHER_KEY = "pitch:launcher";

// Solo el botón va en el JavaScript inicial de cada pantalla: el pitch (textos, diagramas,
// QR) se baja la primera vez que se lo pide, o antes si el puntero o el foco pasan por acá.
const loadDeck = () => import("./pitch-deck");
const PitchDeck = dynamic(() => loadDeck().then((mod) => mod.PitchDeck));

const copy = defineCopy({
  es: { text: "Pitch", label: "Pitch de Flow Aura" },
  en: { text: "Pitch", label: "Flow Aura pitch" },
});

/**
 * Botón flotante que abre el pitch de producto en diapositivas, a pantalla completa. Vive en el
 * grupo de botones flotantes del shell (junto a Voz y Gestos), así que no aparece en el player,
 * los juegos, Kids ni las pantallas de ingreso. En TV se alcanza con las flechas.
 */
export function PitchLauncher({ className }: { className?: string }) {
  const t = copy[useLocale()];
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  // Cada vez que se abre arranca de la portada (una instancia nueva del pitch).
  const [session, setSession] = useState(0);
  const [pending, startTransition] = useTransition();
  const { ref, tv } = useTvFocusable<HTMLButtonElement>({
    focusKey: PITCH_LAUNCHER_KEY,
    remember: false,
  });

  const returnFocus = useCallback(() => {
    if (tv) void setFocus(PITCH_LAUNCHER_KEY);
    else ref.current?.focus({ preventScroll: true });
  }, [ref, tv]);

  const preload = () => void loadDeck().catch(() => undefined);

  return (
    <>
      <button
        ref={ref}
        type="button"
        data-pitch-launcher
        // Fijo en pantalla: el foco de la TV no tiene que scrollear la página hasta acá.
        data-focus-static
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t.label}
        aria-busy={pending || undefined}
        title={t.label}
        onPointerEnter={preload}
        onFocus={preload}
        onClick={() =>
          startTransition(() => {
            setMounted(true);
            setSession((n) => n + 1);
            setOpen(true);
          })
        }
        className={cn(
          "glass-strong pointer-events-auto flex h-12 items-center gap-2 rounded-full px-4 text-body font-medium text-text-primary max-sm:px-3.5",
          "inset-ring inset-ring-aura-1/35 transition-transform duration-(--duration-fast) ease-(--ease-spring)",
          "hover:[transform:scale(1.05)] active:[transform:scale(0.95)]",
          "data-[focused=true]:[transform:scale(1.08)] data-[focused=true]:ring-2 data-[focused=true]:ring-aura-1",
          pending && "opacity-80",
          className,
        )}
      >
        <Presentation aria-hidden className="size-5 text-aura-1" />
        <span className="max-sm:sr-only">{t.text}</span>
      </button>
      {mounted && (
        <PitchDeck key={session} open={open} onOpenChange={setOpen} onReturnFocus={returnFocus} />
      )}
    </>
  );
}
