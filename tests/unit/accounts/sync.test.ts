import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AccountsBackend, SyncedEntries } from "@/lib/accounts";
import { createAccountSync, type AccountSync } from "@/lib/accounts/sync";
import { createState, grantXp } from "@/lib/gamification/engine";
import { notifyStoredWrite, resetScopeCache, setActiveProfileRef } from "@/lib/profiles/scope";

const MORA = { kind: "account", accountId: "cuenta_ana", id: "perfil_mora" } as const;
const LIST = "flow-aura:my-list@cuenta_ana.perfil_mora";

/** Servidor de mentira: guarda por alcance y aplica "gana el más nuevo", como el real. */
function fakeBackend() {
  const remote = new Map<string, SyncedEntries>();
  const pushes: { scope: string; entries: SyncedEntries; keepalive: boolean }[] = [];
  let offline = false;
  const backend = {
    kind: "server",
    pullState: vi.fn(async (scope: string) => {
      if (offline) throw new Error("sin red");
      return { ...remote.get(scope) };
    }),
    pushState: vi.fn(
      async (scope: string, entries: SyncedEntries, options?: { keepalive?: boolean }) => {
        if (offline) throw new Error("sin red");
        pushes.push({ scope, entries, keepalive: options?.keepalive ?? false });
        const current = { ...remote.get(scope) };
        for (const [name, entry] of Object.entries(entries)) {
          if ((current[name]?.updatedAt ?? 0) < entry.updatedAt) current[name] = entry;
        }
        remote.set(scope, current);
      },
    ),
  } as unknown as AccountsBackend;
  return {
    backend,
    remote,
    pushes,
    setOffline: (value: boolean) => {
      offline = value;
    },
  };
}

let clock: number;
let server: ReturnType<typeof fakeBackend>;
let sync: AccountSync;
let pulled: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  resetScopeCache();
  setActiveProfileRef(MORA);
  clock = 1_000_000;
  server = fakeBackend();
  pulled = vi.fn<() => void>();
  sync = createAccountSync({
    backend: server.backend,
    storage: window.localStorage,
    now: () => clock,
    onPulled: pulled,
  });
});

afterEach(() => {
  sync.stop();
  vi.useRealTimers();
});

