import { beforeEach, describe, expect, it } from "vitest";

import { react, reactionCounts, REACTIONS_KEY, resetReactionsCache } from "@/lib/library/reactions";

beforeEach(() => {
  window.localStorage.clear();
  resetReactionsCache();
});

describe("reacciones", () => {
  it("elige, cambia y quita la reacción, y la persiste", () => {
    expect(react("brillo", "like")).toBe("like");
    expect(react("brillo", "love")).toBe("love");
    expect(JSON.parse(window.localStorage.getItem(REACTIONS_KEY)!)).toEqual({ brillo: "love" });
    expect(react("brillo", "love")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(REACTIONS_KEY)!)).toEqual({});
  });

  it("los conteos son estables y suman la reacción propia", () => {
    const base = reactionCounts("brillo", null);
    expect(reactionCounts("brillo", null)).toEqual(base);
    expect(reactionCounts("brillo", "like").like).toBe(base.like + 1);
  });
});
