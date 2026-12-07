import { expect, test } from "@playwright/test";

/**
 * Regulador de cuadros con un navegador real: si cada cuadro tarda ~30 ms (menos de 45 fps)
 * durante 2 s, los lienzos bajan un tier. La lentitud se provoca de forma determinista
 * ocupando el hilo principal en cada `requestAnimationFrame`.
 */

const ENTRY = {
  id: "ABCD-0-faro",
  word: "faro",
  category: "lugares",
  drawer: "Ana",
  savedAt: 1,
  strokes: [
    {
      strokeId: "s1",
      tool: "pen",
      color: 1,
      size: 2,
      points: [4000, 4000, 4000, 2000, 4000, 2000, 4000, 2000],
      ended: true,
    },
  ],
};

test("con menos de 45 fps sostenidos, la pantalla baja un tier", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 1920, height: 1080 } });
  await context.addInitScript((entry) => {
    localStorage.setItem("aura-flow:gallery", JSON.stringify([entry]));
    // Chromium headless renderiza por software (lite): se simula el probe de una GPU dedicada.
    localStorage.setItem(
      "flow-aura:capability-probe",
      JSON.stringify({
        ua: navigator.userAgent,
        gpu: "ANGLE (NVIDIA GeForce RTX 3060)",
        frameTimeMs: 16,
      }),
    );
  }, ENTRY);
  const page = await context.newPage();
  await page.goto("/games/aura-flow/gallery");
  const canvas = page.locator("[data-board-canvas]").first();
  await expect(canvas).toHaveAttribute("data-tier", /high|ultra|balanced/);
  const before = await canvas.getAttribute("data-tier");

  await page.evaluate(() => {
    const burn = () => {
      const until = performance.now() + 30;
      while (performance.now() < until) {
        // Cuadro lento a propósito.
      }
      requestAnimationFrame(burn);
    };
    requestAnimationFrame(burn);
  });
  await expect(canvas).not.toHaveAttribute("data-tier", before!, { timeout: 8_000 });
  await context.close();
});
