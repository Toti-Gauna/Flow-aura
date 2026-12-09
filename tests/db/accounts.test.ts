import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createLimits, handleAccountApi, type RouterLimits } from "@/lib/accounts/server/router";
import { createPrismaClient } from "@/lib/db/client";
import { createState, grantXp, plausibleXp } from "@/lib/gamification/engine";

/**
 * La API de cuentas de punta a punta contra Postgres: cookies, perfiles, PIN, activación de
 * TV por código, dispositivos y sincronización. Cada test usa emails nuevos.
 */
const db = createPrismaClient();
const ORIGIN = "http://flow.test";
let limits: RouterLimits;
let clock = Date.now();

beforeEach(() => {
  limits = createLimits();
  clock = Date.now();
});

afterAll(async () => {
  await db.user.deleteMany({ where: { email: { endsWith: "@prueba.flow" } } });
  await db.$disconnect();
});

interface Call {
  status: number;
  body: Record<string, unknown>;
  cookie: string | null;
}

/** Un navegador: guarda la cookie de sesión entre pedidos. */
function browser(ip = "10.0.0.1") {
  let cookie: string | null = null;
  return {
    get cookie() {
      return cookie;
    },
    async call(method: string, path: string, body?: unknown, extra: HeadersInit = {}) {
      const headers = new Headers({ host: "flow.test", "x-forwarded-for": ip, ...extra });
      if (method !== "GET" && !headers.has("origin")) headers.set("origin", ORIGIN);
      if (body !== undefined) headers.set("content-type", "application/json");
      if (cookie) headers.set("cookie", `flow_aura_session=${cookie}`);
      const response = await handleAccountApi(
        new Request(`${ORIGIN}/api/account/${path}`, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        }),
        path.split("/"),
        { db, now: () => clock, passwordIterations: 1000, pinIterations: 1000, limits },
      );
      const setCookie = response.headers.get("set-cookie");
      const match = setCookie?.match(/flow_aura_session=([^;]*)/);
      if (match) cookie = match[1] ? decodeURIComponent(match[1]) : null;
      return {
        status: response.status,
        body: (await response.json()) as Record<string, unknown>,
        cookie: setCookie,
      } satisfies Call;
    },
  };
}

let counter = 0;
function email() {
  counter += 1;
  return `persona-${Date.now()}-${counter}@prueba.flow`;
}

async function signedUp() {
  const phone = browser();
  const address = email();
  const result = await phone.call("POST", "sign-up", {
    name: "Ana Prueba",
    email: address,
    password: "una clave larga",
  });
  expect(result.status).toBe(201);
  return { phone, address, snapshot: result.body.snapshot as Snapshot };
}

type Snapshot = {
  account: { id: string; email: string; name: string };
  profiles: { id: string; name: string; locked: boolean; kids: boolean }[];
};

