import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { faceModelsUrl } from "@/components/biometrics/face-engine";
import {
  AccountError,
  createProfile,
  deleteProfile,
  refreshAccount,
  signUp,
  unlockProfile,
  updateProfile,
} from "@/lib/accounts";
import { createDeviceBackend } from "@/lib/accounts/device-backend";
import { setAccountsBackend } from "@/lib/accounts/store";
import {
  biometricAttempts,
  loadBiometrics,
  recordBiometricFailure,
  resetBiometricsCache,
  saveFace,
  saveSigns,
} from "@/lib/biometrics";
import { resetScopeCache } from "@/lib/profiles/scope";

const ANA = { name: "Ana", email: "ana@ejemplo.com", password: "aura-de-ana" };
const MORA = { name: "Mora", avatar: "gato", palette: "rosa", kids: false } as const;
const face = (value: number): number[] => new Array<number>(128).fill(value);

beforeEach(() => {
  window.localStorage.clear();
  resetScopeCache();
  resetBiometricsCache();
  setAccountsBackend(
    createDeviceBackend({
      storage: window.localStorage,
      passwordIterations: 1000,
      pinIterations: 1000,
    }),
  );
});

afterEach(() => {
  setAccountsBackend(null);
  vi.unstubAllEnvs();
});

/** Una cuenta con un segundo perfil con PIN, cara y señas registradas. */
async function enrolledProfile(): Promise<string> {
  await signUp(ANA);
  const snapshot = await createProfile({ ...MORA, pin: "2468" });
  const id = snapshot.profiles[1]!.id;
  saveFace(id, [face(0.1)]);
  saveSigns(id, { hash: "abc", length: 4 });
  return id;
}

describe("la cara y las señas dependen del PIN del perfil", () => {
  it("guardar el perfil sin tocar el PIN las conserva", async () => {
    const id = await enrolledProfile();
    await updateProfile(id, { ...MORA, name: "Morita" });
    expect(loadBiometrics(id).face).toBeDefined();
    expect(loadBiometrics(id).signs).toBeDefined();
  });

  it("quitar el PIN las borra", async () => {
    const id = await enrolledProfile();
    recordBiometricFailure(id);
    await updateProfile(id, { ...MORA, pin: null });
    expect(loadBiometrics(id)).toEqual({});
    expect(biometricAttempts(id).failures).toBe(0);
  });

  it("cambiar el PIN las borra (hay que registrarlas de nuevo con el PIN nuevo)", async () => {
    const id = await enrolledProfile();
    await updateProfile(id, { ...MORA, pin: "1357" });
    expect(loadBiometrics(id)).toEqual({});
  });

  it("si guardar falla, no se borra nada", async () => {
    const id = await enrolledProfile();
    await expect(updateProfile(id, { ...MORA, name: "", pin: null })).rejects.toBeInstanceOf(
      AccountError,
    );
    expect(loadBiometrics(id).face).toBeDefined();
  });

  it("borrar el perfil las borra", async () => {
    const id = await enrolledProfile();
    await deleteProfile(id);
    expect(loadBiometrics(id)).toEqual({});
    expect(Object.keys(window.localStorage).filter((key) => key.includes("biometrics"))).toEqual(
      [],
    );
  });

  it("un perfil que quedó sin PIN (desde otro dispositivo) pierde lo registrado acá", async () => {
    await signUp(ANA);
    const snapshot = await createProfile(MORA);
    const id = snapshot.profiles[1]!.id;
    // Quedó de cuando tenía PIN.
    saveFace(id, [face(0.1)]);
    await refreshAccount();
    expect(loadBiometrics(id)).toEqual({});
  });

  it("los demás perfiles no se tocan", async () => {
    const id = await enrolledProfile();
    const other = (await createProfile({ ...MORA, name: "Leo", pin: "1111" })).profiles[2]!.id;
    saveFace(other, [face(0.2)]);
    await updateProfile(id, { ...MORA, pin: null });
    expect(loadBiometrics(other).face).toBeDefined();
  });

  it("el PIN correcto reinicia los intentos; uno incorrecto, no", async () => {
    const id = await enrolledProfile();
    for (let i = 0; i < 5; i += 1) recordBiometricFailure(id);
    await expect(unlockProfile(id, "0000")).rejects.toBeInstanceOf(AccountError);
    expect(biometricAttempts(id).locked).toBe(true);
    await unlockProfile(id, "2468");
    expect(biometricAttempts(id).failures).toBe(0);
  });
});

describe("modelos de reconocimiento facial", () => {
  const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as {
    scripts: Record<string, string>;
    dependencies: Record<string, string>;
  };

  it("se copian al instalar y antes de cada build (si no, el sitio publicado no los tiene)", () => {
    expect(pkg.dependencies["@vladmandic/face-api"]).toBeDefined();
    for (const script of ["postinstall", "build", "build:pages"]) {
      expect(pkg.scripts[script]).toContain("node scripts/copy-face-models.mjs");
    }
  });

  it("los sirve el propio sitio, respetando el basePath de Pages", () => {
    expect(faceModelsUrl()).toBe("/face-models");
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/Flow-aura");
    expect(faceModelsUrl()).toBe("/Flow-aura/face-models");
  });

  it("se copian justo los tres modelos que usa el motor, y no se versionan", () => {
    const script = readFileSync(join(process.cwd(), "scripts/copy-face-models.mjs"), "utf8");
    for (const model of [
      "tiny_face_detector_model",
      "face_landmark_68_tiny_model",
      "face_recognition_model",
    ]) {
      expect(script).toContain(model);
    }
    expect(script).not.toMatch(/ssd_mobilenet|age_gender|face_expression/);
    expect(readFileSync(join(process.cwd(), ".gitignore"), "utf8")).toContain(
      "/public/face-models/",
    );
  });
});
