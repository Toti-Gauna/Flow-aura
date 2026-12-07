import { describe, expect, it } from "vitest";

import { detectPlatform, rateCapability } from "@/lib/device";

const UA = {
  tizen:
    "Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) 94.0.4606.31/7.0 TV Safari/537.36",
  webos:
    "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/94.0.4606.128 Safari/537.36 WebAppManager",
  androidTv:
    "Mozilla/5.0 (Linux; Android 12; SHIELD Android TV Build/SR1A.211012.001) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  fireTv:
    "Mozilla/5.0 (Linux; Android 9; AFTMM Build/PS7633.3445N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36",
  chromecast:
    "Mozilla/5.0 (Linux; Android 12.0; Build/STTL.240206.002) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 CrKey/1.56.500000 DeviceType/AndroidTV",
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  pixel:
    "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
  windows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

describe("detectPlatform", () => {
  it.each([
    ["Samsung Tizen", UA.tizen],
    ["LG webOS", UA.webos],
    ["Android TV", UA.androidTv],
    ["Fire TV (aunque diga Mobile)", UA.fireTv],
    ["Chromecast con Google TV", UA.chromecast],
  ])("%s es TV", (_, userAgent) => {
    expect(detectPlatform({ userAgent })).toBe("tv");
  });

  it("teléfonos son mobile", () => {
    expect(detectPlatform({ userAgent: UA.iphone })).toBe("mobile");
    expect(detectPlatform({ userAgent: UA.pixel })).toBe("mobile");
  });

  it("iPadOS (UA de Mac con multitouch) es mobile; una Mac, desktop", () => {
    expect(detectPlatform({ userAgent: UA.mac, maxTouchPoints: 5 })).toBe("mobile");
    expect(detectPlatform({ userAgent: UA.mac, maxTouchPoints: 0 })).toBe("desktop");
  });

  it("un puntero táctil sin hover es mobile aunque el UA no lo diga", () => {
    expect(detectPlatform({ userAgent: UA.windows, coarsePointer: true, canHover: false })).toBe(
      "mobile",
    );
    expect(detectPlatform({ userAgent: UA.windows, coarsePointer: true, canHover: true })).toBe(
      "desktop",
    );
  });
});

describe("rateCapability", () => {
  it("sin datos confía en la plataforma", () => {
    expect(rateCapability({ platform: "desktop" })).toBe("ultra");
    expect(rateCapability({ platform: "mobile" })).toBe("high");
    expect(rateCapability({ platform: "tv" })).toBe("balanced");
    expect(rateCapability({ platform: "tv", cores: 8, memoryGb: 4 })).toBe("high");
  });

  it("núcleos y memoria ponen techos", () => {
    expect(rateCapability({ platform: "desktop", cores: 2 })).toBe("lite");
    expect(rateCapability({ platform: "desktop", cores: 4 })).toBe("balanced");
    expect(rateCapability({ platform: "desktop", cores: 6 })).toBe("high");
    expect(rateCapability({ platform: "desktop", cores: 12, memoryGb: 8 })).toBe("ultra");
    expect(rateCapability({ platform: "desktop", cores: 12, memoryGb: 1 })).toBe("lite");
    expect(rateCapability({ platform: "tv", cores: 4, memoryGb: 1.5 })).toBe("balanced");
  });

  it("ahorro de datos y movimiento reducido", () => {
    expect(rateCapability({ platform: "desktop", saveData: true })).toBe("balanced");
    expect(rateCapability({ platform: "desktop", reducedMotion: true })).toBe("high");
  });

  it("GPU: sin WebGL o por software es lite; GPUs viejas, balanced", () => {
    expect(rateCapability({ platform: "desktop", gpu: null })).toBe("lite");
    expect(
      rateCapability({ platform: "desktop", gpu: "ANGLE (Google, Vulkan 1.3.0 (SwiftShader))" }),
    ).toBe("lite");
    expect(rateCapability({ platform: "tv", gpu: "Mali-T860" })).toBe("balanced");
    expect(rateCapability({ platform: "mobile", gpu: "Adreno (TM) 306" })).toBe("balanced");
    expect(rateCapability({ platform: "mobile", gpu: "Adreno (TM) 740" })).toBe("high");
    expect(rateCapability({ platform: "desktop", gpu: "Apple M3" })).toBe("ultra");
  });

  it("el tiempo de cuadro manda sobre todo lo demás", () => {
    expect(rateCapability({ platform: "desktop", frameTimeMs: 16.7 })).toBe("ultra");
    expect(rateCapability({ platform: "desktop", frameTimeMs: 25 })).toBe("balanced");
    expect(rateCapability({ platform: "desktop", frameTimeMs: 50 })).toBe("lite");
  });
});
