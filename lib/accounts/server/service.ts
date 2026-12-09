import type { PrismaClient } from "@/lib/db/client";
import { parseState, pickRicher, plausibleXp } from "@/lib/gamification/engine";

import { isAvatarId, isPaletteId, suggestedLook } from "../avatars";
import { ACTIVATION_POLL_SECONDS, ACTIVATION_TTL_MINUTES, createUserCode } from "../codes";
import {
  decoyHash,
  hashSecret,
  PASSWORD_ITERATIONS,
  PIN_ITERATIONS,
  randomToken,
  sha256,
  verifySecret,
} from "../crypto";
import {
  AccountError,
  type AccountProfile,
  type AccountSnapshot,
  type ActivationPoll,
  type ActivationRequest,
  type ActivationTicket,
  type DevicePlatform,
  type LinkedDevice,
  type SyncedEntries,
} from "../types";
import {
  MAX_PROFILES,
  profileSchema,
  signInSchema,
  signUpSchema,
  SYNC_VALUE_MAX,
  syncKeySchema,
} from "../validation";
import { SESSION_DAYS } from "./http";

/**
 * Reglas de las cuentas sobre Postgres (Prisma). No sabe de HTTP: el router
 * (`router.ts`) traduce pedidos y cookies. Los tokens de sesión y los códigos de dispositivo
 * se guardan como SHA-256; las contraseñas y los PIN, con PBKDF2.
 */
export interface ServiceDeps {
  db: PrismaClient;
  now: () => number;
  passwordIterations?: number;
  pinIterations?: number;
}

const DAY_MS = 86_400_000;
/** La sesión se renueva sola cuando le quedan menos de 15 días. */
const SESSION_REFRESH_MS = 15 * DAY_MS;
/** `lastSeenAt` de una TV se actualiza como mucho cada 5 minutos. */
const SEEN_THROTTLE_MS = 5 * 60_000;
/** Claves sincronizadas por alcance. */
const MAX_SYNC_KEYS = 20;
/** Clave sincronizada del estado de gamificación de un perfil. */
const GAMIFICATION = "gamification";

type UserWithProfiles = {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
  profiles: {
    id: string;
    name: string;
    avatar: string;
    auraColor: string;
    isKid: boolean;
    pin: string | null;
    createdAt: Date;
    xp: number;
  }[];
};

export interface SessionContext {
  sessionId: string;
  deviceId: string | null;
  user: UserWithProfiles;
  /** Hay que volver a mandar la cookie con el vencimiento nuevo. */
  renewed: { token: string; expires: Date } | null;
}

function parse<T>(result: { success: true; data: T } | { success: false }): T {
  if (!result.success) throw new AccountError("invalid-input");
  return result.data;
}

function publicProfile(profile: UserWithProfiles["profiles"][number]): AccountProfile {
  return {
    id: profile.id,
    name: profile.name,
    avatar: isAvatarId(profile.avatar) ? profile.avatar : "orbe",
    palette: isPaletteId(profile.auraColor) ? profile.auraColor : "teal",
    kids: profile.isKid,
    locked: profile.pin !== null,
    xp: profile.xp,
  };
}

export function snapshotOf(user: UserWithProfiles): AccountSnapshot {
  return {
    account: {
      id: user.id,
      email: user.email,
      name: user.name ?? "",
      createdAt: user.createdAt.toISOString(),
    },
    profiles: user.profiles.map(publicProfile),
  };
}

const withProfiles = { profiles: { orderBy: { createdAt: "asc" as const } } };

function asPlatform(value: string): DevicePlatform {
  return value === "desktop" || value === "mobile" ? value : "tv";
}

