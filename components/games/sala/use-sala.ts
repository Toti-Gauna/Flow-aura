"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { BASE_PATH, STATIC_SITE } from "@/lib/games/aura-flow/client/demo";
import { isLoopback, resolveJoinBase, resolveRealtimeUrl } from "@/lib/games/aura-flow/client/urls";
import { createSalaClient, type SalaClient, type SalaSnapshot } from "@/lib/games/sala/client";
import { SALA_PATH, type SalaPlayer } from "@/lib/games/sala/protocol";
import { localizePath } from "@/lib/i18n/locales";

/**
 * Salas con celulares de control, del lado de React.
 *
 * La pantalla grande (el tablero):
 *
 *   const sala = useSalaHost("ludo");
 *   useSalaInputs(sala, (from, data) => dispatch({ from, data }));  // lo que tocan en el celu
 *   useEffect(() => sala.send(vistaPublica), [sala, vistaPublica]); // a todos los celulares
 *   sala.sendTo(playerId, vistaPrivada);                             // a uno solo
 *   <SalaLobby sala={sala} … /> mientras se juntan; `sala.players` es la lista.
 *
 * El celular (`/c?sala=CODE`) lo maneja `ControllerScreen`: cada juego registra su control en
 * `controllers.tsx` y recibe `{ sala }` con `sala.shared`, `sala.mine`, `sala.you` y
 * `sala.send(data)`.
 *
 * La pantalla es la autoridad del juego: valida cada entrada (¿es su turno?) antes de aplicarla.
 */

const SERVER_SNAPSHOT: SalaSnapshot = {
  status: "connecting",
  room: null,
  you: null,
  shared: undefined,
  mine: undefined,
  error: null,
  ended: false,
};

function useClient(storage: "session" | "local"): {
  client: SalaClient | null;
  snapshot: SalaSnapshot;
} {
  const [client, setClient] = useState<SalaClient | null>(null);
  useEffect(() => {
    const base = resolveRealtimeUrl(process.env.NEXT_PUBLIC_REALTIME_URL, window.location);
    let store: Storage | null = null;
    try {
      store = storage === "session" ? window.sessionStorage : window.localStorage;
    } catch {
      store = null;
    }
    const created = createSalaClient({ url: `${base}${SALA_PATH}`, storage: store });
    // El cliente es un recurso externo que nace con el efecto (necesita `window`).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setClient(created);
    return () => created.dispose();
  }, [storage]);
  const snapshot = useSyncExternalStore(
    useCallback((listener: () => void) => client?.subscribe(listener) ?? (() => {}), [client]),
    () => client?.getSnapshot() ?? SERVER_SNAPSHOT,
    () => SERVER_SNAPSHOT,
  );
  return { client, snapshot };
}

export interface SalaHost {
  status: SalaSnapshot["status"];
  /** Código de la sala (4 letras), cuando ya está abierta. */
  code: string | null;
  players: readonly SalaPlayer[];
  /** Estado público: lo reciben todos los celulares (y quien entre después). */
  send(data: unknown): void;
  /** Estado privado de un jugador. */
  sendTo(playerId: string, data: unknown): void;
  kick(playerId: string): void;
  /** Cierra la sala para todos. */
  end(): void;
  /** Para `useSalaInputs`. */
  client: SalaClient | null;
}

/** Abre (o recupera, si esta pestaña ya tenía una) la sala de la pantalla grande para un juego. */
export function useSalaHost(game: string): SalaHost {
  const { client, snapshot } = useClient("session");
  useEffect(() => {
    client?.host(game);
  }, [client, game]);
  const players = snapshot.room?.players;
  return useMemo(
    () => ({
      status: snapshot.status,
      code: snapshot.room?.code ?? null,
      players: players ?? [],
      send: (data) => client?.state(data),
      sendTo: (playerId, data) => client?.state(data, playerId),
      kick: (playerId) => client?.kick(playerId),
      end: () => client?.leave({ end: true }),
      client,
    }),
    [client, snapshot.status, snapshot.room?.code, players],
  );
}

/** Escucha lo que mandan los celulares. El handler puede cambiar en cada render. */
export function useSalaInputs(sala: SalaHost, handler: (from: string, data: unknown) => void) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  const { client } = sala;
  useEffect(() => client?.onInput((from, data) => ref.current(from, data)), [client]);
}

export interface SalaSeat<Shared = unknown, Mine = unknown> {
  status: SalaSnapshot["status"];
  room: SalaSnapshot["room"];
  /** Mi id de jugador. */
  you: string | null;
  /** Yo, en la lista de la sala. */
  me: SalaPlayer | null;
  shared: Shared | undefined;
  mine: Mine | undefined;
  error: SalaSnapshot["error"];
  ended: boolean;
  join(code: string, name: string): void;
  /** Una entrada para la pantalla. */
  send(data: unknown): void;
  leave(): void;
}

/** El lugar de un celular en una sala. */
export function useSalaSeat(): SalaSeat {
  const { client, snapshot } = useClient("local");
  return useMemo(
    () => ({
      status: snapshot.status,
      room: snapshot.room,
      you: snapshot.you,
      me: snapshot.room?.players.find((player) => player.id === snapshot.you) ?? null,
      shared: snapshot.shared,
      mine: snapshot.mine,
      error: snapshot.error,
      ended: snapshot.ended,
      join: (code, name) => client?.join(code, name),
      send: (data) => client?.input(data),
      leave: () => client?.leave(),
    }),
    [client, snapshot],
  );
}

/** Ruta del control en el celular (sin dominio). */
export function controllerPath(code: string): string {
  return `${STATIC_SITE ? "/c/" : "/c"}?sala=${code}`;
}

/**
 * URL absoluta que va en el QR. Si la pantalla abrió la app como `localhost`, usa la IP de la
 * red local que informa el servidor de desarrollo (un celular no llega a `localhost`).
 */
export function useControllerUrl(code: string | null): string | null {
  const locale = useLocale();
  const [base, setBase] = useState<string | null>(null);
  useEffect(() => {
    const location = window.location;
    if (STATIC_SITE || !isLoopback(location.hostname)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBase(location.origin);
      return;
    }
    const controller = new AbortController();
    fetch("/api/aura-flow/lan", { signal: controller.signal })
      .then((response) => response.json() as Promise<{ addresses?: string[] }>)
      .then((data) => setBase(resolveJoinBase(location, data.addresses ?? [])))
      .catch(() => {
        if (!controller.signal.aborted) setBase(location.origin);
      });
    return () => controller.abort();
  }, []);
  if (!base || !code) return null;
  return `${base}${BASE_PATH}${localizePath(controllerPath(code), locale)}`;
}
