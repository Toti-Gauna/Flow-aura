import { z } from "zod";

import { StrokeSchema, type Stroke } from "../protocol";
import type { KeyValueStore } from "./storage";

/**
 * Galería de dibujos guardados en ESTA pantalla (localStorage de la TV). Nada se guarda
 * salvo que el equipo toque "Guardar en la galería"; no viaja a ningún servidor.
 */

export const GALLERY_KEY = "aura-flow:gallery";
export const GALLERY_MAX_ENTRIES = 24;
/** Presupuesto aproximado en caracteres (localStorage suele permitir ~5 MB). */
export const GALLERY_MAX_CHARS = 1_500_000;

const GalleryEntrySchema = z.object({
  id: z.string(),
  word: z.string(),
  category: z.string(),
  drawer: z.string(),
  savedAt: z.number(),
  strokes: z.array(StrokeSchema),
});

export type GalleryEntry = z.infer<typeof GalleryEntrySchema>;

export function readGallery(store: KeyValueStore): GalleryEntry[] {
  const raw = store.get(GALLERY_KEY);
  if (!raw) return [];
  try {
    const parsed = z.array(GalleryEntrySchema).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function write(store: KeyValueStore, entries: GalleryEntry[]): void {
  store.set(GALLERY_KEY, JSON.stringify(entries));
}

/** Id estable de un dibujo: sala + ronda + palabra (guardar dos veces no lo duplica). */
export function galleryId(code: string, round: number, word: string): string {
  return `${code}-${round}-${word}`;
}

export function isSaved(store: KeyValueStore, id: string): boolean {
  return readGallery(store).some((entry) => entry.id === id);
}

/** Guarda al principio; si no entra, descarta los más viejos. */
export function saveToGallery(
  store: KeyValueStore,
  entry: Omit<GalleryEntry, "strokes"> & { strokes: readonly Stroke[] },
): GalleryEntry[] {
  const fresh: GalleryEntry = { ...entry, strokes: [...entry.strokes] };
  let entries = [fresh, ...readGallery(store).filter((e) => e.id !== entry.id)].slice(
    0,
    GALLERY_MAX_ENTRIES,
  );
  while (entries.length > 1 && JSON.stringify(entries).length > GALLERY_MAX_CHARS) {
    entries = entries.slice(0, -1);
  }
  write(store, entries);
  return entries;
}

export function removeFromGallery(store: KeyValueStore, id: string): GalleryEntry[] {
  const entries = readGallery(store).filter((entry) => entry.id !== id);
  write(store, entries);
  return entries;
}
