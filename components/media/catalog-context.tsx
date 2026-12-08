"use client";

import { createContext, useContext, type ReactNode } from "react";

const GenreContext = createContext<Record<string, string>>({});

/** Nombres de género (id → nombre) para las tarjetas y previews de una pantalla. */
export function GenreNamesProvider({
  genres,
  children,
}: {
  genres: Record<string, string>;
  children: ReactNode;
}) {
  return <GenreContext.Provider value={genres}>{children}</GenreContext.Provider>;
}

export function useGenreNames(ids: readonly string[], limit = 3): string[] {
  const names = useContext(GenreContext);
  return ids.slice(0, limit).map((id) => names[id] ?? id);
}
