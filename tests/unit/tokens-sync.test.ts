import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { color, radius } from "@/lib/design/tokens";
import { duration, easing } from "@/lib/motion/tokens";

const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");

/** Lee el valor de una variable CSS declarada en globals.css. */
function cssVar(name: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match?.[1]) throw new Error(`Variable CSS --${name} no encontrada en globals.css`);
  return match[1].trim();
}

const kebab = (s: string) => s.replace(/[A-Z\d]/g, (c) => `-${c.toLowerCase()}`);

describe("tokens: CSS (@theme) y TypeScript son equivalentes", () => {
  it.each(Object.entries(color))("color %s", (name, value) => {
    expect(cssVar(`color-${kebab(name)}`).toLowerCase()).toBe(value.toLowerCase());
  });

  it.each(Object.entries(radius))("radio %s", (name, px) => {
    expect(cssVar(`radius-${name}`)).toBe(`${px}px`);
  });

  it.each(Object.entries(duration))("duración %s", (name, ms) => {
    expect(cssVar(`duration-${name}`)).toBe(`${ms}ms`);
  });

  it.each(Object.entries(easing))("easing %s", (name, bezier) => {
    expect(cssVar(`ease-${name}`).replace(/\s+/g, "")).toBe(`cubic-bezier(${bezier.join(",")})`);
  });

  it("el gradiente aura usa los colores de marca", () => {
    const gradient = cssVar("gradient-aura").toLowerCase();
    for (const brand of [color.brandViolet, color.brandMagenta, color.brandCyan]) {
      expect(gradient).toContain(brand);
    }
  });
});