export function createAccountService(deps: ServiceDeps) {
  const { db, now } = deps;
  const passwordIterations = deps.passwordIterations ?? PASSWORD_ITERATIONS;
  const pinIterations = deps.pinIterations ?? PIN_ITERATIONS;

  async function loadUser(userId: string): Promise<UserWithProfiles> {
    const user = await db.user.findUnique({ where: { id: userId }, include: withProfiles });
    if (!user) throw new AccountError("no-session");
    return user;
  }

  async function createSession(userId: string, deviceId: string | null) {
    const token = randomToken();
    const expires = new Date(now() + SESSION_DAYS * DAY_MS);
    await db.session.create({
      data: { sessionToken: await sha256(token), userId, deviceId, expires },
    });
    return { token, expires };
  }

  /** Sesión de la cookie, o `null` si no hay, venció o se revocó su dispositivo. */
  async function resolveSession(token: string | null): Promise<SessionContext | null> {
    if (!token) return null;
    const session = await db.session.findUnique({
      where: { sessionToken: await sha256(token) },
      include: { user: { include: withProfiles }, device: true },
    });
    if (!session) return null;
    const time = now();
    if (
      session.expires.getTime() <= time ||
      (session.device && session.device.status !== "APPROVED")
    ) {
      await db.session.delete({ where: { id: session.id } }).catch(() => undefined);
      return null;
    }
    let renewed: SessionContext["renewed"] = null;
    if (session.expires.getTime() - time < SESSION_REFRESH_MS) {
      const expires = new Date(time + SESSION_DAYS * DAY_MS);
      await db.session.update({ where: { id: session.id }, data: { expires } });
      renewed = { token, expires };
    }
    const seen = session.device?.lastSeenAt?.getTime() ?? 0;
    if (session.device && time - seen > SEEN_THROTTLE_MS) {
      await db.device.update({
        where: { id: session.device.id },
        data: { lastSeenAt: new Date(time) },
      });
    }
    return { sessionId: session.id, deviceId: session.deviceId, user: session.user, renewed };
  }

  async function requireSession(token: string | null): Promise<SessionContext> {
    const context = await resolveSession(token);
    if (!context) throw new AccountError("no-session");
    return context;
  }

  function ownProfile(user: UserWithProfiles, id: string) {
    const profile = user.profiles.find((item) => item.id === id);
    if (!profile) throw new AccountError("not-found");
    return profile;
  }

  async function profileData(input: unknown, current: { pin: string | null } | null) {
    const data = parse(profileSchema.safeParse(input));
    let pin = current?.pin ?? null;
    if (data.pin === null) pin = null;
    else if (typeof data.pin === "string") pin = await hashSecret(data.pin, pinIterations);
    return {
      name: data.name,
      avatar: data.avatar,
      auraColor: data.palette,
      isKid: data.kids,
      pin,
    };
  }

  async function pendingActivation(userCode: string) {
    const device = await db.device.findUnique({ where: { userCode } });
    if (!device || device.status !== "PENDING" || device.expiresAt.getTime() <= now()) {
      throw new AccountError("expired-code");
    }
    return device;
  }

  return {
    resolveSession,
    requireSession,

    async signUp(input: unknown) {
      const data = parse(signUpSchema.safeParse(input));
      if (await db.user.findUnique({ where: { email: data.email }, select: { id: true } })) {
        throw new AccountError("email-taken");
      }
      const look = suggestedLook(0);
      const user = await db.user
        .create({
          data: {
            email: data.email,
            name: data.name,
            passwordHash: await hashSecret(data.password, passwordIterations),
            profiles: {
              create: {
                name: data.name.split(/\s+/)[0]?.slice(0, 20) || data.name.slice(0, 20),
                avatar: look.avatar,
                auraColor: look.palette,
              },
            },
          },
          include: withProfiles,
        })
        .catch((error: unknown) => {
          // Dos altas simultáneas con el mismo email: gana una.
          if ((error as { code?: string }).code === "P2002") throw new AccountError("email-taken");
          throw error;
        });
      return { snapshot: snapshotOf(user), session: await createSession(user.id, null) };
    },

    async signIn(input: unknown) {
      const data = parse(signInSchema.safeParse(input));
      const user = await db.user.findUnique({
        where: { email: data.email },
        include: withProfiles,
      });
      const ok = await verifySecret(
        data.password,
        user?.passwordHash ?? (await decoyHash(passwordIterations)),
      );
      if (!user || !ok) throw new AccountError("invalid-credentials");
      return { snapshot: snapshotOf(user), session: await createSession(user.id, null) };
    },

    async signOut(context: SessionContext | null) {
      if (context) await db.session.deleteMany({ where: { id: context.sessionId } });
    },

    async createProfile(context: SessionContext, input: unknown) {
      if (context.user.profiles.length >= MAX_PROFILES) throw new AccountError("profile-limit");
      await db.profile.create({
        data: { userId: context.user.id, ...(await profileData(input, null)) },
      });
      return snapshotOf(await loadUser(context.user.id));
    },

    async updateProfile(context: SessionContext, id: string, input: unknown) {
      const profile = ownProfile(context.user, id);
      await db.profile.update({ where: { id }, data: await profileData(input, profile) });
      return snapshotOf(await loadUser(context.user.id));
    },

    async deleteProfile(context: SessionContext, id: string) {
      ownProfile(context.user, id);
      if (context.user.profiles.length <= 1) throw new AccountError("last-profile");
      await db.$transaction([
        db.syncedState.deleteMany({ where: { userId: context.user.id, scope: id } }),
        db.profile.delete({ where: { id } }),
      ]);
      return snapshotOf(await loadUser(context.user.id));
    },

    async unlockProfile(context: SessionContext, id: string, pin: unknown) {
      const profile = ownProfile(context.user, id);
      if (!profile.pin) return;
      if (typeof pin !== "string" || !(await verifySecret(pin, profile.pin))) {
        throw new AccountError("wrong-pin");
      }
    },

    async startActivation(platform: DevicePlatform, name: string): Promise<ActivationTicket> {
      const deviceCode = randomToken();
      const expiresAt = new Date(now() + ACTIVATION_TTL_MINUTES * 60_000);
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const userCode = createUserCode();
        try {
          await db.device.create({
            data: {
              userCode,
              deviceCode: await sha256(deviceCode),
              name: name.slice(0, 60),
              platform,
              expiresAt,
            },
          });
          return {
            userCode,
            deviceCode,
            expiresAt: expiresAt.toISOString(),
            interval: ACTIVATION_POLL_SECONDS,
          };
        } catch (error) {
          if ((error as { code?: string }).code !== "P2002") throw error;
        }
      }
      throw new AccountError("unavailable");
    },

    /** Estado de la activación. Si se aprobó, la TV recibe su sesión (una sola vez). */
    async pollActivation(
      deviceCode: string,
    ): Promise<{ poll: ActivationPoll; session: { token: string; expires: Date } | null }> {
      const hash = await sha256(deviceCode);
      const device = await db.device.findUnique({ where: { deviceCode: hash } });
      if (!device) return { poll: { status: "expired" }, session: null };
      if (device.status === "REVOKED") return { poll: { status: "denied" }, session: null };
      if (device.status === "PENDING" || device.status === "EXPIRED") {
        if (device.status === "EXPIRED" || device.expiresAt.getTime() <= now()) {
          await db.device.update({ where: { id: device.id }, data: { status: "EXPIRED" } });
          return { poll: { status: "expired" }, session: null };
        }
        return { poll: { status: "pending" }, session: null };
      }
      if (!device.userId) return { poll: { status: "expired" }, session: null };
      // El secreto se cambia al entregar la sesión: no sirve para pedir otra.
      const claimed = await db.device.updateMany({
        where: { id: device.id, deviceCode: hash },
        data: { deviceCode: await sha256(randomToken()), lastSeenAt: new Date(now()) },
      });
      if (claimed.count !== 1) return { poll: { status: "expired" }, session: null };
      const session = await createSession(device.userId, device.id);
      return {
        poll: { status: "approved", snapshot: snapshotOf(await loadUser(device.userId)) },
        session,
      };
    },

    async findActivation(userCode: string): Promise<ActivationRequest> {
      const device = await pendingActivation(userCode);
      return {
        userCode: device.userCode,
        deviceName: device.name ?? "TV",
        platform: asPlatform(device.platform),
        expiresAt: device.expiresAt.toISOString(),
      };
    },

    async answerActivation(context: SessionContext, userCode: string, approve: boolean) {
      const device = await pendingActivation(userCode);
      const updated = await db.device.updateMany({
        where: { id: device.id, status: "PENDING" },
        data: approve
          ? { status: "APPROVED", userId: context.user.id, approvedAt: new Date(now()) }
          : { status: "REVOKED" },
      });
      if (updated.count !== 1) throw new AccountError("expired-code");
    },

    async devices(context: SessionContext): Promise<LinkedDevice[]> {
      const devices = await db.device.findMany({
        where: { userId: context.user.id, status: "APPROVED" },
        orderBy: { approvedAt: "desc" },
      });
      return devices.map((device) => ({
        id: device.id,
        name: device.name ?? "TV",
        platform: asPlatform(device.platform),
        approvedAt: (device.approvedAt ?? device.createdAt).toISOString(),
        lastSeenAt: device.lastSeenAt?.toISOString() ?? null,
        current: device.id === context.deviceId,
      }));
    },

    /** Desvincula un dispositivo y cierra su sesión. Devuelve si era el actual. */
    async revokeDevice(context: SessionContext, id: string): Promise<boolean> {
      const updated = await db.device.updateMany({
        where: { id, userId: context.user.id, status: "APPROVED" },
        data: { status: "REVOKED" },
      });
      if (updated.count !== 1) throw new AccountError("not-found");
      await db.session.deleteMany({ where: { deviceId: id } });
      return context.deviceId === id;
    },

    async pullState(context: SessionContext, scope: string): Promise<SyncedEntries> {
      if (scope !== "account") ownProfile(context.user, scope);
      const rows = await db.syncedState.findMany({ where: { userId: context.user.id, scope } });
      return Object.fromEntries(
        rows.map((row) => [row.key, { value: row.value, updatedAt: row.updatedAt.getTime() }]),
      );
    },

    /**
     * Guarda las claves más nuevas que las de la base (gana la última escritura). La
     * gamificación se valida con el motor (XP plausible para la edad del perfil, nivel
     * recalculado) y se queda la copia con más progreso.
     */
    async pushState(context: SessionContext, scope: string, input: unknown): Promise<void> {
      const profile = scope === "account" ? null : ownProfile(context.user, scope);
      const entries = (input as { entries?: unknown } | null)?.entries;
      if (!entries || typeof entries !== "object" || Array.isArray(entries)) {
        throw new AccountError("invalid-input");
      }
      const list = Object.entries(entries as Record<string, unknown>);
      if (list.length > MAX_SYNC_KEYS) throw new AccountError("invalid-input");
      const at = now();
      const latest = at + 60_000;
      const valid = list.map(([key, entry]) => {
        const { value, updatedAt } = (entry ?? {}) as { value?: unknown; updatedAt?: unknown };
        if (!syncKeySchema.safeParse(key).success || typeof updatedAt !== "number") {
          throw new AccountError("invalid-input");
        }
        if (value === undefined || value === null) throw new AccountError("invalid-input");
        if (JSON.stringify(value).length > SYNC_VALUE_MAX) {
          throw new AccountError("invalid-input", "Un dato es demasiado grande para guardarlo.");
        }
        let stored = value as object;
        if (key === GAMIFICATION) {
          if (!profile) throw new AccountError("invalid-input");
          const maxXp = plausibleXp(profile.createdAt.getTime(), at);
          const parsed = parseState(value, at, { maxXp });
          if (!parsed) throw new AccountError("invalid-input");
          stored = parsed;
        }
        // Un reloj adelantado no puede ganarle para siempre a los demás dispositivos.
        return { key, value: stored, updatedAt: new Date(Math.min(updatedAt, latest)) };
      });
      const existing = await db.syncedState.findMany({
        where: { userId: context.user.id, scope, key: { in: valid.map((item) => item.key) } },
        select: { key: true, updatedAt: true, value: true },
      });
      const stored = new Map(existing.map((row) => [row.key, row]));
      const newer = valid.filter((item) => {
        const current = stored.get(item.key);
        if (!current) return true;
        if (item.key === GAMIFICATION) {
          return pickRicher(item.value, current.value, at) === "mine";
        }
        return item.updatedAt.getTime() > current.updatedAt.getTime();
      });
      await db.$transaction(
        newer.map((item) =>
          db.syncedState.upsert({
            where: { userId_scope_key: { userId: context.user.id, scope, key: item.key } },
            create: { userId: context.user.id, scope, ...item },
            update: { value: item.value, updatedAt: item.updatedAt },
          }),
        ),
      );
      // El nivel y el XP también quedan en el perfil (los leen los rankings).
      const progress = newer.find((item) => item.key === GAMIFICATION)?.value as
        { xp: number; level: number } | undefined;
      if (profile && progress) {
        await db.profile.update({
          where: { id: profile.id },
          data: { xp: progress.xp, level: progress.level },
        });
      }
    },
  };
}

export type AccountService = ReturnType<typeof createAccountService>;
