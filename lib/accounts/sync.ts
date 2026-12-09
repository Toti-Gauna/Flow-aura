import { pickRicher } from "@/lib/gamification/engine";
import {
  activeProfileRef,
  onStoredWrite,
  reloadScope,
  subscribeScope,
  type ProfileRef,
} from "@/lib/profiles/scope";

import type { AccountsBackend } from "./backend";
import type { SyncedEntries } from "./types";

/**
 * Sincronización de los datos de los perfiles con la cuenta (solo con servidor). El navegador
 * guarda una copia en `localStorage` (la app funciona igual sin red) y:
 *
 * - al elegir un perfil de la cuenta, o al volver a la pestaña, baja lo que cambió en otros
 *   dispositivos;
 * - cada escritura de un store se sube agrupada (1,5 s), y al ocultar la pestaña se envía lo
 *   pendiente con `keepalive`.
 *
 * Gana la escritura más nueva por clave (`updatedAt`), salvo en las claves con su propia regla
 * (`SYNC_MERGE`: la gamificación se queda con la copia de más progreso). La hora de cada clave
 * local se guarda en `flow-aura:sync@<alcance>`.
 */

/** Datos de cada perfil: clave base de `localStorage` → nombre en la cuenta. */
export const PROFILE_SYNC_KEYS: Readonly<Record<string, string>> = {
  "flow-aura:my-list": "my-list",
  "flow-aura:reminders": "reminders",
  "flow-aura:recent-searches": "recent-searches",
  "flow-aura:titles": "titles",
  "flow-aura:reactions": "reactions",
  "flow-aura:progress": "progress",
  "flow-aura:aura-xp": "aura-xp",
  "flow-aura:gamification": "gamification",
};

/** Claves que no siguen "gana la última escritura": dicen qué copia se queda. */
export const SYNC_MERGE: Readonly<
  Record<string, (mine: unknown, theirs: unknown, now: number) => "mine" | "theirs">
> = {
  gamification: pickRicher,
};

/** Datos de la cuenta (compartidos por sus perfiles). */
export const ACCOUNT_SYNC_KEYS: Readonly<Record<string, string>> = {
  "flow-aura:parental": "parental",
};

const META_KEY = "flow-aura:sync";
const PUSH_DELAY_MS = 1500;
/** Volver a la pestaña baja cambios como mucho cada 30 s. */
const PULL_THROTTLE_MS = 30_000;
/** Límite de `fetch` con `keepalive`. */
const KEEPALIVE_MAX = 60_000;

type AccountRef = Extract<ProfileRef, { kind: "account" }>;

interface Target {
  /** Alcance en la cuenta: `account` o el id del perfil. */
  remote: string;
  /** Sufijo de las claves locales. */
  local: string;
  keys: Readonly<Record<string, string>>;
}

function targets(ref: AccountRef): [Target, Target] {
  return [
    { remote: ref.id, local: `${ref.accountId}.${ref.id}`, keys: PROFILE_SYNC_KEYS },
    { remote: "account", local: ref.accountId, keys: ACCOUNT_SYNC_KEYS },
  ];
}

export interface SyncStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface AccountSyncOptions {
  backend: AccountsBackend;
  storage: SyncStorage;
  now?: () => number;
  /** Se llama cuando llegaron datos nuevos (por defecto, los stores vuelven a leer). */
  onPulled?: () => void;
}

export interface AccountSync {
  /** Baja los datos del perfil activo (si es de una cuenta). */
  pull(): Promise<void>;
  /** Sube lo pendiente ya. */
  flush(keepalive?: boolean): Promise<void>;
  stop(): void;
}

