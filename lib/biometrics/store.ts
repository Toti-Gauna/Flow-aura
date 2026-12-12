import { useSyncExternalStore } from "react";

import { isDescriptor, roundDescriptor, type Descriptor } from "./descriptor";

/**
 * Desbloqueo rápido de un perfil en ESTE dispositivo: la cara y la contraseña con señas.
 * Cada perfil tiene su registro en `localStorage` (`flow-aura:biometrics:<id del perfil>`).
 *
 * Estas claves no salen nunca del dispositivo: no están en las listas que sincroniza
 * `lib/accounts/sync.ts`, no avisan sus escrituras a la sincronización y nada las manda por
 * la red (tests/unit/biometrics/privacy.test.ts lo comprueba). Ver docs/BIOMETRICS.md.
 */

export interface FaceRecord {
  /** Descriptores de la cara (128 números cada uno): de frente y apenas de costado. */
  descriptors: number[][];
  createdAt: number;
}

export interface SignsRecord {
  /** Hash de la secuencia de señas (nunca la secuencia). */
  hash: string;
  /** Cuántas señas tiene la contraseña. */
  length: number;
  createdAt: number;
}

export interface BiometricsRecord {
  face?: FaceRecord;
  signs?: SignsRecord;
}

export type BiometricMethod = "face" | "signs";

export const BIOMETRICS_PREFIX = "flow-aura:biometrics:";
/** Intentos fallidos por perfil (cara y señas comparten la cuenta). */
export const BIOMETRIC_ATTEMPTS_PREFIX = "flow-aura:biometrics-attempts:";

/** Como máximo se guardan estas capturas de la cara. */
export const MAX_FACE_DESCRIPTORS = 8;

/** Intentos fallidos antes de esperar, y cuánto (ms). Igual que el PIN sin servidor. */
export const BIOMETRIC_ATTEMPTS = 5;
export const BIOMETRIC_LOCK_MS = 60_000;

export const biometricsKey = (profileId: string): string => `${BIOMETRICS_PREFIX}${profileId}`;
const attemptsKey = (profileId: string): string => `${BIOMETRIC_ATTEMPTS_PREFIX}${profileId}`;

const EMPTY: BiometricsRecord = Object.freeze({});

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readRaw(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function parseFace(value: unknown): FaceRecord | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { descriptors, createdAt } = value as Partial<FaceRecord>;
  if (!Array.isArray(descriptors)) return undefined;
  const valid = descriptors
    .filter(
      (descriptor): descriptor is number[] => Array.isArray(descriptor) && isDescriptor(descriptor),
    )
    .slice(0, MAX_FACE_DESCRIPTORS);
  if (valid.length === 0) return undefined;
  return { descriptors: valid, createdAt: typeof createdAt === "number" ? createdAt : 0 };
}

function parseSigns(value: unknown): SignsRecord | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { hash, length, createdAt } = value as Partial<SignsRecord>;
  if (typeof hash !== "string" || hash.length === 0) return undefined;
  if (typeof length !== "number" || !Number.isInteger(length) || length < 1) return undefined;
  return { hash, length, createdAt: typeof createdAt === "number" ? createdAt : 0 };
}

function parseRecord(raw: string | null): BiometricsRecord {
  if (!raw) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return EMPTY;
    const face = parseFace((parsed as BiometricsRecord).face);
    const signs = parseSigns((parsed as BiometricsRecord).signs);
    if (!face && !signs) return EMPTY;
    return { ...(face ? { face } : {}), ...(signs ? { signs } : {}) };
  } catch {
    return EMPTY;
  }
}

/** Última lectura de cada perfil: el mismo texto guardado devuelve el mismo objeto. */
const cache = new Map<string, { raw: string | null; record: BiometricsRecord }>();
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

/**
 * Lo registrado para un perfil en este dispositivo (vacío si no hay nada o no se puede leer).
 * Siempre lee el almacenamiento; mientras no cambie, devuelve el mismo objeto.
 */
export function loadBiometrics(profileId: string): BiometricsRecord {
  if (!profileId) return EMPTY;
  const raw = readRaw(biometricsKey(profileId));
  const cached = cache.get(profileId);
  if (cached && cached.raw === raw) return cached.record;
  const record = parseRecord(raw);
  cache.set(profileId, { raw, record });
  return record;
}

/** Guarda (o borra, si quedó vacío). `false` si el almacenamiento no está disponible. */
function write(profileId: string, record: BiometricsRecord): boolean {
  const area = storage();
  if (!area || !profileId) return false;
  try {
    if (!record.face && !record.signs) area.removeItem(biometricsKey(profileId));
    else area.setItem(biometricsKey(profileId), JSON.stringify(record));
  } catch {
    return false;
  }
  cache.delete(profileId);
  notify();
  return true;
}

/**
 * Guarda la cara de un perfil (reemplaza la anterior). Los descriptores inválidos se
 * descartan; sin ninguno válido no se guarda nada. Devuelve si quedó guardada.
 */
