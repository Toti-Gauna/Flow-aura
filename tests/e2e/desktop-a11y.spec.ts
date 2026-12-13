import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

/**
 * Accesibilidad automática (axe, WCAG 2.1 A y AA) de las pantallas principales, en español y
 * en inglés. Aura Flow tiene su propio recorrido en `aura-flow-a11y.spec.ts`.
 */

async function audit(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html.slice(0, 140)).join(" | ")}`,
  );
  expect(summary, `${label}: violaciones de accesibilidad`).toEqual([]);
}

const PAGES: [path: string, heading: RegExp][] = [
  ["/", /Ingresá|Sign in/],
  ["/conoce", /Flow Aura/],
  ["/perfiles", /mirar|watching/i],
  ["/home", /./],
  ["/title/distrito-neon", /Distrito Neón/],
  ["/search", /Buscar|Search/],
  ["/live", /En vivo|Live/],
  ["/my-list", /Mi Lista|My List/],
  ["/aura", /Jugá en familia|Play together/],
  ["/cuenta", /Mi cuenta|My account/],
  ["/cuenta/aura", /Tu Aura|Your Aura/],
  ["/games/memoria", /Memoria|Memory/],
  ["/games/trivia", /Trivia/],
  ["/offline", /Sin conexión|offline/i],
];

for (const prefix of ["", "/en"]) {
  for (const [path, heading] of PAGES) {
    const url = `${prefix}${path === "/" && prefix ? "" : path}` || "/";
    test(`${url} sin violaciones de axe`, async ({ page }) => {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1 }).first()).toHaveAccessibleName(heading);
      // Las animaciones de entrada terminan antes de medir contraste.
      await page.waitForTimeout(600);
      await audit(page, url);
    });
  }
}
