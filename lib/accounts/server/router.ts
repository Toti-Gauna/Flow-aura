import type { PrismaClient } from "@/lib/db/client";

import { deviceName, normalizeUserCode } from "../codes";
import { AccountError, type DevicePlatform } from "../types";
import {
  assertSameOrigin,
  clearSessionCookie,
  clientIp,
  errorResponse,
  json,
  RateLimitedError,
  readCookie,
  readJson,
  SESSION_COOKIE,
  sessionCookie,
} from "./http";
import { createRateLimiter, type RateLimiter } from "./rate-limit";
import { createAccountService, snapshotOf, type SessionContext } from "./service";

/**
 * API de cuentas (`/api/account/*`), sobre Request/Response estándar: la monta
 * `app/api/account/[...path]/route.server.ts` y la prueban los tests contra Postgres.
 *
 * | Método y ruta                       | Qué hace                                        |
 * | ----------------------------------- | ----------------------------------------------- |
 * | GET    session                      | Sesión actual (`snapshot: null` si no hay)      |
 * | POST   sign-up · sign-in · sign-out | Alta, ingreso y salida (cookie httpOnly)        |
 * | POST   profiles                     | Crea un perfil (hasta 6)                        |
 * | PATCH  profiles/:id · DELETE        | Edita o borra un perfil                         |
 * | POST   profiles/:id/unlock          | Comprueba el PIN                                |
 * | POST   activation                   | La TV pide un código                            |
 * | POST   activation/poll              | La TV consulta; si la aprobaron, recibe sesión  |
 * | GET    activation/:code · POST      | El celular ve el pedido y lo aprueba o rechaza  |
 * | GET    devices · DELETE devices/:id | Dispositivos vinculados                         |
 * | GET    state/:scope · PUT           | Datos sincronizados de la cuenta o un perfil    |
 */
export interface RouterDeps {
  db: PrismaClient;
  now?: () => number;
  passwordIterations?: number;
  pinIterations?: number;
  limits?: Partial<RouterLimits>;
}

export interface RouterLimits {
  /** Por IP + email. */
  signIn: RateLimiter;
  /** Por IP. */
  signInIp: RateLimiter;
  /** Por email, venga de donde venga: frena a quien reparte los intentos entre muchas IP. */
  signInEmail: RateLimiter;
  signUp: RateLimiter;
  activationStart: RateLimiter;
  /** Por código de dispositivo: la TV no puede consultar más rápido que el intervalo. */
  activationPoll: RateLimiter;
  /** Por cuenta: probar códigos al azar. */
  activationLookup: RateLimiter;
  /** Por perfil. */
  pin: RateLimiter;
}

const MINUTE = 60_000;

export function createLimits(): RouterLimits {
  return {
    signIn: createRateLimiter(8, 10 * MINUTE),
    signInIp: createRateLimiter(40, 10 * MINUTE),
    signInEmail: createRateLimiter(20, 10 * MINUTE),
    signUp: createRateLimiter(10, 60 * MINUTE),
    activationStart: createRateLimiter(20, 10 * MINUTE),
    activationPoll: createRateLimiter(1, 2_000),
    activationLookup: createRateLimiter(20, 10 * MINUTE),
    pin: createRateLimiter(5, 5 * MINUTE),
  };
}

const defaultLimits = createLimits();

const BODY_MAX = 16 * 1024;
const STATE_BODY_MAX = 2 * 1024 * 1024;

function limit(limiter: RateLimiter, key: string, now: number): void {
  const result = limiter.hit(key, now);
  if (!result.ok) throw new RateLimitedError(result.retryAfter);
}

function asPlatform(value: unknown): DevicePlatform {
  return value === "desktop" || value === "mobile" ? value : "tv";
}

