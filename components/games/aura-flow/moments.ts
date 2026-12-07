"use client";

import { useEffect, useState, type RefObject } from "react";

import type { AuraFlowClient } from "@/lib/games/aura-flow/client/session";

/**
 * Momentos de la partida que dependen de un evento y no del estado (el estado ya alcanza
 * para el acierto o el tiempo agotado): hoy, el "¡Casi!".
 */

/** Cuenta los intentos "¡Casi!" de la ronda; cada cambio dispara la animación de nuevo. */
export function useNearMoment(client: AuraFlowClient | null): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!client) return;
    return client.onEvent((event) => {
      if (event.type === "guess.feed" && event.near) setCount((value) => value + 1);
    });
  }, [client]);
  return count;
}

const SHAKE: Keyframe[] = [
  { transform: "none" },
  { transform: "translateX(-0.6%)" },
  { transform: "translateX(0.5%)" },
  { transform: "translateX(-0.35%)" },
  { transform: "translateX(0.2%)" },
  { transform: "none" },
];

/** Vibración leve del tablero (no corre con movimiento reducido). */
export function useShake(
  ref: RefObject<HTMLElement | null>,
  trigger: number,
  enabled: boolean,
): void {
  useEffect(() => {
    const element = ref.current;
    if (trigger === 0 || !enabled || !element || typeof element.animate !== "function") return;
    const animation = element.animate(SHAKE, { duration: 420, easing: "ease-out" });
    return () => animation.cancel();
  }, [ref, trigger, enabled]);
}
