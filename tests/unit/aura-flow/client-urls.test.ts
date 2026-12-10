import { describe, expect, it } from "vitest";

import {
  displayUrl,
  joinUrl,
  resolveJoinBase,
  resolveRealtimeUrl,
  type PageLocation,
} from "@/lib/games/aura-flow/client/urls";
import { auraColor, AURA_PALETTE } from "@/lib/games/aura-flow/palette";

const page = (href: string): PageLocation => {
  const url = new URL(href);
  return { protocol: url.protocol, hostname: url.hostname, port: url.port, origin: url.origin };
};

describe("resolveRealtimeUrl", () => {
  it("sin configuración usa el host de la página en el puerto 4001", () => {
    expect(resolveRealtimeUrl(undefined, page("http://localhost:3000/j/ABCD"))).toBe(
      "ws://localhost:4001",
    );
    expect(resolveRealtimeUrl(undefined, page("http://192.168.0.10:3000/j/ABCD"))).toBe(
      "ws://192.168.0.10:4001",
    );
    expect(resolveRealtimeUrl(undefined, page("https://aura.example/j/ABCD"))).toBe(
      "wss://aura.example:4001",
    );
  });

  it("respeta la URL configurada", () => {
    expect(
      resolveRealtimeUrl("wss://rt.example.com", page("https://aura.example/games/aura-flow")),
    ).toBe("wss://rt.example.com");
  });

  it("si la URL apunta a localhost y la página no, usa el host de la página", () => {
    expect(resolveRealtimeUrl("ws://localhost:4001", page("http://192.168.0.10:3000/"))).toBe(
      "ws://192.168.0.10:4001",
    );
    expect(resolveRealtimeUrl("ws://localhost:4001", page("http://localhost:3000/"))).toBe(
      "ws://localhost:4001",
    );
  });
});

describe("resolveJoinBase", () => {
  it("en localhost usa la IP de la red local para que el celular llegue", () => {
    expect(resolveJoinBase(page("http://localhost:3000/"), ["192.168.0.10"])).toBe(
      "http://192.168.0.10:3000",
    );
  });

  it("sin IP de red o con un host real, usa el origen de la página", () => {
    expect(resolveJoinBase(page("http://localhost:3000/"), [])).toBe("http://localhost:3000");
    expect(resolveJoinBase(page("https://aura.example/"), ["10.0.0.2"])).toBe(
      "https://aura.example",
    );
  });

  it("arma la URL corta y su versión para mostrar", () => {
    const url = joinUrl("https://aura.example", "ABCD");
    expect(url).toBe("https://aura.example/j/ABCD");
    expect(displayUrl(url)).toBe("aura.example/j/ABCD");
    // Sitio estático (Pages): una sola página para todas las salas, con el código en la query.
    expect(joinUrl("https://user.github.io", "ABCD", { staticSite: true, basePath: "/repo" })).toBe(
      "https://user.github.io/repo/j/?code=ABCD",
    );
  });
});

describe("paleta de aura", () => {
  it("tiene 8 colores con nombre y normaliza índices fuera de rango", () => {
    expect(AURA_PALETTE).toHaveLength(8);
    expect(new Set(AURA_PALETTE.map((c) => c.name.es)).size).toBe(8);
    expect(new Set(AURA_PALETTE.map((c) => c.name.en)).size).toBe(8);
    expect(auraColor(9)).toBe(AURA_PALETTE[1]);
    expect(auraColor(-1)).toBe(AURA_PALETTE[7]);
  });
});
