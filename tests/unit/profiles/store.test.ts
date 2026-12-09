import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  PROFILE_KEY,
  PROFILES,
  profileById,
  profileHome,
  setActiveProfile,
  useActiveProfile,
} from "@/lib/profiles";

afterEach(() => window.localStorage.clear());

describe("perfiles", () => {
  it("hay cuatro perfiles con ids únicos y uno solo es Kids", () => {
    expect(PROFILES).toHaveLength(4);
    expect(new Set(PROFILES.map((p) => p.id)).size).toBe(4);
    expect(PROFILES.filter((p) => p.kids).map((p) => p.id)).toEqual(["kids"]);
  });

  it("Kids abre /kids y el resto la Home", () => {
    expect(profileHome({ kids: true })).toBe("/kids");
    expect(profileHome({ kids: false })).toBe("/home");
  });

  it("busca por id y devuelve null si no existe", () => {
    expect(profileById("familia")?.name).toBe("Familia");
    expect(profileById("nadie")).toBeNull();
    expect(profileById(null)).toBeNull();
  });

  it("guarda el perfil elegido y avisa a quien lo está mirando", () => {
    const { result } = renderHook(() => useActiveProfile());
    expect(result.current).toBeNull();
    act(() => setActiveProfile("invitado"));
    expect(window.localStorage.getItem(PROFILE_KEY)).toBe("invitado");
    expect(result.current?.id).toBe("invitado");
  });
});
