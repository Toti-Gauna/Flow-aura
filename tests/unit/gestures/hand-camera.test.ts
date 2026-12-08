import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { MEDIAPIPE_VERSION, wasmSources } from "@/components/gestures/hand-camera";

const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as {
  dependencies: Record<string, string>;
  scripts: Record<string, string>;
};

describe("runtime de MediaPipe", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("el CDN de respaldo usa la misma versión que el paquete instalado", () => {
    expect(pkg.dependencies["@mediapipe/tasks-vision"]).toBe(MEDIAPIPE_VERSION);
    expect(wasmSources()[1]).toContain(`@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`);
  });

  it("primero lo sirve el propio sitio, respetando el basePath de Pages", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/Flow-aura");
    expect(wasmSources()[0]).toBe("/Flow-aura/mediapipe/wasm");
  });

  it("se copia al instalar y antes de cada build (si no, el sitio publicado no lo tiene)", () => {
    for (const script of ["postinstall", "build", "build:pages"]) {
      expect(pkg.scripts[script]).toContain("node scripts/copy-mediapipe.mjs");
    }
  });
});
