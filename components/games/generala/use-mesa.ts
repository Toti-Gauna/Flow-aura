"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { z } from "zod";

import type { SalaHost } from "@/components/games/sala/use-sala";
import { seededRandom, type Random } from "@/lib/games/random";

/**
 * Estado de un juego de mesa en la pantalla grande (lo usan la Generala y el Ludo).
 *
 * La pantalla es la autoridad: guarda la partida, la publica a los celulares (vista pública a
 * todos y privada a cada jugador) y la persiste en `sessionStorage` con el código de la sala,
 * así una recarga de la pantalla retoma la partida donde estaba.
 *
 * `lock(ms)` marca que la pantalla está animando (un dado que rueda, una ficha que camina):
 * mientras dura, las vistas salen con `locked` y el juego no toma entradas.
 */
export interface MesaOptions<S> {
  slug: string;
  sala: SalaHost;
  /** Valida lo guardado antes de retomarlo. */
  schema: z.ZodType<S>;
  publicView(state: S, locked: boolean): unknown;
  privateView(state: S, playerId: string): unknown;
  /** Ids de los jugadores de la partida. */
  playerIds(state: S): readonly string[];
}

export interface Mesa<S> {
  /** `null`: todavía no hay partida (sala de espera). */
  state: S | null;
  /** Lo guardado ya se leyó (o no había): recién ahí se muestra la sala de espera. */
  ready: boolean;
  locked: boolean;
  /** Estado al instante, para validar entradas sin esperar un render. */
  current(): { state: S | null; locked: boolean };
  /** Nuevo estado (o `null` para volver a la sala de espera), con un bloqueo opcional. */
  commit(next: S | null, lockMs?: number): void;
  lock(ms: number): void;
}

const storageKey = (slug: string, code: string) => `flow-aura:mesa:${slug}:${code}`;

export function useMesa<S>({
  slug,
  sala,
  schema,
  publicView,
  privateView,
  playerIds,
}: MesaOptions<S>): Mesa<S> {
  const [state, setState] = useState<S | null>(null);
  const [locked, setLocked] = useState(false);
  const [restored, setRestored] = useState<string | null>(null);
  const live = useRef<{ state: S | null; locked: boolean }>({ state: null, locked: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { code, client, players } = sala;
  const ready = code !== null && restored === code;

  // Al abrirse (o recuperarse) la sala: retoma la partida guardada para ese código.
  useEffect(() => {
    if (!code || restored === code) return;
    let saved: S | null = null;
    try {
      const raw = window.sessionStorage.getItem(storageKey(slug, code));
      const parsed = raw ? schema.safeParse(JSON.parse(raw)) : null;
      saved = parsed?.success ? parsed.data : null;
    } catch {
      saved = null;
    }
    live.current = { state: saved, locked: false };
    // Lo guardado solo existe en el navegador: se lee al tener el código de la sala.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(saved);
    setRestored(code);
  }, [code, restored, slug, schema]);

  useEffect(() => {
    if (!ready || !code) return;
    try {
      const key = storageKey(slug, code);
      if (state === null) window.sessionStorage.removeItem(key);
      else window.sessionStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Sin almacenamiento: una recarga de la pantalla empieza de nuevo.
    }
  }, [ready, code, slug, state]);

  // Publica a los celulares en cada cambio (y cuando alguien entra o vuelve).
  const views = useRef({ publicView, privateView, playerIds });
  useEffect(() => {
    views.current = { publicView, privateView, playerIds };
  });
  useEffect(() => {
    if (!ready || !client) return;
    if (state === null) {
      client.state({ game: slug, phase: "lobby" });
      return;
    }
    client.state(views.current.publicView(state, locked));
    const present = new Set(players.map((player) => player.id));
    for (const id of views.current.playerIds(state)) {
      if (present.has(id)) client.state(views.current.privateView(state, id), id);
    }
  }, [ready, client, players, slug, state, locked]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const lock = useCallback((ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    if (ms <= 0) {
      live.current.locked = false;
      setLocked(false);
      return;
    }
    live.current.locked = true;
    setLocked(true);
    timer.current = setTimeout(() => {
      live.current.locked = false;
      setLocked(false);
    }, ms);
  }, []);

  const commit = useCallback(
    (next: S | null, lockMs = 0) => {
      live.current.state = next;
      setState(next);
      lock(lockMs);
    },
    [lock],
  );

  const current = useCallback(() => live.current, []);
  return { state, ready, locked, current, commit, lock };
}

/**
 * Azar de la partida: `Math.random`, o una semilla fija con `?seed=123` en la dirección de la
 * pantalla (para pruebas automáticas: la misma semilla da los mismos dados).
 */
export function useGameRandom(): Random {
  const ref = useRef<Random | null>(null);
  return useCallback(() => {
    if (!ref.current) {
      const seed = Number(new URLSearchParams(window.location.search).get("seed"));
      ref.current = Number.isInteger(seed) && seed > 0 ? seededRandom(seed) : Math.random;
    }
    return ref.current();
  }, []);
}