describe("alta, ingreso y sesión", () => {
  it("crea la cuenta con un perfil y una cookie httpOnly", async () => {
    const phone = browser();
    const address = email();
    const result = await phone.call("POST", "sign-up", {
      name: "  Ana Prueba ",
      email: address.toUpperCase(),
      password: "una clave larga",
    });
    expect(result.status).toBe(201);
    expect(result.cookie).toMatch(/HttpOnly/);
    expect(result.cookie).toMatch(/SameSite=Lax/);
    const snapshot = result.body.snapshot as Snapshot;
    expect(snapshot.account).toMatchObject({ email: address, name: "Ana Prueba" });
    expect(snapshot.profiles).toEqual([
      expect.objectContaining({ name: "Ana", kids: false, locked: false }),
    ]);

    const user = await db.user.findUniqueOrThrow({ where: { email: address } });
    expect(user.passwordHash).toMatch(/^pbkdf2\$1000\$/);
    expect(user.passwordHash).not.toContain("una clave larga");
    const session = await db.session.findFirstOrThrow({ where: { userId: user.id } });
    expect(session.sessionToken).not.toBe(phone.cookie);
    expect(session.sessionToken).toMatch(/^[0-9a-f]{64}$/);

    const current = await phone.call("GET", "session");
    expect((current.body.snapshot as Snapshot).account.email).toBe(address);
  });

  it("no repite emails y valida los datos", async () => {
    const { address } = await signedUp();
    const again = await browser().call("POST", "sign-up", {
      name: "Otra",
      email: address,
      password: "otra clave larga",
    });
    expect(again.status).toBe(409);
    expect(again.body.error).toBe("email-taken");
    const short = await browser().call("POST", "sign-up", {
      name: "Otra",
      email: email(),
      password: "corta",
    });
    expect(short.body.error).toBe("invalid-input");
  });

  it("ingresa, rechaza la contraseña incorrecta y sale", async () => {
    const { address } = await signedUp();
    const tv = browser("10.0.0.2");
    const wrong = await tv.call("POST", "sign-in", { email: address, password: "no es esta" });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error).toBe("invalid-credentials");
    const nobody = await tv.call("POST", "sign-in", { email: email(), password: "no es esta" });
    expect(nobody.body.error).toBe("invalid-credentials");

    const ok = await tv.call("POST", "sign-in", { email: address, password: "una clave larga" });
    expect(ok.status).toBe(200);
    const out = await tv.call("POST", "sign-out", {});
    expect(out.cookie).toMatch(/Max-Age=0/);
    expect((await tv.call("GET", "session")).body.snapshot).toBeNull();
  });

  it("limita los intentos de ingreso", async () => {
    const { address } = await signedUp();
    const attacker = browser("10.9.9.9");
    for (let i = 0; i < 8; i += 1) {
      await attacker.call("POST", "sign-in", { email: address, password: `intento ${i}!` });
    }
    const blocked = await attacker.call("POST", "sign-in", {
      email: address,
      password: "una clave larga",
    });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toBe("rate-limited");
  });

  it("limita los intentos por email aunque vengan de muchas IP", async () => {
    const { address } = await signedUp();
    for (let i = 0; i < 20; i += 1) {
      await browser(`10.8.0.${i}`).call("POST", "sign-in", {
        email: address,
        password: `intento ${i}!`,
      });
    }
    const blocked = await browser("10.8.1.1").call("POST", "sign-in", {
      email: address,
      password: "una clave larga",
    });
    expect(blocked.status).toBe(429);
  });

  it("rechaza pedidos de otro origen", async () => {
    const { phone } = await signedUp();
    const result = await phone.call(
      "POST",
      "profiles",
      { name: "Intruso", avatar: "orbe", palette: "teal", kids: false },
      { origin: "https://otro.sitio" },
    );
    expect(result.status).toBe(403);
    expect(result.body.error).toBe("forbidden");
  });

  it("una sesión vencida no sirve", async () => {
    const { phone } = await signedUp();
    clock += 31 * 86_400_000;
    const result = await phone.call("GET", "session");
    expect(result.body.snapshot).toBeNull();
    expect(result.cookie).toMatch(/Max-Age=0/);
  });
});

