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
  expect(box!.y + box!.height).toBeGreaterThanOrEqual(viewport.height - 1);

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