export async function handleAccountApi(
  request: Request,
  path: readonly string[],
  deps: RouterDeps,
): Promise<Response> {
  const now = deps.now ?? Date.now;
  const limits = { ...defaultLimits, ...deps.limits };
  const service = createAccountService({
    db: deps.db,
    now,
    passwordIterations: deps.passwordIterations,
    pinIterations: deps.pinIterations,
  });
  const method = request.method.toUpperCase();
  const [first = "", second, third] = path;
  const token = readCookie(request, SESSION_COOKIE);
  const headers = new Headers();

  const session = async (): Promise<SessionContext> => {
    const context = await service.requireSession(token);
    if (context.renewed) {
      headers.append(
        "Set-Cookie",
        sessionCookie(request, context.renewed.token, context.renewed.expires),
      );
    }
    return context;
  };
  const respond = (data: unknown, status = 200) => json(data, { status, headers });
  const body = () => readJson(request, BODY_MAX);

  try {
    if (method !== "GET" && method !== "HEAD") assertSameOrigin(request);

    // ── Sesión ─────────────────────────────────────────────────────────────
    if (first === "session" && !second && method === "GET") {
      const context = await service.resolveSession(token);
      if (!context && token) headers.append("Set-Cookie", clearSessionCookie(request));
      if (context?.renewed) {
        headers.append(
          "Set-Cookie",
          sessionCookie(request, context.renewed.token, context.renewed.expires),
        );
      }
      return respond({ snapshot: context ? snapshotOf(context.user) : null });
    }
    if (first === "sign-up" && !second && method === "POST") {
      limit(limits.signUp, clientIp(request), now());
      const result = await service.signUp(await body());
      headers.append(
        "Set-Cookie",
        sessionCookie(request, result.session.token, result.session.expires),
      );
      return respond({ snapshot: result.snapshot }, 201);
    }
    if (first === "sign-in" && !second && method === "POST") {
      const input = await body();
      const ip = clientIp(request);
      const email = String((input as { email?: unknown } | null)?.email ?? "")
        .trim()
        .toLowerCase();
      limit(limits.signInIp, ip, now());
      limit(limits.signIn, `${ip}|${email}`, now());
      limit(limits.signInEmail, email, now());
      const result = await service.signIn(input);
      limits.signIn.reset(`${ip}|${email}`);
      headers.append(
        "Set-Cookie",
        sessionCookie(request, result.session.token, result.session.expires),
      );
      return respond({ snapshot: result.snapshot });
    }
    if (first === "sign-out" && !second && method === "POST") {
      await service.signOut(await service.resolveSession(token));
      headers.append("Set-Cookie", clearSessionCookie(request));
      return respond({ ok: true });
    }

    // ── Perfiles ───────────────────────────────────────────────────────────
    if (first === "profiles") {
      if (!second && method === "POST") {
        return respond({ snapshot: await service.createProfile(await session(), await body()) });
      }
      if (second && !third && method === "PATCH") {
        return respond({
          snapshot: await service.updateProfile(await session(), second, await body()),
        });
      }
      if (second && !third && method === "DELETE") {
        return respond({ snapshot: await service.deleteProfile(await session(), second) });
      }
      if (second && third === "unlock" && method === "POST") {
        const context = await session();
        limit(limits.pin, second, now());
        const input = (await body()) as { pin?: unknown } | null;
        await service.unlockProfile(context, second, input?.pin);
        limits.pin.reset(second);
        return respond({ ok: true });
      }
    }

    // ── Activación por código ──────────────────────────────────────────────
    if (first === "activation") {
      if (!second && method === "POST") {
        limit(limits.activationStart, clientIp(request), now());
        const input = (await body()) as { platform?: unknown; name?: unknown } | null;
        const platform = asPlatform(input?.platform);
        const name =
          typeof input?.name === "string" && input.name.trim()
            ? input.name.trim()
            : deviceName(request.headers.get("user-agent") ?? "", platform);
        return respond({ ticket: await service.startActivation(platform, name) }, 201);
      }
      if (second === "poll" && !third && method === "POST") {
        const input = (await body()) as { deviceCode?: unknown } | null;
        if (typeof input?.deviceCode !== "string" || input.deviceCode.length > 100) {
          throw new AccountError("invalid-input");
        }
        if (!limits.activationPoll.hit(input.deviceCode, now()).ok) {
          return respond({ status: "slow_down" });
        }
        const result = await service.pollActivation(input.deviceCode);
        if (result.session) {
          headers.append(
            "Set-Cookie",
            sessionCookie(request, result.session.token, result.session.expires),
          );
        }
        return respond(result.poll);
      }
      if (second && second !== "poll" && !third) {
        const context = await session();
        limit(limits.activationLookup, context.user.id, now());
        const code = normalizeUserCode(decodeURIComponent(second));
        if (!code) throw new AccountError("expired-code");
        if (method === "GET") return respond({ request: await service.findActivation(code) });
        if (method === "POST") {
          const input = (await body()) as { approve?: unknown } | null;
          if (typeof input?.approve !== "boolean") throw new AccountError("invalid-input");
          await service.answerActivation(context, code, input.approve);
          return respond({ ok: true });
        }
      }
    }

    // ── Dispositivos ───────────────────────────────────────────────────────
    if (first === "devices") {
      if (!second && method === "GET") {
        return respond({ devices: await service.devices(await session()) });
      }
      if (second && !third && method === "DELETE") {
        const current = await service.revokeDevice(await session(), second);
        if (current) headers.append("Set-Cookie", clearSessionCookie(request));
        return respond({ ok: true, signedOut: current });
      }
    }

    // ── Datos sincronizados ────────────────────────────────────────────────
    if (first === "state" && second && !third) {
      if (method === "GET") {
        return respond({ entries: await service.pullState(await session(), second) });
      }
      if (method === "PUT") {
        const context = await session();
        await service.pushState(context, second, await readJson(request, STATE_BODY_MAX));
        return respond({ ok: true });
      }
    }

    return json({ error: "not-found" }, { status: 404 });
  } catch (error) {
    const response = errorResponse(error);
    headers.forEach((value, key) => response.headers.append(key, value));
    if (error instanceof AccountError && error.code === "no-session" && token) {
      response.headers.append("Set-Cookie", clearSessionCookie(request));
    }
    return response;
  }
}
