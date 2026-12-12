"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { resolveRealtimeUrl } from "@/lib/games/aura-flow/client/urls";
import {
  createGarabatoClient,
  type GarabatoClient,
  type GarabatoSnapshot,
} from "@/lib/games/garabato/client";
import { GARABATO_PATH } from "@/lib/games/garabato/protocol";

const SERVER_SNAPSHOT: GarabatoSnapshot = {
  status: "connecting",
  room: null,
  you: null,
  choices: [],
  word: null,
  chat: [],
  error: null,
  endsAt: 0,
};

/** El cliente de Garabato de esta pestaña (nace en el navegador) y su foto. */
export function useGarabato(): { client: GarabatoClient | null; state: GarabatoSnapshot } {
  const [client, setClient] = useState<GarabatoClient | null>(null);
  useEffect(() => {
    const base = resolveRealtimeUrl(process.env.NEXT_PUBLIC_REALTIME_URL, window.location);
    let storage: Storage | null = null;
    try {
      // Por pestaña: recargar vuelve al mismo lugar y dos pestañas son dos personas.
      storage = window.sessionStorage;
    } catch {
      storage = null;
    }
    const created = createGarabatoClient({ url: `${base}${GARABATO_PATH}`, storage });
    created.resume();
    // El cliente es un recurso externo que nace con el efecto (necesita `window`).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setClient(created);
    return () => created.dispose();
  }, []);
  const state = useSyncExternalStore(
    useCallback((listener: () => void) => client?.subscribe(listener) ?? (() => {}), [client]),
    () => client?.getSnapshot() ?? SERVER_SNAPSHOT,
    () => SERVER_SNAPSHOT,
  );
  return { client, state };
}

/** Segundos que le quedan a la fase (0 si no tiene reloj). */
export function useSecondsLeft(endsAt: number): number {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const tick = () =>
      setLeft(endsAt > 0 ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : 0);
    tick();
    if (endsAt <= 0) return;
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [endsAt]);
  return left;
}
