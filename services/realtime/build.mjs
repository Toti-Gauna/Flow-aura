// Empaqueta el servicio realtime en un único archivo sin dependencias externas
// (`services/realtime/dist/index.mjs`): la imagen de producción solo necesita Node.
import { build } from "esbuild";

await build({
  entryPoints: ["services/realtime/src/index.ts"],
  outfile: "services/realtime/dist/index.mjs",
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  minify: true,
  sourcemap: true,
  // `ws` es CommonJS y pide módulos de Node con require(): en ESM hace falta crearlo.
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
  // Aceleradores opcionales de `ws`: si no están, usa su implementación en JS.
  external: ["bufferutil", "utf-8-validate"],
  logLevel: "info",
});
