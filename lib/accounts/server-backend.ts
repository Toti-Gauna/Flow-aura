import type { AccountsBackend } from "./backend";
import {
  AccountError,
  type AccountErrorCode,
  type AccountSnapshot,
  type ActivationPoll,
  type ActivationRequest,
  type ActivationTicket,
  type LinkedDevice,
  type SyncedEntries,
} from "./types";

/** Cliente de la API de cuentas (`/api/account/*`), con la cookie de sesión del sitio. */
export function createServerBackend(base = "/api/account"): AccountsBackend {
  async function call<T>(
    method: string,
    path: string,
    body?: unknown,
    init?: { keepalive?: boolean },
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${base}/${path}`, {
        method,
        credentials: "same-origin",
        cache: "no-store",
        keepalive: init?.keepalive,
        headers: body === undefined ? undefined : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new AccountError("unavailable");
    }
    const data = (await response.json().catch(() => null)) as
      (T & { error?: AccountErrorCode; message?: string }) | null;
    if (!response.ok || !data) {
      throw new AccountError(data?.error ?? "unavailable", data?.message);
    }
    return data;
  }

  const snapshot = (promise: Promise<{ snapshot: AccountSnapshot }>) =>
    promise.then((data) => data.snapshot);

  return {
    kind: "server",
    session: () =>
      call<{ snapshot: AccountSnapshot | null }>("GET", "session").then((data) => data.snapshot),
    signUp: (input) => snapshot(call("POST", "sign-up", input)),
    signIn: (input) => snapshot(call("POST", "sign-in", input)),
    signOut: () => call("POST", "sign-out", {}).then(() => undefined),
    createProfile: (input) => snapshot(call("POST", "profiles", input)),
    updateProfile: (id, input) =>
      snapshot(call("PATCH", `profiles/${encodeURIComponent(id)}`, input)),
    deleteProfile: (id) => snapshot(call("DELETE", `profiles/${encodeURIComponent(id)}`)),
    unlockProfile: (id, pin) =>
      call("POST", `profiles/${encodeURIComponent(id)}/unlock`, { pin }).then(() => undefined),
    startActivation: (platform, name) =>
      call<{ ticket: ActivationTicket }>("POST", "activation", { platform, name }).then(
        (data) => data.ticket,
      ),
    pollActivation: (deviceCode) => call<ActivationPoll>("POST", "activation/poll", { deviceCode }),
    findActivation: (userCode) =>
      call<{ request: ActivationRequest }>(
        "GET",
        `activation/${encodeURIComponent(userCode)}`,
      ).then((data) => data.request),
    answerActivation: (userCode, approve) =>
      call("POST", `activation/${encodeURIComponent(userCode)}`, { approve }).then(() => undefined),
    devices: () => call<{ devices: LinkedDevice[] }>("GET", "devices").then((data) => data.devices),
    revokeDevice: (id) => call("DELETE", `devices/${encodeURIComponent(id)}`).then(() => undefined),
    pullState: (scope) =>
      call<{ entries: SyncedEntries }>("GET", `state/${encodeURIComponent(scope)}`).then(
        (data) => data.entries,
      ),
    pushState: (scope, entries, options) =>
      call("PUT", `state/${encodeURIComponent(scope)}`, { entries }, options).then(() => undefined),
  };
}
