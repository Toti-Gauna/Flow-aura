/**
 * Perfil activo del navegador y el "alcance" de los datos guardados: Mi Lista, reacciones,
 * progreso, etc. se guardan con una clave por perfil (`flow-aura:my-list@<alcance>`).
 *
 * - Sin perfil elegido o con el perfil demo "Principal": las claves de siempre, sin sufijo
 *   (así nadie pierde lo que guardó antes de que hubiera perfiles).
 * - Otro perfil demo: `demo-<id>`.
 * - Perfil de una cuenta: `<id de la cuenta>.<id del perfil>`.
 *
 * Los datos de la cuenta (no de un perfil, como el control parental) usan solo el id de la
 * cuenta.
 */
export const PROFILE_KEY = "flow-aura:profile";

/** Perfil demo que usa las claves sin sufijo. */
export const LEGACY_PROFILE = "principal";

const ACCOUNT_PREFIX = "cuenta:";

export type ProfileRef =
  { kind: "demo"; id: string } | { kind: "account"; accountId: string; id: string };

export function parseProfileRef(raw: string | null): ProfileRef | null {
  if (!raw) return null;
  if (raw.startsWith(ACCOUNT_PREFIX)) {
    const [accountId, id] = raw.slice(ACCOUNT_PREFIX.length).split(":");
    return accountId && id ? { kind: "account", accountId, id } : null;
  }
  return { kind: "demo", id: raw };
}

export function serializeProfileRef(ref: ProfileRef): string {
  return ref.kind === "account" ? `${ACCOUNT_PREFIX}${ref.accountId}:${ref.id}` : ref.id;
}

export function scopeOf(ref: ProfileRef | null): string | null {
  if (!ref) return null;
  if (ref.kind === "account") return `${ref.accountId}.${ref.id}`;
  return ref.id === LEGACY_PROFILE ? null : `demo-${ref.id}`;
}

const listeners = new Set<() => void>();
const writeListeners = new Set<(base: string) => void>();
let cachedRaw: string | null | undefined;

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readRaw(): string | null {
  if (cachedRaw !== undefined) return cachedRaw;
  try {
    cachedRaw = storage()?.getItem(PROFILE_KEY) ?? null;
  } catch {
    cachedRaw = null;
  }
  return cachedRaw;
}

/** Valor crudo guardado (estable entre lecturas, para `useSyncExternalStore`). */
export function profileRefRaw(): string | null {
  return readRaw();
}

export function activeProfileRef(): ProfileRef | null {
  return parseProfileRef(readRaw());
}

/** Alcance de los datos del perfil activo (`null`: claves sin sufijo). */
export function storageScope(): string | null {
  return typeof window === "undefined" ? null : scopeOf(activeProfileRef());
}

/** Clave de `localStorage` de un dato del perfil activo. */
export function scopedKey(base: string): string {
  const scope = storageScope();
  return scope ? `${base}@${scope}` : base;
}

/** Clave de un dato de la cuenta del perfil activo (o del dispositivo, sin cuenta). */
export function accountScopedKey(base: string): string {
  const ref = typeof window === "undefined" ? null : activeProfileRef();
  return ref?.kind === "account" ? `${base}@${ref.accountId}` : base;
}

/** ¿Este evento `storage` cambia el dato `base` del perfil activo (o el perfil activo)? */
export function touchesScoped(event: StorageEvent, base: string): boolean {
  if (event.key === null || event.key === PROFILE_KEY) {
    cachedRaw = undefined;
    return true;
  }
  return event.key === scopedKey(base);
}

function notify(): void {
  listeners.forEach((listener) => listener());
}

export function setActiveProfileRef(ref: ProfileRef | null): void {
  const raw = ref ? serializeProfileRef(ref) : null;
  cachedRaw = raw;
  try {
    if (raw) storage()?.setItem(PROFILE_KEY, raw);
    else storage()?.removeItem(PROFILE_KEY);
  } catch {
    // Sin almacenamiento: el perfil vale solo para esta visita.
  }
  notify();
}

/**
 * Avisa que cambió el perfil activo o que llegaron datos nuevos para él (sincronización):
 * cada store vacía su cache y vuelve a leer.
 */
export function subscribeScope(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== PROFILE_KEY && event.key !== null) return;
    cachedRaw = undefined;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Los datos del perfil activo se reemplazaron por fuera de los stores (sincronización). */
export function reloadScope(): void {
  notify();
}

/** Cada store avisa cuando guarda un dato (la sincronización lo sube a la cuenta). */
export function notifyStoredWrite(base: string): void {
  writeListeners.forEach((listener) => listener(base));
}

export function onStoredWrite(listener: (base: string) => void): () => void {
  writeListeners.add(listener);
  return () => writeListeners.delete(listener);
}

/** Solo tests: olvida el perfil leído. */
export function resetScopeCache(): void {
  cachedRaw = undefined;
}
