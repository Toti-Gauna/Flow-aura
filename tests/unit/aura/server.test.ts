// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

import { hexToOklch } from "@/lib/aura/color";
import { DEFAULT_AURA } from "@/lib/aura/extract";
import { auraFromImage, auraFromUrl } from "@/lib/aura/server";

function png(color: { r: number; g: number; b: number }) {
  return sharp({ create: { width: 32, height: 48, channels: 3, background: color } })
    .png()
    .toBuffer();
}

describe("aura en servidor (sharp)", () => {
  it("extrae el aura de un PNG", async () => {
    const [primary] = await auraFromImage(await png({ r: 20, g: 160, b: 90 }));
    expect(Math.abs(hexToOklch(primary).h - hexToOklch("#14a05a").h)).toBeLessThan(15);
  });

  it("decodifica SVG, el formato del arte del catálogo", async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="60"><rect width="40" height="60" fill="#d03070"/></svg>`;
    const [primary] = await auraFromImage(Buffer.from(svg));
    expect(Math.abs(hexToOklch(primary).h - hexToOklch("#d03070").h)).toBeLessThan(15);
  });

  it("cachea por URL y cae al aura de marca si la descarga falla", async () => {
    const body = await png({ r: 200, g: 120, b: 20 });
    const fetcher = vi.fn<typeof fetch>(async () => new Response(new Uint8Array(body)));
    const first = await auraFromUrl("https://img.test/a.png", fetcher);
    const second = await auraFromUrl("https://img.test/a.png", fetcher);
    expect(second).toEqual(first);
    expect(fetcher).toHaveBeenCalledTimes(1);

    const missing = vi.fn<typeof fetch>(async () => new Response(null, { status: 404 }));
    expect(await auraFromUrl("https://img.test/404.png", missing)).toEqual(DEFAULT_AURA);
    const broken = vi.fn<typeof fetch>(async () => {
      throw new Error("sin red");
    });
    expect(await auraFromUrl("https://img.test/caido.png", broken)).toEqual(DEFAULT_AURA);
    const garbage = vi.fn<typeof fetch>(async () => new Response("no es una imagen"));
    expect(await auraFromUrl("https://img.test/roto.png", garbage)).toEqual(DEFAULT_AURA);
  });
});