export function saveFace(
  profileId: string,
  descriptors: readonly Descriptor[],
  now: number = Date.now(),
): boolean {
  const valid = descriptors
    .filter((descriptor) => isDescriptor(descriptor))
    .slice(0, MAX_FACE_DESCRIPTORS)
    .map(roundDescriptor);
  if (valid.length === 0) return false;
  const { signs } = loadBiometrics(profileId);
  return write(profileId, {
    face: { descriptors: valid, createdAt: now },
    ...(signs ? { signs } : {}),
  });
}

export function clearFace(profileId: string): void {
  const { signs } = loadBiometrics(profileId);
  write(profileId, signs ? { signs } : {});
}

/** Guarda la contraseña con señas de un perfil (su hash y su largo). */
export function saveSigns(
  profileId: string,
  signs: { hash: string; length: number },
  now: number = Date.now(),
): boolean {
  const parsed = parseSigns({ hash: signs.hash, length: signs.length, createdAt: now });
  if (!parsed) return false;
  const { face } = loadBiometrics(profileId);
  return write(profileId, { ...(face ? { face } : {}), signs: parsed });
}

export function clearSigns(profileId: string): void {
  const { face } = loadBiometrics(profileId);
  write(profileId, face ? { face } : {});
}

/** Borra todo lo de un perfil: la cara, las señas y la cuenta de intentos. */
export function clearBiometrics(profileId: string): void {
  if (!profileId) return;
  write(profileId, {});
  resetBiometricAttempts(profileId);
}

/** Métodos de desbloqueo rápido registrados, en el orden en que se ofrecen. */
export function enrolledMethods(record: BiometricsRecord): BiometricMethod[] {
  const methods: BiometricMethod[] = [];
  if (record.face) methods.push("face");
  if (record.signs) methods.push("signs");
  return methods;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Otra pestaña registró o borró algo.
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(BIOMETRICS_PREFIX)) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Lo registrado para un perfil, al día. Sin perfil (o en el servidor), vacío. */
export function useBiometrics(profileId: string | null | undefined): BiometricsRecord {
  return useSyncExternalStore(
    subscribe,
    () => (profileId ? loadBiometrics(profileId) : EMPTY),
    () => EMPTY,
  );
}

// ── Límite de intentos ──────────────────────────────────────────────────────

export interface AttemptStatus {
  /** Intentos fallidos seguidos. */
  failures: number;
  /** Intentos que quedan antes de tener que esperar. */
  remaining: number;
  /** Hay que esperar. */
  locked: boolean;
  /** Hasta cuándo (ms); 0 si no hay que esperar. */
  lockedUntil: number;
}

interface StoredAttempts {
  count: number;
  until: number;
}

function readAttempts(profileId: string): StoredAttempts {
  try {
    const parsed: unknown = JSON.parse(readRaw(attemptsKey(profileId)) ?? "null");
    if (!parsed || typeof parsed !== "object") return { count: 0, until: 0 };
    const { count, until } = parsed as Partial<StoredAttempts>;
    if (typeof count !== "number" || typeof until !== "number") return { count: 0, until: 0 };
    return { count: Math.max(0, Math.floor(count)), until };
  } catch {
    return { count: 0, until: 0 };
  }
}

/** En memoria también: sin almacenamiento, el límite igual vale hasta recargar. */
const memoryAttempts = new Map<string, StoredAttempts>();

function currentAttempts(profileId: string): StoredAttempts {
  const stored = readAttempts(profileId);
  const memory = memoryAttempts.get(profileId);
  return memory && memory.count > stored.count ? memory : stored;
}

function toStatus({ count, until }: StoredAttempts, now: number): AttemptStatus {
  // Una hora guardada demasiado lejos (reloj cambiado) no bloquea para siempre.
  const sane = Math.min(until, now + BIOMETRIC_LOCK_MS);
  const locked = count >= BIOMETRIC_ATTEMPTS && sane > now;
  return {
    failures: count,
    remaining: Math.max(0, BIOMETRIC_ATTEMPTS - count),
    locked,
    lockedUntil: locked ? sane : 0,
  };
}

/** Cómo viene el perfil con los intentos (cara y señas cuentan juntas). */
export function biometricAttempts(profileId: string, now: number = Date.now()): AttemptStatus {
  return toStatus(currentAttempts(profileId), now);
}

/**
 * Anota un intento fallido. Al quinto hay que esperar un minuto; después de la espera, cada
 * fallo nuevo vuelve a bloquear (como el PIN) hasta que un desbloqueo correcto la reinicia.
 */
export function recordBiometricFailure(profileId: string, now: number = Date.now()): AttemptStatus {
  const next = { count: currentAttempts(profileId).count + 1, until: now + BIOMETRIC_LOCK_MS };
  memoryAttempts.set(profileId, next);
  try {
    storage()?.setItem(attemptsKey(profileId), JSON.stringify(next));
  } catch {
    // Sin almacenamiento: queda en memoria.
  }
  return toStatus(next, now);
}

/** Un desbloqueo correcto (con cualquier método, también el PIN) reinicia la cuenta. */
export function resetBiometricAttempts(profileId: string): void {
  memoryAttempts.delete(profileId);
  try {
    storage()?.removeItem(attemptsKey(profileId));
  } catch {
    // Nada que borrar.
  }
}

/** Solo para los tests: olvida lo leído. */
export function resetBiometricsCache(): void {
  cache.clear();
  memoryAttempts.clear();
}