describe("perfiles", () => {
  it("crea, edita con PIN, desbloquea y borra", async () => {
    const { phone } = await signedUp();
    const created = await phone.call("POST", "profiles", {
      name: "Peques",
      avatar: "gato",
      palette: "lima",
      kids: true,
      pin: "4321",
    });
    expect(created.status).toBe(200);
    const kids = (created.body.snapshot as Snapshot).profiles.find((p) => p.name === "Peques");
    expect(kids).toMatchObject({ kids: true, locked: true });
    const stored = await db.profile.findUniqueOrThrow({ where: { id: kids!.id } });
    expect(stored.pin).toMatch(/^pbkdf2\$/);

    expect((await phone.call("POST", `profiles/${kids!.id}/unlock`, { pin: "0000" })).status).toBe(
      403,
    );
    expect((await phone.call("POST", `profiles/${kids!.id}/unlock`, { pin: "4321" })).status).toBe(
      200,
    );

    const edited = await phone.call("PATCH", `profiles/${kids!.id}`, {
      name: "Chicos",
      avatar: "pez",
      palette: "oceano",
      kids: true,
      pin: null,
    });
    expect(
      (edited.body.snapshot as Snapshot).profiles.find((p) => p.id === kids!.id),
    ).toMatchObject({ name: "Chicos", locked: false });

    const removed = await phone.call("DELETE", `profiles/${kids!.id}`);
    expect((removed.body.snapshot as Snapshot).profiles).toHaveLength(1);
  });

  it("limita el PIN a 5 intentos", async () => {
    const { phone, snapshot } = await signedUp();
    const id = snapshot.profiles[0]!.id;
    await phone.call("PATCH", `profiles/${id}`, {
      name: "Ana",
      avatar: "orbe",
      palette: "teal",
      kids: false,
      pin: "1111",
    });
    for (let i = 0; i < 5; i += 1)
      await phone.call("POST", `profiles/${id}/unlock`, { pin: "2222" });
    const blocked = await phone.call("POST", `profiles/${id}/unlock`, { pin: "1111" });
    expect(blocked.status).toBe(429);
  });

  it("hasta 6 perfiles, nunca menos de uno, y solo los propios", async () => {
    const { phone, snapshot } = await signedUp();
    for (let i = 0; i < 5; i += 1) {
      const result = await phone.call("POST", "profiles", {
        name: `Perfil ${i}`,
        avatar: "orbe",
        palette: "teal",
        kids: false,
      });
      expect(result.status).toBe(200);
    }
    const seventh = await phone.call("POST", "profiles", {
      name: "Séptimo",
      avatar: "orbe",
      palette: "teal",
      kids: false,
    });
    expect(seventh.body.error).toBe("profile-limit");

    const other = await signedUp();
    const foreign = await other.phone.call("DELETE", `profiles/${snapshot.profiles[0]!.id}`);
    expect(foreign.status).toBe(404);
    const last = await other.phone.call("DELETE", `profiles/${other.snapshot.profiles[0]!.id}`);
    expect(last.body.error).toBe("last-profile");
  });
});

describe("activación de TV por código", () => {
  it("la TV pide un código, el celular lo aprueba y la TV queda con sesión", async () => {
    const { phone, address } = await signedUp();
    const tv = browser("10.0.0.3");
    const start = await tv.call(
      "POST",
      "activation",
      { platform: "tv" },
      { "user-agent": "Mozilla/5.0 (SMART-TV; Linux; Tizen 6.5)" },
    );
    expect(start.status).toBe(201);
    const ticket = start.body.ticket as { userCode: string; deviceCode: string; interval: number };
    expect(ticket.userCode).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{8}$/);
    const stored = await db.device.findUniqueOrThrow({ where: { userCode: ticket.userCode } });
    expect(stored.deviceCode).not.toBe(ticket.deviceCode);

    expect(
      (await tv.call("POST", "activation/poll", { deviceCode: ticket.deviceCode })).body,
    ).toEqual({ status: "pending" });
    // Consultar demasiado rápido.
    expect(
      (await tv.call("POST", "activation/poll", { deviceCode: ticket.deviceCode })).body.status,
    ).toBe("slow_down");

    const typed = `${ticket.userCode.slice(0, 4).toLowerCase()} ${ticket.userCode.slice(4)}`;
    const found = await phone.call("GET", `activation/${encodeURIComponent(typed)}`);
    expect(found.body.request).toMatchObject({ deviceName: "Samsung Smart TV", platform: "tv" });
    expect(
      (await phone.call("POST", `activation/${ticket.userCode}`, { approve: true })).status,
    ).toBe(200);

    clock += 3000;
    const approved = await tv.call("POST", "activation/poll", { deviceCode: ticket.deviceCode });
    expect(approved.body.status).toBe("approved");
    expect(approved.cookie).toMatch(/flow_aura_session=/);
    expect(((await tv.call("GET", "session")).body.snapshot as Snapshot).account.email).toBe(
      address,
    );

    // El mismo secreto no entrega otra sesión.
    clock += 3000;
    expect(
      (await browser().call("POST", "activation/poll", { deviceCode: ticket.deviceCode })).body
        .status,
    ).toBe("expired");

    const devices = (await tv.call("GET", "devices")).body.devices as {
      id: string;
      current: boolean;
    }[];
    expect(devices).toEqual([expect.objectContaining({ current: true, name: "Samsung Smart TV" })]);

    // Desvincularla desde el celular cierra la sesión de la TV.
    const revoked = await phone.call("DELETE", `devices/${devices[0]!.id}`);
    expect(revoked.body).toMatchObject({ ok: true, signedOut: false });
    expect((await tv.call("GET", "session")).body.snapshot).toBeNull();
  });

  it("un código rechazado, vencido o inventado no sirve", async () => {
    const { phone } = await signedUp();
    const tv = browser("10.0.0.4");
    const ticket = (await tv.call("POST", "activation", { platform: "tv", name: "Living" })).body
      .ticket as { userCode: string; deviceCode: string };
    await phone.call("POST", `activation/${ticket.userCode}`, { approve: false });
    clock += 3000;
    expect(
      (await tv.call("POST", "activation/poll", { deviceCode: ticket.deviceCode })).body.status,
    ).toBe("denied");

    const late = (await tv.call("POST", "activation", { platform: "tv" })).body.ticket as {
      userCode: string;
      deviceCode: string;
    };
    clock += 11 * 60_000;
    expect((await phone.call("GET", `activation/${late.userCode}`)).body.error).toBe(
      "expired-code",
    );
    expect(
      (await tv.call("POST", "activation/poll", { deviceCode: late.deviceCode })).body.status,
    ).toBe("expired");
    expect((await phone.call("GET", "activation/BBBB-BBBB")).status).toBe(410);
    expect((await browser().call("GET", `activation/${late.userCode}`)).status).toBe(401);
  });
});

