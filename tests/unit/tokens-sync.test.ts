import { readdirSync, readFileSync } from "node:fs";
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
    for (const brand of [color.brandTeal, color.brandCyan, color.brandViolet]) {
      expect(gradient).toContain(brand);
    }
  });
});

/** Archivos .ts/.tsx de una carpeta (recursivo). */
function sources(dir: string): string[] {
  return readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("sin sombras: la profundidad se hace con luz", () => {
  it("el tema anula las escalas de sombra y no declara tokens propios", () => {
    for (const scale of ["shadow", "inset-shadow", "drop-shadow", "text-shadow"]) {
      expect(css).toMatch(new RegExp(`--${scale}-\\*:\\s*initial;`));
    }
    expect(css).not.toMatch(/--shadow-[a-z]/);
  });

  it("globals.css no usa text-shadow ni drop-shadow", () => {
    expect(css).not.toMatch(/text-shadow\s*:/);
    expect(css).not.toMatch(/drop-shadow\(/);
  });

  it("box-shadow solo compone el filo de luz interior y los anillos de Tailwind", () => {
    const declarations = css.match(/box-shadow:[^;]+;/g) ?? [];
    expect(declarations.length).toBeGreaterThan(0);
    for (const declaration of declarations) {
      expect(declaration.replace(/\s+/g, " ")).toBe(
        "box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow, 0 0 #0000), var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000);",
      );
    }
    // El filo interior es una línea de 1px sin desenfoque (luz, no sombra).
    for (const highlight of css.match(/--tw-inset-shadow:[^;]+;/g) ?? []) {
      expect(highlight).toMatch(/inset 0 1px 0 0 rgb\(255 255 255 \//);
    }
  });

  it("el design system, la marca, la landing, el pitch y el sonido no usan clases ni estilos de sombra", () => {
    const shadow =
      /shadow-(?:glow|depth|lift|sm|md|lg|xl|2xl|\[)|drop-shadow|text-shadow|boxShadow|textShadow/;
    const files = [
      "components/ui",
      "components/brand",
      "components/landing",
      "components/motion",
      "components/pitch",
      "components/sound",
    ].flatMap(sources);
    for (const file of files) {
      const lines = readFileSync(join(process.cwd(), file), "utf8")
        .split("\n")
        // El filo de luz interior de 1px (`inset-shadow-[0_1px_0_…]`) es luz, no sombra.
        .filter((line) => shadow.test(line.replace(/inset-shadow-\[0_1px_0_rgb\([^)]*\)\]/g, "")));
      expect(lines, file).toEqual([]);
    }
  });
});
