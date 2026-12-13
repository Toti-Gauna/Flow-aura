import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AccountsBackend, SyncedEntries } from "@/lib/accounts";
import { ACCOUNT_SYNC_KEYS, createAccountSync, PROFILE_SYNC_KEYS } from "@/lib/accounts/sync";
import {
  BIOMETRIC_ATTEMPTS_PREFIX,
  BIOMETRICS_PREFIX,
  recordBiometricFailure,
  resetBiometricsCache,
  saveFace,
  saveSigns,
} from "@/lib/biometrics";
import { notifyStoredWrite, resetScopeCache, setActiveProfileRef } from "@/lib/profiles/scope";

const MORA = { kind: "account", accountId: "cuenta_ana", id: "perfil_mora" } as const;
const face = (value: number): number[] => new Array<number>(128).fill(value);

describe("la cara y las señas no salen del dispositivo", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
    resetBiometricsCache();
    resetScopeCache();
    setActiveProfileRef(MORA);
  });

  afterEach(() => {
    setActiveProfileRef(null);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("ninguna clave sincronizada es de biometría", () => {
    const synced = [...Object.keys(PROFILE_SYNC_KEYS), ...Object.keys(ACCOUNT_SYNC_KEYS)];
    expect(synced.length).toBeGreaterThan(0);
    for (const key of synced) {
      expect(key.startsWith("flow-aura:biometrics")).toBe(false);
      expect(key).not.toMatch(/biometr|face|sign/i);
    }
    for (const name of [...Object.values(PROFILE_SYNC_KEYS), ...Object.values(ACCOUNT_SYNC_KEYS)]) {
      expect(name).not.toMatch(/biometr|face|sign/i);
    }
  });

  it("registrar la cara o las señas no sube nada a la cuenta ni usa la red", async () => {
    const pushState = vi.fn(async () => undefined);
    const pullState = vi.fn(async (): Promise<SyncedEntries> => ({}));
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const sync = createAccountSync({
      backend: { kind: "server", pushState, pullState } as unknown as AccountsBackend,
      storage: window.localStorage,
    });

    saveFace(MORA.id, [face(0.1), face(0.2)]);
    saveSigns(MORA.id, { hash: "abc", length: 4 });
    recordBiometricFailure(MORA.id);
    // Aunque alguien avisara una escritura con esas claves, la sincronización las ignora.
    notifyStoredWrite(`${BIOMETRICS_PREFIX}${MORA.id}`);
    notifyStoredWrite(BIOMETRICS_PREFIX);
    notifyStoredWrite(`${BIOMETRIC_ATTEMPTS_PREFIX}${MORA.id}`);
    await vi.advanceTimersByTimeAsync(10_000);
    await sync.flush(true);
    await sync.pull();

    expect(pushState).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    sync.stop();
  });

  it("una escritura sincronizada de verdad no arrastra la biometría", async () => {
    const pushState = vi.fn<(scope: string, entries: SyncedEntries) => Promise<void>>(
      async () => undefined,
    );
    const sync = createAccountSync({
      backend: {
        kind: "server",
        pushState,
        pullState: vi.fn(async () => ({})),
      } as unknown as AccountsBackend,
      storage: window.localStorage,
    });
    saveFace(MORA.id, [face(0.1)]);
    window.localStorage.setItem("flow-aura:my-list@cuenta_ana.perfil_mora", JSON.stringify(["a"]));
    notifyStoredWrite("flow-aura:my-list");
    await vi.advanceTimersByTimeAsync(2_000);

    expect(pushState).toHaveBeenCalledTimes(1);
    const sent = JSON.stringify(pushState.mock.calls);
    expect(sent).toContain("my-list");
    expect(sent).not.toMatch(/biometr|descriptors/);
    sync.stop();
  });

  it("el código de biometría no llama a la red ni escribe descriptores en la consola", () => {
    const files = ["lib/biometrics", "components/biometrics"].flatMap((dir) =>
      readdirSync(join(process.cwd(), dir))
        .filter((file) => /\.tsx?$/.test(file))
        .map((file) => join(process.cwd(), dir, file)),
    );
    expect(files.length).toBeGreaterThan(5);
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(
        /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|notifyStoredWrite/,
      );
      expect(source, file).not.toMatch(/console\.(log|info|debug)/);
    }
  });
});
