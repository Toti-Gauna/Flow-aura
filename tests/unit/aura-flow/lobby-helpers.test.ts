import { describe, expect, it } from "vitest";

import { pickNext, type Box } from "@/lib/device/spatial-navigation";
import {
  isPrivateHost,
  privateDevOriginPatterns,
  privateIPv4Addresses,
} from "@/lib/games/aura-flow/network";
import {
  effectiveDrawSeconds,
  roundsLabel,
  stepOption,
  ROUND_OPTIONS,
} from "@/lib/games/aura-flow/settings-options";
import { DEFAULT_SETTINGS } from "@/lib/games/aura-flow/state-machine";

const box = (x: number, y: number, width = 100, height = 50): Box => ({ x, y, width, height });

describe("pickNext (navegación espacial)", () => {
  //  [A] [B] [C]
  //  [D]     [E]
  const A = box(0, 0);
  const B = box(150, 0);
  const C = box(300, 0);
  const D = box(0, 100);
  const E = box(300, 100);
  const all = [A, B, C, D, E];
  const others = (from: Box) => all.filter((b) => b !== from);
  const next = (from: Box, dir: Parameters<typeof pickNext>[2]) => {
    const list = others(from);
    return list[pickNext(from, list, dir)];
  };

  it("elige el vecino más cercano en la dirección pedida", () => {
    expect(next(A, "right")).toBe(B);
    expect(next(B, "right")).toBe(C);
    expect(next(A, "down")).toBe(D);
    expect(next(E, "up")).toBe(C);
    expect(next(E, "left")).toBe(D);
  });

  it("prefiere lo alineado aunque haya algo más cerca en diagonal", () => {
    // Desde B hacia abajo: D y E están a la misma distancia vertical; ninguno alineado,
    // gana el de menor desvío lateral (empate → el primero).
    expect([D, E]).toContain(next(B, "down"));
    expect(next(C, "down")).toBe(E);
  });

  it("devuelve -1 cuando no hay nada en esa dirección", () => {
    expect(pickNext(A, others(A), "left")).toBe(-1);
    expect(pickNext(A, others(A), "up")).toBe(-1);
  });
});

describe("red local", () => {
  it("reconoce hosts privados y públicos", () => {
    for (const host of ["localhost", "127.0.0.1", "10.1.2.3", "192.168.0.10", "172.20.0.5"]) {
      expect(isPrivateHost(host), host).toBe(true);
    }
    for (const host of ["8.8.8.8", "172.32.0.1", "example.com", "192.169.0.1"]) {
      expect(isPrivateHost(host), host).toBe(false);
    }
  });

  it("lista IPv4 privadas sin internas ni duplicadas, priorizando 192.168", () => {
    expect(
      privateIPv4Addresses({
        lo: [{ address: "127.0.0.1", family: "IPv4", internal: true }],
        docker0: [{ address: "172.17.0.1", family: "IPv4", internal: false }],
        wlan0: [
          { address: "192.168.0.23", family: "IPv4", internal: false },
          { address: "fe80::1", family: "IPv6", internal: false },
        ],
        vpn: [{ address: "10.8.0.2", family: 4, internal: false }],
        public: [{ address: "200.1.1.1", family: "IPv4", internal: false }],
        dup: [{ address: "192.168.0.23", family: "IPv4", internal: false }],
        none: undefined,
      }),
    ).toEqual(["192.168.0.23", "10.8.0.2", "172.17.0.1"]);
  });

  it("genera patrones de allowedDevOrigins solo para rangos privados", () => {
    const patterns = privateDevOriginPatterns();
    expect(patterns).toContain("192.168.*.*");
    expect(patterns).toContain("10.*.*.*");
    expect(patterns).toContain("172.16.*.*");
    expect(patterns).toContain("172.31.*.*");
    expect(patterns).not.toContain("172.32.*.*");
  });
});

describe("opciones de ajustes", () => {
  it("rondas: automático según jugadores y etiqueta corta", () => {
    expect(roundsLabel(null, 2)).toBe("Automático (6)");
    expect(roundsLabel(null, 5)).toBe("Automático (10)");
    expect(roundsLabel(null, 5, true)).toBe("Auto (10)");
    expect(roundsLabel(8, 5)).toBe("8 rondas");
    expect(roundsLabel(8, 5, true)).toBe("8");
  });

  it("stepOption avanza sin dar la vuelta y recupera valores fuera de la lista", () => {
    expect(stepOption(ROUND_OPTIONS, null, 1)).toBe(4);
    expect(stepOption(ROUND_OPTIONS, null, -1)).toBeNull();
    expect(stepOption(ROUND_OPTIONS, 20, 1)).toBe(20);
    expect(stepOption(ROUND_OPTIONS, 7, 1)).toBeNull();
  });

  it("relámpago fija 40 s más el tiempo extra", () => {
    expect(effectiveDrawSeconds({ ...DEFAULT_SETTINGS, drawSeconds: 90 })).toBe(90);
    expect(
      effectiveDrawSeconds({
        ...DEFAULT_SETTINGS,
        mode: "lightning",
        drawSeconds: 90,
        extraSeconds: 10,
      }),
    ).toBe(50);
  });
});