describe("sincronización con la cuenta", () => {
  it("agrupa las escrituras y las sube a los 1,5 s", async () => {
    window.localStorage.setItem(LIST, JSON.stringify(["distrito-neon"]));
    notifyStoredWrite("flow-aura:my-list");
    clock += 100;
    window.localStorage.setItem(LIST, JSON.stringify(["la-ultima-orbita", "distrito-neon"]));
    notifyStoredWrite("flow-aura:my-list");
    expect(server.pushes).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(1500);
    expect(server.pushes).toEqual([
      {
        scope: "perfil_mora",
        entries: {
          "my-list": { value: ["la-ultima-orbita", "distrito-neon"], updatedAt: 1_000_100 },
        },
        keepalive: false,
      },
    ]);
  });

  it("el control parental va a la cuenta, no al perfil; otros datos no se suben", async () => {
    window.localStorage.setItem("flow-aura:parental@cuenta_ana", JSON.stringify({ limit: "+13" }));
    notifyStoredWrite("flow-aura:parental");
    notifyStoredWrite("flow-aura:gestures");
    await sync.flush();
    expect(server.pushes.map((push) => [push.scope, Object.keys(push.entries)])).toEqual([
      ["account", ["parental"]],
    ]);
  });

  it("un dato que no está (o no se puede leer) no se sube", async () => {
    notifyStoredWrite("flow-aura:my-list");
    window.localStorage.setItem(LIST, "{roto");
    notifyStoredWrite("flow-aura:my-list");
    await sync.flush();
    expect(server.pushes).toHaveLength(0);
  });

  it("con un perfil demo no sincroniza nada", async () => {
    setActiveProfileRef({ kind: "demo", id: "familia" });
    notifyStoredWrite("flow-aura:my-list");
    await sync.flush();
    await sync.pull();
    expect(server.pushes).toHaveLength(0);
    expect(server.backend.pullState).not.toHaveBeenCalled();
  });

  it("baja lo más nuevo de otro dispositivo y sube lo local que es más nuevo", async () => {
    server.remote.set("perfil_mora", {
      "my-list": { value: ["desde-la-tv"], updatedAt: 2_000_000 },
      reactions: { value: { viejo: "like" }, updatedAt: 500 },
    });
    window.localStorage.setItem(
      "flow-aura:sync@cuenta_ana.perfil_mora",
      JSON.stringify({ reactions: 900_000 }),
    );
    window.localStorage.setItem(
      "flow-aura:reactions@cuenta_ana.perfil_mora",
      JSON.stringify({ nuevo: "love" }),
    );

    await sync.pull();
    expect(JSON.parse(window.localStorage.getItem(LIST)!)).toEqual(["desde-la-tv"]);
    expect(pulled).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1500);
    expect(server.remote.get("perfil_mora")?.reactions).toEqual({
      value: { nuevo: "love" },
      updatedAt: 900_000,
    });

    // Una segunda bajada sin cambios no toca nada.
    pulled.mockClear();
    await sync.pull();
    expect(pulled).not.toHaveBeenCalled();
  });

  it("sin red, lo pendiente vuelve a la cola y se sube después", async () => {
    server.setOffline(true);
    window.localStorage.setItem(LIST, JSON.stringify(["offline"]));
    notifyStoredWrite("flow-aura:my-list");
    await vi.advanceTimersByTimeAsync(1500);
    expect(server.pushes).toHaveLength(0);

    server.setOffline(false);
    await sync.flush();
    expect(server.remote.get("perfil_mora")?.["my-list"]?.value).toEqual(["offline"]);
  });

  it("al ocultar la pestaña sube lo pendiente con keepalive", async () => {
    window.localStorage.setItem(LIST, JSON.stringify(["al-salir"]));
    notifyStoredWrite("flow-aura:my-list");
    window.dispatchEvent(new Event("pagehide"));
    await vi.advanceTimersByTimeAsync(0);
    expect(server.pushes[0]).toMatchObject({ scope: "perfil_mora", keepalive: true });
  });

  it("al cambiar a otro perfil de la cuenta, baja sus datos", async () => {
    server.remote.set("perfil_beto", {
      "my-list": { value: ["de-beto"], updatedAt: 5 },
    });
    setActiveProfileRef({ ...MORA, id: "perfil_beto" });
    await vi.advanceTimersByTimeAsync(0);
    expect(server.backend.pullState).toHaveBeenCalledWith("perfil_beto");
    expect(
      JSON.parse(window.localStorage.getItem("flow-aura:my-list@cuenta_ana.perfil_beto")!),
    ).toEqual(["de-beto"]);
  });

  it("la gamificación se queda con la copia de más progreso, aunque sea más vieja", async () => {
    const GAME = "flow-aura:gamification@cuenta_ana.perfil_mora";
    const base = createState("perfil_mora", clock - 86_400_000);
    const richer = grantXp(base, 900, clock).state;
    const poorer = grantXp(base, 100, clock).state;

    // La cuenta tiene menos progreso (pero más nuevo): la copia local gana y se sube.
    server.remote.set("perfil_mora", { gamification: { value: poorer, updatedAt: 2_000_000 } });
    window.localStorage.setItem(GAME, JSON.stringify(richer));
    window.localStorage.setItem(
      "flow-aura:sync@cuenta_ana.perfil_mora",
      JSON.stringify({ gamification: 900_000 }),
    );
    await sync.pull();
    expect(JSON.parse(window.localStorage.getItem(GAME)!).xp).toBe(richer.xp);
    await vi.advanceTimersByTimeAsync(1500);
    const pushed = server.remote.get("perfil_mora")?.gamification;
    expect((pushed?.value as { xp: number }).xp).toBe(richer.xp);
    expect(pushed?.updatedAt).toBeGreaterThan(2_000_000);

    // Si la cuenta tiene más progreso, baja aunque la local sea más nueva.
    const best = grantXp(base, 5000, clock).state;
    server.remote.set("perfil_mora", { gamification: { value: best, updatedAt: 10 } });
    await sync.pull();
    expect(JSON.parse(window.localStorage.getItem(GAME)!).xp).toBe(best.xp);
  });
});
