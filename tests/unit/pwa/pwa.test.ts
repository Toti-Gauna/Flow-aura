import { describe, expect, it } from "vitest";

import { serviceWorkerUrl } from "@/components/pwa/pwa-root";
import { MANIFEST_URL, manifestResponse, pwaManifest } from "@/lib/pwa/manifest";

describe("PWA", () => {
  it("cada versión registra otra URL del worker, con el base path y la barra final", () => {
    expect(serviceWorkerUrl("/Flow-aura", "abc123", true)).toBe("/Flow-aura/sw.js?v=abc123&s=1");
    expect(serviceWorkerUrl("", "local-x y", false)).toBe("/sw.js?v=local-x%20y&s=0");
  });

  it("el manifest abre la Home en pantalla completa, con íconos para cualquier lanzador", () => {
    const manifest = pwaManifest();
    expect(manifest).toMatchObject({
      name: "Aura",
      display: "standalone",
      start_url: "/home",
      scope: "/",
      background_color: "#07070b",
    });
    const icons = manifest.icons ?? [];
    expect(icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(icons.some((icon) => icon.purpose === "maskable")).toBe(true);
    expect(manifest.shortcuts?.map((shortcut) => shortcut.url)).toContain("/live");
    expect(MANIFEST_URL).toBe("/manifest.webmanifest");
  });

  it("se sirve como manifest", async () => {
    const response = manifestResponse();
    expect(response.headers.get("content-type")).toContain("application/manifest+json");
    expect(await response.json()).toMatchObject({ short_name: "Aura" });
  });
});
