import { AccountError, type AccountErrorCode } from "../types";

/** Cookie de sesión: httpOnly, nunca la lee JavaScript. */
export const SESSION_COOKIE = "flow_aura_session";
export const SESSION_DAYS = 30;

const STATUS: Record<AccountErrorCode, number> = {
  "invalid-input": 400,
  "email-taken": 409,
  "invalid-credentials": 401,
  "no-session": 401,
  "not-found": 404,
  "profile-limit": 409,
  "last-profile": 409,
  "wrong-pin": 403,
  "rate-limited": 429,
  "expired-code": 410,
  forbidden: 403,
  unavailable: 503,
};

const NO_STORE = { "Cache-Control": "no-store" };

export function json(data: unknown, init: { status?: number; headers?: HeadersInit } = {}) {
  const headers = new Headers(init.headers);
  for (const [key, value] of Object.entries(NO_STORE)) headers.set(key, value);
  return Response.json(data, { status: init.status ?? 200, headers });
}

export class RateLimitedError extends AccountError {
  constructor(readonly retryAfter: number) {
    super("rate-limited");
  }
}

export function errorResponse(error: unknown): Response {
  if (error instanceof AccountError) {
    const headers: HeadersInit =
      error instanceof RateLimitedError ? { "Retry-After": String(error.retryAfter) } : {};
    return json(
      { error: error.code, ...(error.message !== error.code ? { message: error.message } : {}) },
      { status: STATUS[error.code], headers },
    );
  }
  console.error("[cuentas]", error);
  return json({ error: "unavailable" }, { status: 503 });
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function isSecure(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  return (forwarded ?? new URL(request.url).protocol.replace(":", "")) === "https";
}

export function sessionCookie(request: Request, token: string, expires: Date): string {
  const maxAge = Math.max(0, Math.floor((expires.getTime() - Date.now()) / 1000));
  return [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
    ...(isSecure(request) ? ["Secure"] : []),
  ].join("; ");
}

export function clearSessionCookie(request: Request): string {
  return [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
    ...(isSecure(request) ? ["Secure"] : []),
  ].join("; ");
}

/**
 * Pedidos que cambian algo: tienen que venir de una página del mismo sitio (Origin igual al
 * host) y con JSON. Con la cookie `SameSite=Lax`, cierra el paso a CSRF.
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let originHost: string | null = null;
  try {
    originHost = origin ? new URL(origin).host : null;
  } catch {
    originHost = null;
  }
  if (!originHost || !host || originHost !== host) throw new AccountError("forbidden");
}

/** Cuerpo JSON con tamaño máximo (bytes). */
export async function readJson(request: Request, max: number): Promise<unknown> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) throw new AccountError("invalid-input");
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > max) throw new AccountError("invalid-input", "El pedido es demasiado grande.");
  const text = await request.text();
  if (text.length > max) throw new AccountError("invalid-input", "El pedido es demasiado grande.");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AccountError("invalid-input");
  }
}

/** IP del cliente (primera de `X-Forwarded-For` detrás del proxy de la plataforma). */
export function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}
