import { expect, test } from "@playwright/test";

/**
 * PWA (docs/PWA.md): el manifest y los íconos. El service worker y el modo sin conexión se
 * prueban sobre el sitio exportado (`pnpm e2e:pwa`, tests/pwa): en desarrollo no se registra.
 */

test("el manifest describe la app instalable", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);
  const manifest = (await response.json()) as {
    name: string;
    start_url: string;
    display: string;
    icons: { src: string; sizes: string; purpose?: string }[];
  };
  expect(manifest.name).toBe("Aura");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/home");
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(["192x192", "512x512", "512x512"]);
  expect(manifest.icons.some((icon) => icon.purpose === "maskable")).toBe(true);
  for (const icon of manifest.icons) {
    const file = await request.get(icon.src);
    expect(file.headers()["content-type"]).toBe("image/png");
  }
});

test("la página enlaza el manifest y el ícono de iOS", async ({ page }) => {
  await page.goto("/home");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    /manifest\.webmanifest/,
  );
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
});
