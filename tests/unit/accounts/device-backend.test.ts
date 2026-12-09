import { beforeEach, describe, expect, it } from "vitest";

import type { AccountsBackend } from "@/lib/accounts";
import { ACCOUNTS_DB_KEY, createDeviceBackend, SESSION_KEY } from "@/lib/accounts/device-backend";

/** Un navegador de mentira: la "TV" y el celular comparten el almacenamiento, como dos pestañas. */
function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

let storage: ReturnType<typeof memoryStorage>;
let clock: number;
let backend: AccountsBackend;

const ANA = { name: "Ana Gómez", email: "ana@ejemplo.com", password: "aura-de-ana" };
const profile = (name: string, extra: object = {}) => ({
  name,
  avatar: "gato" as const,
  palette: "rosa" as const,
  kids: false,
  ...extra,
});

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

beforeEach(() => {
  storage = memoryStorage();
  clock = Date.parse("2026-12-09T15:00:00Z");
  backend = createDeviceBackend({
    storage,
    now: () => clock,
    passwordIterations: 1000,
    pinIterations: 1000,
  });
});

describe("cuentas en el navegador", () => {
  it("crear cuenta inicia sesión con un primer perfil y no guarda la contraseña", async () => {
    const snapshot = await backend.signUp(ANA);
    expect(snapshot.account).toMatchObject({ email: "ana@ejemplo.com", name: "Ana Gómez" });
    expect(snapshot.profiles).toEqual([
      expect.objectContaining({ name: "Ana", kids: false, locked: false }),
    ]);
    expect(storage.map.get(ACCOUNTS_DB_KEY)).not.toContain(ANA.password);
    await expect(backend.session()).resolves.toEqual(snapshot);
  });

  it("no deja repetir el email (sin importar mayúsculas)", async () => {
    await backend.signUp(ANA);
    await expectCode(backend.signUp({ ...ANA, email: "ANA@ejemplo.com" }), "email-taken");
  });

  it("valida lo que llega", async () => {
    await expectCode(backend.signUp({ ...ANA, password: "corta" }), "invalid-input");
  });

  it("salir y volver a entrar; datos incorrectos dan el mismo error", async () => {
    await backend.signUp(ANA);
    await backend.signOut();
    await expect(backend.session()).resolves.toBeNull();
    await expectCode(backend.signIn({ ...ANA, password: "otra-cosa" }), "invalid-credentials");
    await expectCode(backend.signIn({ ...ANA, email: "nadie@ejemplo.com" }), "invalid-credentials");
    const snapshot = await backend.signIn({ email: " Ana@Ejemplo.com", password: ANA.password });
    expect(snapshot.account.email).toBe("ana@ejemplo.com");
  });

  it("sin sesión, todo lo de la cuenta pide ingresar", async () => {
    await expectCode(backend.createProfile(profile("Mora")), "no-session");
    await expectCode(backend.devices(), "no-session");
    await expectCode(backend.findActivation("BCDFGHJK"), "no-session");
  });
});

describe("perfiles", () => {
  beforeEach(async () => {
    await backend.signUp(ANA);
  });

  it("crea, edita y borra perfiles", async () => {
    let snapshot = await backend.createProfile(profile("Mora", { kids: true }));
    const mora = snapshot.profiles[1]!;
    expect(mora).toMatchObject({ name: "Mora", kids: true, locked: false, avatar: "gato" });

    snapshot = await backend.updateProfile(mora.id, profile("Morita", { kids: true }));
    expect(snapshot.profiles[1]).toMatchObject({ id: mora.id, name: "Morita" });

    snapshot = await backend.deleteProfile(mora.id);
    expect(snapshot.profiles).toHaveLength(1);
    await expectCode(backend.deleteProfile(mora.id), "not-found");
  });

  it("hasta 6 perfiles y nunca menos de uno", async () => {
    for (let i = 2; i <= 6; i += 1) await backend.createProfile(profile(`Perfil ${i}`));
    await expectCode(backend.createProfile(profile("Séptimo")), "profile-limit");
    const { profiles } = (await backend.session())!;
    for (const item of profiles.slice(1)) await backend.deleteProfile(item.id);
    await expectCode(backend.deleteProfile(profiles[0]!.id), "last-profile");
  });

  it("el PIN se guarda como hash; editar sin PIN lo conserva y null lo quita", async () => {
    let snapshot = await backend.createProfile(profile("Papá", { pin: "4821" }));
    const id = snapshot.profiles[1]!.id;
    expect(snapshot.profiles[1]!.locked).toBe(true);
    expect(storage.map.get(ACCOUNTS_DB_KEY)).not.toContain("4821");

    snapshot = await backend.updateProfile(id, profile("Papá Pato"));
    expect(snapshot.profiles[1]!.locked).toBe(true);
    await expect(backend.unlockProfile(id, "4821")).resolves.toBeUndefined();
    await expectCode(backend.unlockProfile(id, "0000"), "wrong-pin");

    snapshot = await backend.updateProfile(id, profile("Papá Pato", { pin: null }));
    expect(snapshot.profiles[1]!.locked).toBe(false);
    await expect(backend.unlockProfile(id, "0000")).resolves.toBeUndefined();
  });

  it("después de 5 PIN mal, espera un minuto", async () => {
    const snapshot = await backend.createProfile(profile("Papá", { pin: "4821" }));
    const id = snapshot.profiles[1]!.id;
    for (let i = 0; i < 5; i += 1) await expectCode(backend.unlockProfile(id, "1111"), "wrong-pin");
    await expectCode(backend.unlockProfile(id, "4821"), "rate-limited");
    clock += 61_000;
    await expect(backend.unlockProfile(id, "4821")).resolves.toBeUndefined();
  });
});

