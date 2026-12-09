import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { signOut, signUp, createProfile, deleteProfile, useAccount } from "@/lib/accounts";
import { createDeviceBackend } from "@/lib/accounts/device-backend";
import { ACCOUNT_CACHE_KEY, setAccountsBackend } from "@/lib/accounts/store";
import { PROFILE_KEY, useActiveProfile } from "@/lib/profiles";
import { resetScopeCache, setActiveProfileRef } from "@/lib/profiles/scope";

beforeEach(() => {
  window.localStorage.clear();
  resetScopeCache();
  setAccountsBackend(
    createDeviceBackend({
      storage: window.localStorage,
      passwordIterations: 1000,
      pinIterations: 1000,
    }),
  );
});

afterEach(() => setAccountsBackend(null));

const ANA = { name: "Ana", email: "ana@ejemplo.com", password: "aura-de-ana" };

describe("sesión en el cliente", () => {
  it("arranca cargando y confirma que no hay sesión", async () => {
    const { result } = renderHook(() => useAccount());
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.snapshot).toBeNull();
  });

  it("crear cuenta deja la sesión cacheada (sin secretos) y el perfil activo se resuelve", async () => {
    const { result } = renderHook(() => ({ account: useAccount(), profile: useActiveProfile() }));
    const snapshot = await act(() => signUp(ANA));
    expect(result.current.account.snapshot).toEqual(snapshot);
    expect(window.localStorage.getItem(ACCOUNT_CACHE_KEY)).not.toContain(ANA.password);

    const first = snapshot.profiles[0]!;
    act(() =>
      setActiveProfileRef({ kind: "account", accountId: snapshot.account.id, id: first.id }),
    );
    expect(result.current.profile).toMatchObject({
      key: `cuenta:${first.id}`,
      name: "Ana",
      avatar: "orbe",
      locked: false,
    });
  });

  it("borrar el perfil activo o salir de la cuenta suelta el perfil elegido", async () => {
    const snapshot = await signUp(ANA);
    const second = (
      await createProfile({ name: "Mora", avatar: "gato", palette: "rosa", kids: true })
    ).profiles[1]!;
    setActiveProfileRef({ kind: "account", accountId: snapshot.account.id, id: second.id });
    await deleteProfile(second.id);
    expect(window.localStorage.getItem(PROFILE_KEY)).toBeNull();

    setActiveProfileRef({
      kind: "account",
      accountId: snapshot.account.id,
      id: snapshot.profiles[0]!.id,
    });
    await signOut();
    expect(window.localStorage.getItem(PROFILE_KEY)).toBeNull();
    expect(window.localStorage.getItem(ACCOUNT_CACHE_KEY)).toBeNull();
  });

  it("sin servidor, salir conserva los datos de los perfiles (son la única copia)", async () => {
    const snapshot = await signUp(ANA);
    const key = `flow-aura:my-list@${snapshot.account.id}.${snapshot.profiles[0]!.id}`;
    window.localStorage.setItem(key, JSON.stringify(["distrito-neon"]));
    await signOut();
    expect(window.localStorage.getItem(key)).not.toBeNull();
  });
});
