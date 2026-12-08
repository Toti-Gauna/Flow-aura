"use client";

import { useEffect, useMemo, useRef } from "react";

import type { AuraPalette } from "@/lib/aura";

import { releaseFocusAura, setFocusAura, setPageAura } from "./tint-store";

/** Espera antes de re-teñir por hover: pasar el mouse por encima no tiñe la página. */
export const HOVER_TINT_DELAY_MS = 140;

/**
 * Handlers para que una tarjeta tiña la página mientras tiene foco (inmediato) o hover
 * (tras una pausa corta). Al salir vuelve al aura de la página.
 */
export function useAuraFocus(palette: AuraPalette) {
  const owner = useMemo(() => Symbol("aura-focus"), []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const paletteRef = useRef(palette);

  useEffect(() => {
    paletteRef.current = palette;
  }, [palette]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      releaseFocusAura(owner, true);
    },
    [owner],
  );

  return useMemo(() => {
    const cancel = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
    return {
      focus: () => {
        cancel();
        setFocusAura(owner, paletteRef.current);
      },
      hover: () => {
        cancel();
        timer.current = setTimeout(
          () => setFocusAura(owner, paletteRef.current),
          HOVER_TINT_DELAY_MS,
        );
      },
      leave: () => {
        cancel();
        releaseFocusAura(owner);
      },
    };
  }, [owner]);
}

/** La pantalla toma el aura de `palette` mientras está montado (null: aura de marca). */
export function usePageAura(palette: AuraPalette | null): void {
  useEffect(() => {
    setPageAura(palette);
    return () => setPageAura(null);
  }, [palette]);
}

/** Versión declarativa de `usePageAura` para Server Components. */
export function PageAura({ palette }: { palette: AuraPalette }) {
  usePageAura(palette);
  return null;
}
