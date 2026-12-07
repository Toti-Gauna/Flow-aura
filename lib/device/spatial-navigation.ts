"use client";

import { useEffect, type RefObject } from "react";

/**
 * Navegación espacial para TV: las flechas del control remoto (o del teclado) mueven el
 * foco al elemento más cercano en esa dirección. La elección es una función pura
 * (`pickNext`) para poder testearla sin DOM.
 */

export type Direction = "up" | "down" | "left" | "right";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const KEY_TO_DIRECTION: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

/** Peso de la desviación lateral: favorece lo que está alineado con el foco actual. */
const ORTHOGONAL_WEIGHT = 2;

/** Índice del candidato más cercano en la dirección pedida, o -1 si no hay ninguno. */
export function pickNext(from: Box, candidates: readonly Box[], direction: Direction): number {
  const cx = from.x + from.width / 2;
  const cy = from.y + from.height / 2;
  let best = -1;
  let bestScore = Infinity;

  candidates.forEach((box, index) => {
    const bx = box.x + box.width / 2;
    const by = box.y + box.height / 2;
    let primary: number;
    let orthogonal: number;
    switch (direction) {
      case "right":
        primary = box.x - (from.x + from.width);
        orthogonal = Math.abs(by - cy);
        if (bx <= cx) return;
        break;
      case "left":
        primary = from.x - (box.x + box.width);
        orthogonal = Math.abs(by - cy);
        if (bx >= cx) return;
        break;
      case "down":
        primary = box.y - (from.y + from.height);
        orthogonal = Math.abs(bx - cx);
        if (by <= cy) return;
        break;
      case "up":
        primary = from.y - (box.y + box.height);
        orthogonal = Math.abs(bx - cx);
        if (by >= cy) return;
        break;
    }
    const score = Math.max(0, primary) + ORTHOGONAL_WEIGHT * orthogonal;
    if (score < bestScore) {
      bestScore = score;
      best = index;
    }
  });
  return best;
}

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusables(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => {
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function toBox(element: Element): Box {
  const rect = element.getBoundingClientRect();
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
}

/** Un campo de texto necesita las flechas para mover el cursor. */
function isTextField(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) return false;
  if (element.isContentEditable || element instanceof HTMLTextAreaElement) return true;
  return (
    element instanceof HTMLInputElement && !["button", "checkbox", "radio"].includes(element.type)
  );
}

/**
 * Activa la navegación espacial dentro de `containerRef`. Si nada tiene foco, la primera
 * flecha enfoca el elemento marcado con `data-autofocus` (o el primero disponible).
 */
export function useSpatialNavigation(
  containerRef: RefObject<HTMLElement | null>,
  enabled = true,
): void {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const direction = KEY_TO_DIRECTION[event.key];
      const container = containerRef.current;
      if (!direction || !container || event.altKey || event.ctrlKey || event.metaKey) return;
      const active = document.activeElement;
      if (isTextField(active)) return;

      const items = focusables(container);
      if (items.length === 0) return;
      event.preventDefault();

      if (!(active instanceof HTMLElement) || !container.contains(active)) {
        const preferred = container.querySelector<HTMLElement>("[data-autofocus]");
        (preferred && items.includes(preferred) ? preferred : items[0])!.focus();
        return;
      }
      const others = items.filter((item) => item !== active);
      const index = pickNext(toBox(active), others.map(toBox), direction);
      const next = others[index];
      if (next) {
        next.focus();
        next.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [containerRef, enabled]);
}
