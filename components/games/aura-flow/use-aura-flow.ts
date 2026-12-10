"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { DEMO_MODE } from "@/lib/games/aura-flow/client/demo";
import {
  AuraFlowClient,
  type AuraFlowClientState,
  type Intent,
} from "@/lib/games/aura-flow/client/session";
import { createBrowserStore, type KeyValueStore } from "@/lib/games/aura-flow/client/storage";
import { resolveRealtimeUrl } from "@/lib/games/aura-flow/client/urls";
import {
  createBroadcastHost,
  createBroadcastTransport,
} from "@/lib/games/aura-flow/realtime/broadcast-transport";
import { createMemoryHub, type MemoryHub } from "@/lib/games/aura-flow/realtime/memory-transport";
import type { RealtimeTransport } from "@/lib/games/aura-flow/realtime/transport";
import { createWsTransport } from "@/lib/games/aura-flow/realtime/ws-transport";

export interface AuraFlowRuntime {
  createTransport: (intent: Intent) => RealtimeTransport;
  createStore: (intent: Intent) => KeyValueStore;
  /** Solo en la demo sin servidor: abre la sala de esta TV a las otras pestañas. */
  hostRoom?: (code: string) => () => void;
}

const serverRuntime: AuraFlowRuntime = {
  createTransport: () =>
    createWsTransport({
      url: resolveRealtimeUrl(process.env.NEXT_PUBLIC_REALTIME_URL, window.location),
    }),
  createStore: () => createBrowserStore(),
};

/** Servidor de salas de la demo: vive en la pestaña de la TV. */
let demoHub: MemoryHub | null = null;
const getDemoHub = () => (demoHub ??= createMemoryHub());

const demoRuntime: AuraFlowRuntime = {
  createTransport: (intent) =>
    intent.kind === "board" ? getDemoHub().connect() : createBroadcastTransport(intent.code),
  // Cada pestaña es un celular distinto: los tokens no se comparten entre pestañas.
  createStore: (intent) => createBrowserStore(intent.kind === "board" ? "local" : "session"),
  hostRoom: (code) => {
    const host = createBroadcastHost(getDemoHub().gateway, code);
    return () => host.dispose();
  },
};

const browserRuntime = DEMO_MODE ? demoRuntime : serverRuntime;

/** Permite cambiar el transporte (por ejemplo, el hub en memoria en Storybook). */
export const AuraFlowRuntimeContext = createContext<AuraFlowRuntime>(browserRuntime);

const noopSubscribe = () => () => {};

/** `true` solo en el navegador (sin desajuste de hidratación). */
export function useIsBrowser(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/**
 * Cliente de sala para esta pantalla. Se crea en el navegador (construirlo no tiene
 * efectos) y se conecta mientras el componente está montado.
 */
export function useAuraFlowClient(intent: Intent | null): AuraFlowClient | null {
  const runtime = useContext(AuraFlowRuntimeContext);
  const isBrowser = useIsBrowser();
  // La sala nueva arranca con las palabras en el idioma de la interfaz (se cambia en el lobby).
  const language = useLocale() === "en" ? "en" : "es-AR";
  const key = intent === null ? null : intent.kind === "board" ? "board" : `player:${intent.code}`;

  const client = useMemo(() => {
    if (!isBrowser || key === null) return null;
    const resolved: Intent =
      key === "board" ? { kind: "board" } : { kind: "player", code: key.slice("player:".length) };
    return new AuraFlowClient({
      transport: runtime.createTransport(resolved),
      store: runtime.createStore(resolved),
      intent: resolved,
      initialSettings: { language },
    });
  }, [isBrowser, key, runtime, language]);

  useEffect(() => {
    if (!client) return;
    client.start();
    return () => client.stop();
  }, [client]);

  return client;
}

const nullState = () => null;

export function useAuraFlowState(client: AuraFlowClient | null): AuraFlowClientState | null {
  return useSyncExternalStore(
    client?.subscribe ?? noopSubscribe,
    client?.getState ?? nullState,
    nullState,
  );
}

/** Segundos que faltan para `endsAt` (reloj del servidor), actualizados 4 veces por segundo. */
export function useCountdown(client: AuraFlowClient | null, endsAt: number | null): number | null {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!client || endsAt === null) return;
    const tick = () => setNow(client.serverNow());
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [client, endsAt]);

  if (endsAt === null || now === null) return null;
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

/** Mantiene la pantalla encendida mientras `active` (celular en una sala). */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock
        .request("screen")
        .then((lock) => {
          if (cancelled) void lock.release();
          else sentinel = lock;
        })
        .catch(() => {
          // Sin permiso o batería baja: el juego sigue igual.
        });
    };
    request();
    // El navegador suelta el lock al ocultar la pestaña: se pide de nuevo al volver.
    document.addEventListener("visibilitychange", request);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", request);
      void sentinel?.release();
    };
  }, [active]);
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Preferencia del sistema de reducir el movimiento (apaga partículas y destellos). */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

/** En la demo sin servidor, abre la sala de esta TV a las pestañas de los celulares. */
export function useHostRoom(code: string | null): void {
  const runtime = useContext(AuraFlowRuntimeContext);
  useEffect(() => {
    if (!code || !runtime.hostRoom) return;
    return runtime.hostRoom(code);
  }, [code, runtime]);
}