describe("datos sincronizados", () => {
  it("gana la escritura más nueva y el XP queda en el perfil", async () => {
    const { phone, snapshot } = await signedUp();
    const id = snapshot.profiles[0]!.id;
    const now = Date.now();
    const base = createState(id, now);
    await phone.call("PUT", `state/${id}`, {
      entries: {
        "my-list": { value: ["dune", "akira"], updatedAt: 2000 },
        gamification: { value: grantXp(base, 620, now).state, updatedAt: 2000 },
      },
    });
    await phone.call("PUT", `state/${id}`, {
      entries: { "my-list": { value: ["viejo"], updatedAt: 1000 } },
    });
    const pulled = await phone.call("GET", `state/${id}`);
    expect(pulled.body.entries).toMatchObject({
      "my-list": { value: ["dune", "akira"], updatedAt: 2000 },
    });
    expect(await db.profile.findUniqueOrThrow({ where: { id } })).toMatchObject({
      xp: 620,
      level: 3,
    });

    // La gamificación no la pisa una copia más nueva con menos progreso.
    await phone.call("PUT", `state/${id}`, {
      entries: { gamification: { value: grantXp(base, 100, now).state, updatedAt: 9000 } },
    });
    const kept = (await phone.call("GET", `state/${id}`)).body.entries as Record<
      string,
      { value: { xp: number } }
    >;
    expect(kept.gamification?.value.xp).toBe(620);
    expect((await db.profile.findUniqueOrThrow({ where: { id } })).xp).toBe(620);

    // Y el XP imposible para un perfil recién creado se recorta.
    await phone.call("PUT", `state/${id}`, {
      entries: { gamification: { value: { ...base, xp: 99_000_000 }, updatedAt: 9500 } },
    });
    const clamped = await db.profile.findUniqueOrThrow({ where: { id } });
    expect(clamped.xp).toBeLessThanOrEqual(plausibleXp(clamped.createdAt.getTime(), Date.now()));
    expect(clamped.xp).toBeGreaterThan(620);

    await phone.call("PUT", "state/account", {
      entries: { parental: { value: { pinHash: "x", limit: "+13" }, updatedAt: 5 } },
    });
    expect((await phone.call("GET", "state/account")).body.entries).toHaveProperty("parental");
  });

  it("no deja leer ni escribir perfiles ajenos ni claves raras", async () => {
    const { snapshot } = await signedUp();
    const other = await signedUp();
    expect((await other.phone.call("GET", `state/${snapshot.profiles[0]!.id}`)).status).toBe(404);
    const bad = await other.phone.call("PUT", `state/${other.snapshot.profiles[0]!.id}`, {
      entries: { "../hack": { value: 1, updatedAt: 1 } },
    });
    expect(bad.status).toBe(400);
    const empty = await other.phone.call("PUT", `state/${other.snapshot.profiles[0]!.id}`, {
      entries: { "my-list": { value: null, updatedAt: 1 } },
    });
    expect(empty.status).toBe(400);
  });
});
