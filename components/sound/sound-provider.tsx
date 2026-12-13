"use client";

import { useEffect } from "react";

import { isTextInput } from "@/lib/device/keys";
import { playSound, SOUND_NAMES, type SoundName, unlockSound } from "@/lib/sound";

/** Lo que suena con `select` al activarlo (salvo que el elemento pida otro con `data-sound`). */
const INTERACTIVE =
  'button, a[href], summary, [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"], input[type="checkbox"], input[type="radio"]';

/** Ventana (ms) en la que un cambio de foco se atribuye a la tecla que se acaba de apretar. */
const KEY_WINDOW = 120;
const MOVE_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"]);
const BACK_KEYS = new Set(["Escape", "GoBack", "BrowserBack"]);

const isSoundName = (value: string | undefined): value is SoundName =>
  SOUND_NAMES.includes(value as SoundName);

/** El sonido que pide el elemento o un ancestro: `data-sound="coin"`, o `"off"` para callarlo. */
function declaredSound(target: Element): SoundName | "off" | null {
  const value = target.closest<HTMLElement>("[data-sound]")?.dataset.sound;
  if (value === "off") return "off";
  return isSoundName(value) ? value : null;
}

/**
 * Cablea los sonidos de la interfaz en un solo lugar, sin tocar cada componente:
 *
 * - el primer gesto (toque, click o tecla) habilita el audio (política de autoplay);
 * - mover el foco con el teclado o el control remoto suena `tick`;
 * - activar un control (botón, link, pestaña, switch…) suena `select`;
 * - Escape / Back suena `back` (si no hay un diálogo abierto: ese suena `close`).
 *
 * Un elemento puede elegir su sonido con `data-sound="coin"` (cualquier nombre de
 * `SoundName`) o callarse con `data-sound="off"`; vale para todo lo que tenga adentro. Los
 * diálogos, sheets y toasts suenan desde sus primitivas (`components/ui`).
 */
export function SoundProvider() {
  useEffect(() => {
    let lastMoveKey = 0;

    const onPointerDown = () => unlockSound();
    const onKeyDown = (event: KeyboardEvent) => {
      unlockSound();
      if (MOVE_KEYS.has(event.key)) {
        lastMoveKey = performance.now();
        return;
      }
      if (!BACK_KEYS.has(event.key) || event.repeat) return;
      if (isTextInput(event.target)) return;
      // Con un diálogo abierto, Escape lo cierra: suena el `close` del diálogo.
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      playSound("back");
    };
    const onFocusIn = (event: FocusEvent) => {
      if (performance.now() - lastMoveKey > KEY_WINDOW) return;
      const target = event.target;
      if (!(target instanceof Element) || declaredSound(target) === "off") return;
      playSound("tick");
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest<HTMLElement>(INTERACTIVE);
      const declared = declaredSound(control ?? target);
      if (declared === "off") return;
      if (!control) {
        if (declared) playSound(declared);
        return;
      }
      if (control.matches(":disabled, [aria-disabled='true']")) return;
      playSound(declared ?? "select");
    };

    // En captura: suenan aunque el componente corte la propagación.
    window.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("focusin", onFocusIn, { capture: true });
    window.addEventListener("click", onClick, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, { capture: true });
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("focusin", onFocusIn, { capture: true });
      window.removeEventListener("click", onClick, { capture: true });
    };
  }, []);

  return null;
}
