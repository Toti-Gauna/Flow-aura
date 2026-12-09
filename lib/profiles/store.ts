import { useSyncExternalStore } from "react";

import type { AuraPalette } from "@/lib/aura/extract";

/**
 * Perfiles del dispositivo hasta que existan cuentas (fase 9): cuatro fijos, cada uno con su
 * aura, y el elegido guardado en `localStorage`.
 */
export interface Profile {
  id: string;
  name: string;
  palette: AuraPalette;
  /** Abre Kids en lugar de la Home. */
  kids: boolean;
}

export const PROFILES: readonly Profile[] = [
  { id: "principal", name: "Principal", palette: ["#00ddb3", "#22d3ee", "#7b5cff"], kids: false },
  { id: "invitado", name: "Invitado", palette: ["#a78bfa", "#f472b6", "#60a5fa"], kids: false },
  { id: "familia", name: "Familia", palette: ["#fb923c", "#f43f5e", "#facc15"], kids: false },
  { id: "kids", name: "Kids", palette: ["#a3e635", "#facc15", "#38bdf8"], kids: true },
];

export const PROFILE_KEY = "flow-aura:profile";

const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return window.localStorage.getItem(PROFILE_KEY);
  } catch {
    return null;
  }
}

export function profileById(id: string | null): Profile | null {
  return PROFILES.find((profile) => profile.id === id) ?? null;
}

/** Adónde lleva elegir un perfil. */
export function profileHome(profile: Pick<Profile, "kids">): string {
  return profile.kids ? "/kids" : "/home";
}

export function setActiveProfile(id: string): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, id);
  } catch {
    // Sin almacenamiento: el perfil vale solo para esta visita.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === PROFILE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Perfil elegido en este dispositivo (en el servidor, ninguno). */
export function useActiveProfile(): Profile | null {
  const id = useSyncExternalStore(subscribe, read, () => null);
  return profileById(id);
}
