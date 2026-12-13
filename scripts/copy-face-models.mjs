/**
 * Copia los modelos de reconocimiento facial (face-api) a public/face-models: el desbloqueo
 * con la cara los sirve desde el propio sitio, sin depender de un CDN (docs/BIOMETRICS.md).
 * Solo los tres que se usan: detector chico, 68 puntos (versión chica) y el de
 * reconocimiento (descriptor de 128 números). Corre en postinstall y antes de cada build; la
 * carpeta no se versiona (ver .gitignore).
 */
import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const source = join(dirname(require.resolve("@vladmandic/face-api/package.json")), "model");
const target = join(process.cwd(), "public", "face-models");
const MODELS = [
  "tiny_face_detector_model",
  "face_landmark_68_tiny_model",
  "face_recognition_model",
];
const FILES = MODELS.flatMap((model) => [`${model}-weights_manifest.json`, `${model}.bin`]);

await mkdir(target, { recursive: true });
await Promise.all(FILES.map((file) => copyFile(join(source, file), join(target, file))));
console.log(`Rostro: ${FILES.length} archivos en public/face-models`);
