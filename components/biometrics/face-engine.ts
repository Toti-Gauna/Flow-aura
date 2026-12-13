import type * as FaceApi from "@vladmandic/face-api";

import type { FaceBox, Point } from "@/lib/biometrics";

/**
 * Motor de reconocimiento facial: face-api (TensorFlow.js) con tres modelos servidos por el
 * propio sitio (`public/face-models`, los copia scripts/copy-face-models.mjs): detector
 * chico, 68 puntos (versión chica) y la red de reconocimiento, que da el descriptor de 128
 * números. Todo corre en el navegador: ni la imagen ni el descriptor salen del dispositivo.
 *
 * La librería (~1,3 MB) y los modelos (~6,7 MB) se cargan recién acá, con un import dinámico,
 * cuando alguien abre el desbloqueo o el registro: no pesan en el resto de la app.
 */

/** De dónde salen los modelos (respeta el basePath del sitio estático). */
export function faceModelsUrl(): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/face-models`;
}

/** Etapas de la carga, para mostrar el avance. `progress` va de 0 a 1. */
export type FaceEngineStage =
  { stage: "library" } | { stage: "models"; progress: number } | { stage: "starting" };

export interface FaceDetection {
  /** Rectángulo de la cara, de 0 a 1 sobre la imagen (sin espejar). */
  box: FaceBox;
  /** Los 68 puntos de la cara, de 0 a 1 sobre la imagen (sin espejar). */
  landmarks: Point[];
  /** Descriptor de 128 números. No se registra ni se envía: solo se compara. */
  descriptor: Float32Array;
  /** Confianza del detector (0–1). */
  score: number;
  /** Otras caras en la imagen (se devuelve la más grande). */
  others: number;
}

export type FaceInput = HTMLVideoElement | HTMLCanvasElement | HTMLImageElement;

export interface FaceEngine {
  /** La cara más grande de la imagen, o `null` si no hay ninguna. */
  detect(input: FaceInput): Promise<FaceDetection | null>;
  /** Backend de TensorFlow.js en uso (`webgl`, `wasm`, `cpu`). */
  backend: string;
}

/** Lado de la imagen que mira el detector: 320 alcanza para una cara frente a la cámara. */
const INPUT_SIZE = 320;
const SCORE_THRESHOLD = 0.5;

let loading: Promise<FaceEngine> | null = null;

async function load(onStage: (stage: FaceEngineStage) => void): Promise<FaceEngine> {
  onStage({ stage: "library" });
  // El bundle ESM para navegadores: el `main` del paquete es el de Node (tfjs-node).
  const faceapi: typeof FaceApi = await import("@vladmandic/face-api/dist/face-api.esm.js");

  const base = faceModelsUrl();
  const nets = [
    faceapi.nets.tinyFaceDetector,
    faceapi.nets.faceLandmark68TinyNet,
    faceapi.nets.faceRecognitionNet,
  ];
  let done = 0;
  onStage({ stage: "models", progress: 0 });
  await Promise.all(
    nets.map(async (net) => {
      if (!net.isLoaded) await net.loadFromUri(base);
      done += 1;
      onStage({ stage: "models", progress: done / nets.length });
    }),
  );

  onStage({ stage: "starting" });
  // `tf` viene dentro del bundle; sus tipos no están en el paquete.
  const tf = faceapi.tf as unknown as { ready(): Promise<void>; getBackend(): string };
  await tf.ready();
  const options = new faceapi.TinyFaceDetectorOptions({
    inputSize: INPUT_SIZE,
    scoreThreshold: SCORE_THRESHOLD,
  });

  const detect = async (input: FaceInput): Promise<FaceDetection | null> => {
    const results = await faceapi
      .detectAllFaces(input, options)
      .withFaceLandmarks(true)
      .withFaceDescriptors();
    let best: (typeof results)[number] | null = null;
    for (const result of results) {
      if (!best || result.detection.box.area > best.detection.box.area) best = result;
    }
    if (!best) return null;
    const { imageWidth: width, imageHeight: height, box, score } = best.detection;
    if (!(width > 0) || !(height > 0)) return null;
    return {
      box: {
        x: box.x / width,
        y: box.y / height,
        width: box.width / width,
        height: box.height / height,
      },
      landmarks: best.landmarks.positions.map((point) => ({
        x: point.x / width,
        y: point.y / height,
      })),
      descriptor: best.descriptor,
      score,
      others: results.length - 1,
    };
  };

  // Primera pasada en vacío por las tres redes: compila los shaders ahora y no con la
  // persona esperando frente a la cámara (el detector solo no alcanza: sin cara, las otras
  // dos no corren).
  const blank = document.createElement("canvas");
  blank.width = INPUT_SIZE;
  blank.height = INPUT_SIZE;
  blank.getContext("2d")?.fillRect(0, 0, INPUT_SIZE, INPUT_SIZE);
  await Promise.all([
    detect(blank),
    faceapi.nets.faceLandmark68TinyNet.detectLandmarks(blank),
    faceapi.nets.faceRecognitionNet.computeFaceDescriptor(blank),
  ]).catch(() => null);

  return { detect, backend: tf.getBackend() };
}

/**
 * Carga la librería y los modelos (una sola vez por página; las vistas siguientes reusan el
 * motor ya cargado). Si falla, la próxima llamada vuelve a intentar.
 */
export function loadFaceEngine(
  onStage: (stage: FaceEngineStage) => void = () => {},
): Promise<FaceEngine> {
  loading ??= load(onStage).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** Brillo medio (0–255) de lo que ve la cámara, en una miniatura. `null` si no se puede medir. */
export function measureBrightness(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): number | null {
  const WIDTH = 32;
  const HEIGHT = 24;
  if (video.videoWidth === 0) return null;
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.drawImage(video, 0, 0, WIDTH, HEIGHT);
    const { data } = ctx.getImageData(0, 0, WIDTH, HEIGHT);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum +=
        0.299 * (data[i] as number) +
        0.587 * (data[i + 1] as number) +
        0.114 * (data[i + 2] as number);
    }
    return sum / (WIDTH * HEIGHT);
  } catch {
    return null;
  }
}
