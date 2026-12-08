/**
 * Copia el runtime WASM de MediaPipe (Hand Landmarker) a public/mediapipe/wasm: el control
 * por gestos lo sirve desde el propio sitio, sin depender de un CDN. Corre en postinstall;
 * la carpeta no se versiona (ver .gitignore).
 */
import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
// El paquete no exporta package.json: se parte del bundle, que está en la raíz del paquete.
const source = join(dirname(require.resolve("@mediapipe/tasks-vision")), "wasm");
const target = join(process.cwd(), "public", "mediapipe", "wasm");
const FILES = ["vision_wasm_internal.js", "vision_wasm_internal.wasm"];

await mkdir(target, { recursive: true });
await Promise.all(FILES.map((file) => copyFile(join(source, file), join(target, file))));
console.log(`MediaPipe: ${FILES.length} archivos en public/mediapipe/wasm`);
