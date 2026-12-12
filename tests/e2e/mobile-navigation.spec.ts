import { expect, test } from "@playwright/test";

test("la tab bar inferior navega entre secciones y marca la activa", async ({ page }) => {
  await page.goto("/home");
  await expect(page.locator("html")).toHaveAttribute("data-device", "mobile");
  const tabs = page.getByRole("navigation", { name: "Principal" });
  await expect(tabs.getByRole("link")).toHaveText([
    "Inicio",
    "En vivo",
    "Buscar",
    "Aura",
    "Mi Lista",
  ]);
  await expect(tabs.getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");

  const box = await tabs.boundingBox();
  const viewport = page.viewportSize()!;
  // Es un dock flotante: queda pegado abajo, con un margen chico.
  expect(box!.y + box!.height).toBeGreaterThanOrEqual(viewport.height - 24);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);

  await tabs.getByRole("link", { name: "Mi Lista" }).click();
  await expect(page).toHaveURL(/\/my-list$/);
  await expect(tabs.getByRole("link", { name: "Mi Lista" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

test("tocar un póster abre la ficha del título", async ({ page }) => {
  await page.goto("/home");
  const poster = page.locator('section[aria-labelledby="rail-top10-title"] a').first();
  const href = await poster.getAttribute("href");
  await poster.click();
  await expect(page).toHaveURL(href!);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

test("mantener apretado un póster abre la preview en una hoja inferior", async ({ page }) => {
  await page.goto("/home");
  const card = page
    .locator('section[aria-labelledby="rail-for-you-title"] li[data-rail-item] a')
    .first();
  await card.scrollIntoViewIfNeeded();
  const box = (await card.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await card.dispatchEvent("pointerdown", {
    pointerType: "touch",
    isPrimary: true,
    clientX: x,
    clientY: y,
  });
  await page.waitForTimeout(700);
  await card.dispatchEvent("pointerup", {
    pointerType: "touch",
    isPrimary: true,
    clientX: x,
    clientY: y,
  });
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("link", { name: "Ver ficha" })).toBeVisible();
  await expect(page).toHaveURL(/\/home$/);
});
