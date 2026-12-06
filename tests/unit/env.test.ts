import { describe, expect, it } from "vitest";

import { parseEnv } from "@/lib/env";

describe("parseEnv", () => {
  it("funciona sin ninguna variable definida", () => {
    expect(parseEnv({})).toEqual({});
  });

  it("trata strings vacíos como no definidos", () => {
    expect(parseEnv({ TMDB_API_KEY: "" }).TMDB_API_KEY).toBeUndefined();
  });

  it("rechaza una URL pública inválida con un mensaje claro", () => {
    expect(() => parseEnv({ NEXT_PUBLIC_APP_URL: "no-es-url" })).toThrow(/NEXT_PUBLIC_APP_URL/);
  });

  it("valida que la URL realtime use ws:// o wss://", () => {
    expect(
      parseEnv({ NEXT_PUBLIC_REALTIME_URL: "ws://localhost:4001" }).NEXT_PUBLIC_REALTIME_URL,
    ).toBe("ws://localhost:4001");
    expect(() => parseEnv({ NEXT_PUBLIC_REALTIME_URL: "https://ejemplo.com" })).toThrow(
      /NEXT_PUBLIC_REALTIME_URL/,
    );
  });
});
