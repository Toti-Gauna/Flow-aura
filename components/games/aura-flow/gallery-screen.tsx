"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { useSpatialNavigation } from "@/lib/device/spatial-navigation";
import {
  readGallery,
  removeFromGallery,
  type GalleryEntry,
} from "@/lib/games/aura-flow/client/gallery";
import { createBrowserStore, type KeyValueStore } from "@/lib/games/aura-flow/client/storage";
import { cn } from "@/lib/utils/cn";

import { AuraBackdrop } from "./aura-backdrop";
import { DrawingPreview, Timelapse } from "./drawing-views";

let store: KeyValueStore | null = null;
let snapshot: GalleryEntry[] | null = null;
const listeners = new Set<() => void>();
const getStore = () => (store ??= createBrowserStore());
const read = () => (snapshot ??= readGallery(getStore()));
const EMPTY: GalleryEntry[] = [];

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function remove(id: string) {
  snapshot = removeFromGallery(getStore(), id);
  for (const listener of [...listeners]) listener();
}

/**
 * Galería de esta pantalla: los dibujos que el equipo guardó al final de cada partida.
 * Viven solo en este dispositivo. Se navega con el control remoto.
 */
export function GalleryScreen() {
  const entries = useSyncExternalStore(subscribe, read, () => EMPTY);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useSpatialNavigation(containerRef);
  const selected = entries.find((entry) => entry.id === selectedId) ?? entries[0] ?? null;

  return (
    <div
      ref={containerRef}
      className="relative isolate flex min-h-dvh flex-col gap-8 overflow-hidden px-[max(var(--safe-x),2rem)] py-[max(var(--safe-y),2rem)]"
    >
      <AuraBackdrop />
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-caption tracking-[0.3em] text-text-secondary uppercase">Aura Flow</p>
          <h1 className="font-display text-headline font-semibold">Galería</h1>
          <p className="text-body text-text-secondary">
            Los dibujos guardados en esta pantalla. No salen de este dispositivo.
          </p>
        </div>
        <Link href="/games/aura-flow/board" className={buttonVariants({ variant: "primary" })}>
          Volver a jugar
        </Link>
      </header>

      {entries.length === 0 ? (
        <main id="main" className="grid flex-1 place-items-center">
          <p className="max-w-md text-center text-lead text-text-secondary">
            Todavía no hay dibujos. Al terminar una partida, tocá «Guardar en la galería».
          </p>
        </main>
      ) : (
        <main
          id="main"
          className="grid min-h-0 flex-1 gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
        >
          {selected ? (
            <section aria-labelledby="gallery-selected" className="flex flex-col gap-4">
              <Timelapse
                key={selected.id}
                strokes={selected.strokes}
                role="img"
                aria-label={`Timelapse de «${selected.word}»`}
                className="w-full"
              />
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 id="gallery-selected" className="text-lead">
                  <span className="font-display font-semibold">«{selected.word}»</span>{" "}
                  <span className="text-text-secondary">
                    de {selected.drawer || "alguien"} ·{" "}
                    {new Date(selected.savedAt).toLocaleDateString("es-AR")}
                  </span>
                </h2>
                {confirming ? (
                  <div role="group" aria-label="Confirmar borrado" className="flex gap-2">
                    <Button variant="ghost" onClick={() => setConfirming(false)}>
                      Cancelar
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => {
                        remove(selected.id);
                        setConfirming(false);
                        setSelectedId(null);
                      }}
                    >
                      Borrar
                    </Button>
                  </div>
                ) : (
                  <Button variant="ghost" onClick={() => setConfirming(true)}>
                    Borrar de la galería
                  </Button>
                )}
              </div>
            </section>
          ) : null}
          <ul aria-label="Dibujos guardados" className="grid content-start gap-4 sm:grid-cols-2">
            {entries.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  aria-pressed={entry.id === selected?.id}
                  onClick={() => {
                    setSelectedId(entry.id);
                    setConfirming(false);
                  }}
                  className={cn(
                    "flex w-full flex-col gap-2 rounded-xl border p-2 text-left transition-[border-color,transform] duration-(--duration-fast) focus-visible:scale-[1.02]",
                    entry.id === selected?.id
                      ? "border-brand-violet/70 bg-surface-1"
                      : "border-white/8 bg-surface-1/60 hover:border-white/20",
                  )}
                >
                  <DrawingPreview strokes={entry.strokes} aria-hidden className="w-full" />
                  <span className="px-1 text-body font-semibold">«{entry.word}»</span>
                </button>
              </li>
            ))}
          </ul>
        </main>
      )}
    </div>
  );
}