describe("activación de la TV por código", () => {
  it("la TV pide un código, el celular lo aprueba y la TV entra con la cuenta", async () => {
    const ticket = await backend.startActivation("tv", "Samsung Smart TV");
    expect(ticket.userCode).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{8}$/);
    expect(ticket.interval).toBe(3);
    expect(storage.map.get(ACCOUNTS_DB_KEY)).not.toContain(ticket.deviceCode);
    await expect(backend.pollActivation(ticket.deviceCode)).resolves.toEqual({ status: "pending" });

    // El celular (otra pestaña del mismo navegador) entra a la cuenta y aprueba.
    const phone = await backend.signUp(ANA);
    await expect(backend.findActivation(ticket.userCode)).resolves.toMatchObject({
      deviceName: "Samsung Smart TV",
      platform: "tv",
    });
    await backend.answerActivation(ticket.userCode, true);

    // Misma cuenta en el navegador: la sesión no cambia.
    const poll = await backend.pollActivation(ticket.deviceCode);
    expect(poll).toEqual({ status: "approved", snapshot: phone });
    expect(JSON.parse(storage.map.get(SESSION_KEY)!)).toMatchObject({ deviceId: null });

    // El pedido se usa una sola vez.
    await expect(backend.pollActivation(ticket.deviceCode)).resolves.toEqual({ status: "expired" });
    const devices = await backend.devices();
    expect(devices).toEqual([
      expect.objectContaining({ name: "Samsung Smart TV", platform: "tv", current: false }),
    ]);
  });

  it("si la TV no tenía la cuenta, entra con su dispositivo y desvincularlo la saca", async () => {
    await backend.signUp(ANA);
    const ticket = await backend.startActivation("tv", "Smart TV");
    await backend.answerActivation(ticket.userCode, true);
    await backend.signOut();

    const poll = await backend.pollActivation(ticket.deviceCode);
    expect(poll.status).toBe("approved");
    const [device] = await backend.devices();
    expect(device).toMatchObject({ current: true });

    await backend.revokeDevice(device!.id);
    await expect(backend.session()).resolves.toBeNull();
  });

  it("'No fui yo' rechaza el pedido", async () => {
    await backend.signUp(ANA);
    const ticket = await backend.startActivation("tv", "Smart TV");
    await backend.answerActivation(ticket.userCode, false);
    await expect(backend.pollActivation(ticket.deviceCode)).resolves.toEqual({ status: "denied" });
    await expectCode(backend.answerActivation(ticket.userCode, true), "expired-code");
  });

  it("el código vence a los 10 minutos y uno inventado no existe", async () => {
    await backend.signUp(ANA);
    const ticket = await backend.startActivation("tv", "Smart TV");
    clock += 10 * 60_000;
    await expect(backend.pollActivation(ticket.deviceCode)).resolves.toEqual({ status: "expired" });
    await expectCode(backend.findActivation(ticket.userCode), "expired-code");
    await expectCode(backend.findActivation("BCDFGHJK"), "expired-code");
    await expect(backend.pollActivation("inventado")).resolves.toEqual({ status: "expired" });
  });

  it("no se puede desvincular un dispositivo de otra cuenta", async () => {
    await backend.signUp(ANA);
    const ticket = await backend.startActivation("tv", "Smart TV");
    await backend.answerActivation(ticket.userCode, true);
    const [device] = await backend.devices();
    await backend.signUp({ ...ANA, email: "beto@ejemplo.com" });
    await expectCode(backend.revokeDevice(device!.id), "not-found");
  });
});
