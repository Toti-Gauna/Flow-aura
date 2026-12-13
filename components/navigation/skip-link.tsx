"use client";

import type { KeyboardEvent, ReactNode } from "react";

/**
 * "Saltar al contenido": el primer enlace de cada página, visible solo con foco de teclado.
 * Atiende Enter por su cuenta para que en TV la navegación con control remoto no se lo quede
 * (ahí Enter activa el elemento que tiene el foco espacial, no este enlace).
 */
export function SkipLink({ children }: { children: ReactNode }) {
  const onKeyDown = (event: KeyboardEvent<HTMLAnchorElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    event.stopPropagation();
    window.location.hash = "main";
    document.getElementById("main")?.focus();
  };

  return (
    <a
      href="#main"
      onKeyDown={onKeyDown}
      className="fixed top-3 left-3 z-[10000] [transform:translateY(-5rem)] rounded-md bg-surface-2 px-4 py-2 text-text-primary focus:[transform:none]"
    >
      {children}
    </a>
  );
}
