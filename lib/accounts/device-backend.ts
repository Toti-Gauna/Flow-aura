import { suggestedLook } from "./avatars";
import type { AccountsBackend } from "./backend";
import { ACTIVATION_POLL_SECONDS, ACTIVATION_TTL_MINUTES, createUserCode } from "./codes";
import {
  decoyHash,
  hashSecret,
  PASSWORD_ITERATIONS,
  PIN_ITERATIONS,
  randomId,
  randomToken,
  sha256,
  verifySecret,
} from "./crypto";
import {
  AccountError,
  type AccountProfile,
  type AccountSnapshot,
  type ActivationPoll,
  type DevicePlatform,
  type LinkedDevice,
  type ProfileInput,
} from "./types";
import { MAX_PROFILES, profileSchema, signInSchema, signUpSchema } from "./validation";

/**
 * Cuentas guardadas en este navegador (`localStorage`): la demo del sitio estático, sin
 * servidor ni base. Mismo contrato que la API real, con los mismos hashes (PBKDF2), así que
 * la UI no distingue una de otra. La TV y el celular de la activación por código son
 * pestañas del mismo navegador, como en la demo de Aura Flow.
 */
export const ACCOUNTS_DB_KEY = "flow-aura:accounts";
export const SESSION_KEY = "flow-aura:session";

interface LocalProfile {
  id: string;
  name: string;
  avatar: AccountProfile["avatar"];
  palette: AccountProfile["palette"];
  kids: boolean;
  pinHash: string | null;
}

interface LocalUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
  profiles: LocalProfile[];
}

interface LocalDevice {
  id: string;
  userId: string;
  name: string;
  platform: DevicePlatform;
  approvedAt: string;
  lastSeenAt: string | null;
}

interface LocalActivation {
  userCode: string;
  deviceCodeHash: string;
  name: string;
  platform: DevicePlatform;
  expiresAt: number;
  status: "pending" | "approved" | "denied";
  userId: string | null;
  deviceId: string | null;
}

interface LocalDb {
  version: 1;
  users: LocalUser[];
  devices: LocalDevice[];
  activations: LocalActivation[];
}

interface LocalSession {
  userId: string;
  deviceId: string | null;
}

/** Lo mínimo de `Storage` que hace falta (en tests, un Map). */
export interface DeviceBackendStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface DeviceBackendOptions {
  storage: DeviceBackendStorage;
  now?: () => number;
  passwordIterations?: number;
  pinIterations?: number;
}

/** Intentos de PIN fallidos antes de esperar, y cuánto (ms). */
const PIN_ATTEMPTS = 5;
const PIN_LOCK_MS = 60_000;

function emptyDb(): LocalDb {
  return { version: 1, users: [], devices: [], activations: [] };
}

function publicProfile(profile: LocalProfile): AccountProfile {
  return {
    id: profile.id,
    name: profile.name,
    avatar: profile.avatar,
    palette: profile.palette,
    kids: profile.kids,
    locked: profile.pinHash !== null,
  };
}

function snapshotOf(user: LocalUser): AccountSnapshot {
  return {
    account: { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt },
    profiles: user.profiles.map(publicProfile),
  };
}

function parseOrThrow<T>(result: { success: true; data: T } | { success: false }): T {
  if (!result.success) throw new AccountError("invalid-input");
  return result.data;
}

