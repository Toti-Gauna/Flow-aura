import { expect as baseExpect, test } from "@playwright/test";

import { fakeSpeech, say } from "./voice-helpers";

/** Comandos de voz en TV (docs/VOICE.md): el botón se alcanza y se usa con el control remoto. */

const expect = baseExpect.configure({ timeout: 20_000 });
test.setTimeout(120_000);

test("el botón de voz se enfoca con las flechas y OK lo prende", async ({ page }) => {
  await fakeSpeech(page);
  await page.goto("/home");
  await expect(page.locator("html")).toHaveAttribute("data-device", "tv");
  const toggle = page.locator("[data-voice-toggle]");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");

  // Con la app lista (el foco inicial ya está en el contenido), a la derecha hasta llegar:
  // el botón está abajo a la derecha.
  await expect(page.locator("main [data-focused='true']")).toHaveCount(1);
  for (let i = 0; i < 40; i++) {
    if ((await toggle.getAttribute("data-focused")) === "true") break;
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(80);
  }
  await expect(toggle).toHaveAttribute("data-focused", "true");
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");

  await say(page, "abajo");
  await expect(page.locator("[data-voice-hud]").getByRole("status")).toContainText("↓ Mover");
  await say(page, "mi lista");
  await expect(page).toHaveURL(/\/my-list$/);
});
