import { describe, expect, it } from "vitest";

import { hubCopy } from "@/components/games/hub/copy";
import { FALLBACK_GAME_ICON, GAME_ICONS, KIND_ICONS } from "@/components/games/hub/icons";
import { GAME_KINDS, GAMES, gamesOfKind } from "@/lib/games/registry";

describe("hub de juegos", () => {
  it("cada juego del registro tiene su ícono en el mapa", () => {
    const missing = GAMES.filter((game) => !GAME_ICONS[game.icon]).map(
      (game) => `${game.slug}: ${game.icon}`,
    );
    expect(missing).toEqual([]);
  });

  it("un nombre desconocido cae en el ícono por defecto", () => {
    expect(GAME_ICONS["NoExiste"] ?? FALLBACK_GAME_ICON).toBe(FALLBACK_GAME_ICON);
  });

  it("cada familia tiene ícono y textos en los dos idiomas, y al menos un juego", () => {
    for (const kind of GAME_KINDS) {
      expect(KIND_ICONS[kind]).toBeDefined();
      expect(hubCopy.es.kinds[kind].heading).not.toBe("");
      expect(hubCopy.en.kinds[kind].heading).not.toBe("");
      expect(gamesOfKind(kind).length).toBeGreaterThan(0);
    }
  });

  it("los slugs y los links no se repiten", () => {
    expect(new Set(GAMES.map((game) => game.slug)).size).toBe(GAMES.length);
    expect(new Set(GAMES.map((game) => game.href)).size).toBe(GAMES.length);
  });
});