export function createDeviceBackend({
  storage,
  now = Date.now,
  passwordIterations = PASSWORD_ITERATIONS,
  pinIterations = PIN_ITERATIONS,
}: DeviceBackendOptions): AccountsBackend {
  const pinFailures = new Map<string, { count: number; until: number }>();

  function load(): LocalDb {
    try {
      const parsed = JSON.parse(storage.getItem(ACCOUNTS_DB_KEY) ?? "null") as LocalDb | null;
      return parsed?.version === 1 ? parsed : emptyDb();
    } catch {
      return emptyDb();
    }
  }

  function save(db: LocalDb): void {
    // Los pedidos vencidos no se guardan.
    const time = now();
    db.activations = db.activations.filter((item) => item.expiresAt > time - 60_000);
    try {
      storage.setItem(ACCOUNTS_DB_KEY, JSON.stringify(db));
    } catch {
      throw new AccountError(
        "unavailable",
        "No hay lugar para guardar la cuenta en este navegador.",
      );
    }
  }

  function readSession(): LocalSession | null {
    try {
      const parsed = JSON.parse(storage.getItem(SESSION_KEY) ?? "null") as LocalSession | null;
      return parsed && typeof parsed.userId === "string" ? parsed : null;
    } catch {
      return null;
    }
  }

  function writeSession(session: LocalSession | null): void {
    if (session) storage.setItem(SESSION_KEY, JSON.stringify(session));
    else storage.removeItem(SESSION_KEY);
  }

  /** Usuario de la sesión (y la sesión), o error `no-session`. */
  function current(db: LocalDb): { user: LocalUser; session: LocalSession } {
    const session = readSession();
    const user = session && db.users.find((item) => item.id === session.userId);
    if (!session || !user) throw new AccountError("no-session");
    if (session.deviceId && !db.devices.some((device) => device.id === session.deviceId)) {
      // El dispositivo se desvinculó desde otro lado.
      writeSession(null);
      throw new AccountError("no-session");
    }
    return { user, session };
  }

  function profileOf(user: LocalUser, id: string): LocalProfile {
    const profile = user.profiles.find((item) => item.id === id);
    if (!profile) throw new AccountError("not-found");
    return profile;
  }

  async function applyProfile(
    target: LocalProfile | null,
    input: ProfileInput,
  ): Promise<LocalProfile> {
    const data = parseOrThrow(profileSchema.safeParse(input));
    let pinHash = target?.pinHash ?? null;
    if (data.pin === null) pinHash = null;
    else if (typeof data.pin === "string") pinHash = await hashSecret(data.pin, pinIterations);
    return {
      id: target?.id ?? randomId("perfil"),
      name: data.name,
      avatar: data.avatar,
      palette: data.palette,
      kids: data.kids,
      pinHash,
    };
  }

  function findActivation(db: LocalDb, userCode: string): LocalActivation {
    const activation = db.activations.find((item) => item.userCode === userCode);
    if (!activation || activation.expiresAt <= now() || activation.status !== "pending") {
      throw new AccountError("expired-code");
    }
    return activation;
  }

  return {
    kind: "device",

    async session() {
      const db = load();
      try {
        return snapshotOf(current(db).user);
      } catch {
        return null;
      }
    },

    async signUp(input) {
      const data = parseOrThrow(signUpSchema.safeParse(input));
      const db = load();
      if (db.users.some((user) => user.email === data.email)) {
        throw new AccountError("email-taken");
      }
      const look = suggestedLook(0);
      const user: LocalUser = {
        id: randomId("cuenta"),
        email: data.email,
        name: data.name,
        passwordHash: await hashSecret(data.password, passwordIterations),
        createdAt: new Date(now()).toISOString(),
        profiles: [
          {
            id: randomId("perfil"),
            name: data.name.split(/\s+/)[0]?.slice(0, 20) || data.name.slice(0, 20),
            avatar: look.avatar,
            palette: look.palette,
            kids: false,
            pinHash: null,
          },
        ],
      };
      db.users.push(user);
      save(db);
      writeSession({ userId: user.id, deviceId: null });
      return snapshotOf(user);
    },

    async signIn(input) {
      const data = parseOrThrow(signInSchema.safeParse(input));
      const user = load().users.find((item) => item.email === data.email);
      const ok = await verifySecret(
        data.password,
        user?.passwordHash ?? (await decoyHash(passwordIterations)),
      );
      if (!user || !ok) throw new AccountError("invalid-credentials");
      writeSession({ userId: user.id, deviceId: null });
      return snapshotOf(user);
    },

    async signOut() {
      writeSession(null);
    },

    async createProfile(input) {
      const db = load();
      const { user } = current(db);
      if (user.profiles.length >= MAX_PROFILES) throw new AccountError("profile-limit");
      user.profiles.push(await applyProfile(null, input));
      save(db);
      return snapshotOf(user);
    },

    async updateProfile(id, input) {
      const db = load();
      const { user } = current(db);
      const index = user.profiles.indexOf(profileOf(user, id));
      user.profiles[index] = await applyProfile(user.profiles[index] ?? null, input);
      save(db);
      return snapshotOf(user);
    },

    async deleteProfile(id) {
      const db = load();
      const { user } = current(db);
      profileOf(user, id);
      if (user.profiles.length <= 1) throw new AccountError("last-profile");
      user.profiles = user.profiles.filter((profile) => profile.id !== id);
      save(db);
      return snapshotOf(user);
    },

    async unlockProfile(id, pin) {
      const { user } = current(load());
      const profile = profileOf(user, id);
      if (!profile.pinHash) return;
      const failures = pinFailures.get(id);
      if (failures && failures.count >= PIN_ATTEMPTS && failures.until > now()) {
        throw new AccountError("rate-limited");
      }
      if (await verifySecret(pin, profile.pinHash)) {
        pinFailures.delete(id);
        return;
      }
      const count = (failures && failures.until > now() ? failures.count : 0) + 1;
      pinFailures.set(id, { count, until: now() + PIN_LOCK_MS });
      throw new AccountError("wrong-pin");
    },

    async startActivation(platform, name) {
      const db = load();
      let userCode = createUserCode();
      while (db.activations.some((item) => item.userCode === userCode)) userCode = createUserCode();
      const deviceCode = randomToken();
      const expiresAt = now() + ACTIVATION_TTL_MINUTES * 60_000;
      db.activations.push({
        userCode,
        deviceCodeHash: await sha256(deviceCode),
        name,
        platform,
        expiresAt,
        status: "pending",
        userId: null,
        deviceId: null,
      });
      save(db);
      return {
        userCode,
        deviceCode,
        expiresAt: new Date(expiresAt).toISOString(),
        interval: ACTIVATION_POLL_SECONDS,
      };
    },

    async pollActivation(deviceCode): Promise<ActivationPoll> {
      const db = load();
      const hash = await sha256(deviceCode);
      const activation = db.activations.find((item) => item.deviceCodeHash === hash);
      if (!activation) return { status: "expired" };
      if (activation.status === "denied") return { status: "denied" };
      if (activation.status === "pending") {
        return activation.expiresAt <= now() ? { status: "expired" } : { status: "pending" };
      }
      const user = db.users.find((item) => item.id === activation.userId);
      if (!user || !activation.deviceId) return { status: "expired" };
      // La pestaña del celular comparte este navegador: si ya tiene la misma cuenta, la sesión
      // queda como está; si no, la "TV" entra con su dispositivo.
      const session = readSession();
      if (session?.userId !== user.id) {
        writeSession({ userId: user.id, deviceId: activation.deviceId });
      }
      db.activations = db.activations.filter((item) => item !== activation);
      save(db);
      return { status: "approved", snapshot: snapshotOf(user) };
    },

    async findActivation(userCode) {
      const db = load();
      current(db);
      const activation = findActivation(db, userCode);
      return {
        userCode: activation.userCode,
        deviceName: activation.name,
        platform: activation.platform,
        expiresAt: new Date(activation.expiresAt).toISOString(),
      };
    },

    async answerActivation(userCode, approve) {
      const db = load();
      const { user } = current(db);
      const activation = findActivation(db, userCode);
      if (!approve) {
        activation.status = "denied";
        save(db);
        return;
      }
      const device: LocalDevice = {
        id: randomId("dispositivo"),
        userId: user.id,
        name: activation.name,
        platform: activation.platform,
        approvedAt: new Date(now()).toISOString(),
        lastSeenAt: null,
      };
      db.devices.push(device);
      activation.status = "approved";
      activation.userId = user.id;
      activation.deviceId = device.id;
      save(db);
    },

    async devices(): Promise<LinkedDevice[]> {
      const db = load();
      const { user, session } = current(db);
      return db.devices
        .filter((device) => device.userId === user.id)
        .map((device) => ({
          id: device.id,
          name: device.name,
          platform: device.platform,
          approvedAt: device.approvedAt,
          lastSeenAt: device.lastSeenAt,
          current: device.id === session.deviceId,
        }))
        .reverse();
    },

    async revokeDevice(id) {
      const db = load();
      const { user, session } = current(db);
      const device = db.devices.find((item) => item.id === id && item.userId === user.id);
      if (!device) throw new AccountError("not-found");
      db.devices = db.devices.filter((item) => item !== device);
      save(db);
      if (session.deviceId === id) writeSession(null);
    },

    // Los datos ya viven en este navegador: no hay nada que sincronizar.
    async pullState() {
      current(load());
      return {};
    },

    async pushState() {
      current(load());
    },
  };
}
