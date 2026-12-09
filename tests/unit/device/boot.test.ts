import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  DEVICE_STORAGE,
  getOverrides,
  refreshCapability,
  setCapabilityOverride,
  setDeviceOverride,
  useCapability,
  useCapabilityFeatures,
  useDeviceTier,
} from "@/lib/device";
import { deviceBootScript } from "@/lib/device/boot";
import { downgradeCapability, resetDowngradesForTests } from "@/lib/device/store";

const root = document.documentElement;
const TIZEN = "Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36 TV Safari/537.36";

function setUserAgent(value: string) {
  Object.defineProperty(navigator, "userAgent", { value, configurable: true });
}

function setUrl(search: string) {
  window.history.replaceState(null, "", `/home${search}`);
}

/** Corre el script tal como lo inyecta el layout. */
function runBootScript() {
  new Function(deviceBootScript())();
}

const originalUa = navigator.userAgent;

beforeEach(() => {
  localStorage.clear();
  delete root.dataset.device;
  delete root.dataset.capability;
  delete root.dataset.capabilityForced;
  delete root.dataset.capabilitySettled;
  resetDowngradesForTests();
  setUrl("");
});

afterEach(() => setUserAgent(originalUa));

describe("script de arranque", () => {
  it("marca plataforma y capacidad en <html>", () => {
    setUserAgent(TIZEN);
    runBootScript();
    expect(root.dataset.device).toBe("tv");
    expect(["lite", "balanced", "high"]).toContain(root.dataset.capability);
  });

  it("?device= se guarda y ?device=auto lo borra", () => {
    setUrl("?device=tv");
    runBootScript();
    expect(root.dataset.device).toBe("tv");
    expect(localStorage.getItem(DEVICE_STORAGE.device)).toBe("tv");

    setUrl("");
    runBootScript();
    expect(root.dataset.device).toBe("tv");

    setUrl("?device=auto");
    runBootScript();
    expect(root.dataset.device).toBe("desktop");
    expect(localStorage.getItem(DEVICE_STORAGE.device)).toBeNull();
  });

  it("?tier= fuerza la capacidad solo para esa carga", () => {
    setUrl("?tier=lite");
    runBootScript();
    expect(root.dataset.capability).toBe("lite");
    expect(root.dataset.capabilityForced).toBe("true");
    setUrl("");
    runBootScript();
    expect(root.dataset.capabilityForced).toBeUndefined();
  });

  it("la capacidad queda firme con un probe guardado o un tier forzado (no antes)", () => {
    runBootScript();
    expect(root.dataset.capabilitySettled).toBeUndefined();
    localStorage.setItem(
      DEVICE_STORAGE.probe,
      JSON.stringify({ ua: navigator.userAgent, gpu: "Apple M2", frameTimeMs: 16.7 }),
    );
    runBootScript();
    expect(root.dataset.capabilitySettled).toBe("true");

    localStorage.clear();
    setUrl("?tier=ultra");
    runBootScript();
    expect(root.dataset.capabilitySettled).toBe("true");
  });

  it("usa el probe guardado si es del mismo navegador", () => {
    localStorage.setItem(
      DEVICE_STORAGE.probe,
      JSON.stringify({ ua: navigator.userAgent, gpu: null, frameTimeMs: 16 }),
    );
    runBootScript();
    expect(root.dataset.capability).toBe("lite");

    localStorage.setItem(
      DEVICE_STORAGE.probe,
      JSON.stringify({ ua: "otro navegador", gpu: null, frameTimeMs: 16 }),
    );
    runBootScript();
    expect(root.dataset.capability).not.toBe("lite");
  });

  it("valores inválidos se ignoran", () => {
    setUrl("?device=heladera&tier=maximo");
    runBootScript();
    expect(root.dataset.device).toBe("desktop");
    expect(root.dataset.capabilityForced).toBeUndefined();
  });
});

describe("hooks y overrides", () => {
  it("los hooks siguen a los atributos de <html>", async () => {
    root.dataset.device = "desktop";
    root.dataset.capability = "high";
    const { result } = renderHook(() => ({
      device: useDeviceTier(),
      capability: useCapability(),
      features: useCapabilityFeatures(),
    }));
    expect(result.current.device).toBe("desktop");
    expect(result.current.features.particles).toBe(2000);

    await act(async () => {
      root.dataset.device = "tv";
      root.dataset.capability = "lite";
    });
    expect(result.current.device).toBe("tv");
    expect(result.current.capability).toBe("lite");
    expect(result.current.features.webgl).toBe("none");
  });

  it("los overrides se guardan y se pueden quitar", () => {
    setDeviceOverride("mobile");
    expect(root.dataset.device).toBe("mobile");
    setCapabilityOverride("balanced");
    expect(root.dataset.capability).toBe("balanced");
    expect(getOverrides()).toEqual({ device: "mobile", capability: "balanced" });

    setDeviceOverride(null);
    setCapabilityOverride(null);
    expect(getOverrides()).toEqual({ device: null, capability: null });
    expect(root.dataset.device).toBe("desktop");
    expect(root.dataset.capabilityForced).toBeUndefined();
  });

  it("el regulador baja escalones que sobreviven a un recálculo, salvo con tier forzado", () => {
    root.dataset.device = "desktop";
    const base = refreshCapability();
    expect(downgradeCapability()).toBe(true);
    const lowered = root.dataset.capability;
    expect(lowered).not.toBe(base);
    expect(refreshCapability()).toBe(lowered);

    setCapabilityOverride("high");
    expect(downgradeCapability()).toBe(false);
    expect(root.dataset.capability).toBe("high");
  });

  it("refreshCapability respeta la plataforma que ya estaba", () => {
    root.dataset.device = "tv";
    refreshCapability();
    expect(root.dataset.device).toBe("tv");
  });
});
