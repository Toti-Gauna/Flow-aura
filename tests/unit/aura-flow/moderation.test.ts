import { describe, expect, it } from "vitest";

import { isBlockedText } from "@/lib/games/aura-flow/moderation";

describe("filtro de insultos", () => {
  it.each(["boludo", "Qué MIERDA", "mierdaaaa", "forrrro", "fuck you", "caralho", "la puta"])(
    "bloquea '%s'",
    (text) => expect(isBlockedText(text)).toBe(true),
  );

  it.each(["foro", "computadora", "disputa", "perro", "shitake", "ortodoncia", "concierto"])(
    "deja pasar '%s'",
    (text) => expect(isBlockedText(text)).toBe(false),
  );
});
