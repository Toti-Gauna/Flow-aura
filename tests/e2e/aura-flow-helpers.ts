import AxeBuilder from "@axe-core/playwright";
import { devices, expect, type Browser, type Locator, type Page } from "@playwright/test";

/** Dispositivos de los tests de Aura Flow: TV 1920×1080 sin touch y celulares iPhone 14. */

export async function openTv(
  browser: Browser,
  baseURL: string,
  { tier }: { tier?: "lite" | "balanced" | "high" | "ultra" } = {},
): Promise<{ tv: Page; code: string }> {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 1920, height: 1080 },
    hasTouch: false,
  });
  const tv = await context.newPage();
  // Un tier forzado (`?tier=`) desactiva el regulador de cuadros: en CI la TV headless puede
  // ir lenta y bajar a lite, donde no hay celebración.
  await tv.goto(`/games/aura-flow/board${tier ? `?tier=${tier}` : ""}`);
  const codeLabel = tv.getByLabel(/^Código de sala:/);
  await expect(codeLabel).toBeVisible();
  const code = (await codeLabel.getAttribute("aria-label"))!.replace(/[^A-Z]/g, "").slice(-4);
  return { tv, code };
}

export async function openPhone(browser: Browser, baseURL: string, code: string): Promise<Page> {
  const context = await browser.newContext({ ...devices["iPhone 14"], baseURL });
  const phone = await context.newPage();
  await phone.goto(`/j/${code.toLowerCase()}`);
  return phone;
}

export async function join(phone: Page, name: string, color: string): Promise<void> {
  await phone.getByLabel("Tu nombre").fill(name);
  await phone.getByText(color, { exact: true }).click();
  await phone.getByRole("button", { name: "Entrar a la sala" }).click();
  await expect(phone.getByRole("heading", { name: `¡Hola, ${name}!` })).toBeVisible();
}

/** Traza un recorrido (coordenadas 0…1) sobre el lienzo con el mouse. */
export async function drawStroke(
  page: Page,
  pad: Locator,
  path: [number, number][],
): Promise<void> {
  const box = (await pad.boundingBox())!;
  const at = ([x, y]: [number, number]) => [box.x + x * box.width, box.y + y * box.height] as const;
  const [first, ...rest] = path;
  await page.mouse.move(...at(first!));
  await page.mouse.down();
  for (const point of rest) await page.mouse.move(...at(point), { steps: 12 });
  await page.mouse.up();
}

/** Auditoría axe (WCAG 2.1 A y AA): falla con la lista de violaciones. */
export async function audit(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html.slice(0, 120)).join(" | ")}`,
  );
  expect(summary, `${label}: violaciones de accesibilidad`).toEqual([]);
}