export function createAccountSync({
  backend,
  storage,
  now = Date.now,
  onPulled = reloadScope,
}: AccountSyncOptions): AccountSync {
  const pending = new Map<string, SyncedEntries>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  function readJson<T>(key: string): T | null {
    try {
      return JSON.parse(storage.getItem(key) ?? "null") as T | null;
    } catch {
      return null;
    }
  }

  function meta(local: string): Record<string, number> {
    return readJson<Record<string, number>>(`${META_KEY}@${local}`) ?? {};
  }

  function setMeta(local: string, value: Record<string, number>): void {
    try {
      storage.setItem(`${META_KEY}@${local}`, JSON.stringify(value));
    } catch {
      // Sin lugar: se vuelve a sincronizar todo la próxima vez.
    }
  }

  function queue(remote: string, name: string, value: unknown, updatedAt: number): void {
    pending.set(remote, { ...pending.get(remote), [name]: { value, updatedAt } });
  }

  function schedule(): void {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void flush(), PUSH_DELAY_MS);
  }

  async function flush(keepalive = false): Promise<void> {
    if (timer) clearTimeout(timer);
    timer = null;
    const batches = [...pending.entries()];
    pending.clear();
    await Promise.all(
      batches.map(async ([remote, entries]) => {
        try {
          const small = JSON.stringify(entries).length < KEEPALIVE_MAX;
          await backend.pushState(remote, entries, { keepalive: keepalive && small });
        } catch {
          // Sin red o sesión vencida: vuelve a la cola para el próximo intento.
          for (const [name, entry] of Object.entries(entries)) {
            const newer = pending.get(remote)?.[name];
            if (!newer || newer.updatedAt < entry.updatedAt) {
              queue(remote, name, entry.value, entry.updatedAt);
            }
          }
        }
      }),
    );
  }

  function onWrite(base: string): void {
    const ref = activeProfileRef();
    if (ref?.kind !== "account") return;
    for (const target of targets(ref)) {
      const name = target.keys[base];
      if (!name) continue;
      const value = readJson(`${base}@${target.local}`);
      // Un dato borrado (o ilegible) no pisa el de la cuenta.
      if (value === null) continue;
      const updatedAt = now();
      setMeta(target.local, { ...meta(target.local), [name]: updatedAt });
      queue(target.remote, name, value, updatedAt);
      schedule();
    }
  }

  let lastPull = 0;
  async function pull(): Promise<void> {
    const ref = activeProfileRef();
    if (ref?.kind !== "account") return;
    lastPull = now();
    let changed = false;
    for (const target of targets(ref)) {
      let remote: SyncedEntries;
      try {
        remote = await backend.pullState(target.remote);
      } catch {
        return;
      }
      const local = meta(target.local);
      for (const [base, name] of Object.entries(target.keys)) {
        const key = `${base}@${target.local}`;
        const theirs = remote[name];
        const mine = local[name] ?? 0;
        const merge = SYNC_MERGE[name];
        const ours = merge && theirs ? readJson(key) : null;
        if (merge && theirs && ours !== null) {
          if (merge(ours, theirs.value, now()) === "mine") {
            // La copia local tiene más progreso: sube, aunque la de la cuenta sea más nueva.
            if (JSON.stringify(ours) !== JSON.stringify(theirs.value)) {
              const updatedAt = Math.max(mine, theirs.updatedAt + 1);
              local[name] = updatedAt;
              queue(target.remote, name, ours, updatedAt);
            }
            continue;
          }
          if (theirs.updatedAt === mine) continue;
        }
        if (theirs && (theirs.updatedAt > mine || (merge && ours !== null))) {
          try {
            storage.setItem(key, JSON.stringify(theirs.value));
            local[name] = theirs.updatedAt;
            changed = true;
          } catch {
            // Sin lugar: se queda la copia local.
          }
        } else if (mine > (theirs?.updatedAt ?? 0)) {
          const value = readJson(key);
          if (value !== null) queue(target.remote, name, value, mine);
        }
      }
      setMeta(target.local, local);
    }
    if (changed) onPulled();
    if (pending.size > 0) schedule();
  }

  let lastScope = scopeId(activeProfileRef());
  function scopeId(ref: ProfileRef | null): string | null {
    return ref?.kind === "account" ? `${ref.accountId}.${ref.id}` : null;
  }

  const offWrite = onStoredWrite(onWrite);
  const offScope = subscribeScope(() => {
    const next = scopeId(activeProfileRef());
    if (next === lastScope) return;
    lastScope = next;
    void flush().then(pull);
  });
  const onVisibility = () => {
    if (document.visibilityState === "hidden") void flush(true);
    else if (now() - lastPull > PULL_THROTTLE_MS) void pull();
  };
  const onPageHide = () => void flush(true);
  const onOnline = () => void flush().then(pull);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("online", onOnline);

  return {
    pull,
    flush,
    stop() {
      if (timer) clearTimeout(timer);
      offWrite();
      offScope();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("online", onOnline);
    },
  };
}
