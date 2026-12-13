import type { FaceIssue } from "@/lib/biometrics";
import { defineCopy } from "@/lib/i18n/copy";
import type { Locale } from "@/lib/i18n/locales";

import type { FaceEngineStage } from "./face-engine";

/** Textos compartidos por el desbloqueo y el registro de la cara. */
export const faceCopy = defineCopy({
  es: {
    sensor: "Sensor IR",
    /** Línea de estado del sensor (va en mayúsculas). */
    issue: {
      none: "Buscando rostro",
      many: "Una sola persona",
      far: "Acercate",
      close: "Alejate un poco",
      "off-centre": "Centrate en la imagen",
      dark: "Poca luz",
      moving: "Quedate quieto",
      unclear: "No te veo bien",
    } satisfies Record<FaceIssue, string>,
    /** Lo mismo, como frase para la guía. */
    issueHint: {
      none: "Poné tu cara frente a la cámara.",
      many: "Hay más de una persona en la imagen: tiene que verse una sola.",
      far: "Acercate un poco a la cámara.",
      close: "Alejate un poco de la cámara.",
      "off-centre": "Poné tu cara en el centro de la imagen.",
      dark: "Hay poca luz: buscá un lugar más iluminado.",
      moving: "Quedate quieto un momento.",
      unclear: "No te veo bien: mirá a la cámara, sin nada que te tape la cara.",
    } satisfies Record<FaceIssue, string>,
    detected: "Rostro detectado",
    askingCamera: "Pidiendo la cámara…",
    library: "Cargando el reconocimiento…",
    models: "Bajando los modelos…",
    starting: "Preparando el sensor…",
    noCamera: "Sin cámara",
    cameraDenied: "No hay permiso para usar la cámara. Podés darlo desde el navegador.",
    cameraUnavailable: "No encontré una cámara en este dispositivo.",
    engineFailed: "No se pudo cargar el reconocimiento facial.",
    retry: "Reintentar",
    privacy: "Todo pasa en este dispositivo: la imagen no se guarda ni se envía.",
  },
  en: {
    sensor: "IR sensor",
    issue: {
      none: "Looking for a face",
      many: "One person only",
      far: "Come closer",
      close: "Move back a little",
      "off-centre": "Centre yourself",
      dark: "Low light",
      moving: "Hold still",
      unclear: "Can't see you well",
    },
    issueHint: {
      none: "Put your face in front of the camera.",
      many: "There is more than one person in the picture: only one should be visible.",
      far: "Move a little closer to the camera.",
      close: "Move a little back from the camera.",
      "off-centre": "Put your face in the centre of the picture.",
      dark: "It's too dark: find a brighter spot.",
      moving: "Hold still for a moment.",
      unclear: "I can't see you well: look at the camera with nothing covering your face.",
    },
    detected: "Face detected",
    askingCamera: "Asking for the camera…",
    library: "Loading recognition…",
    models: "Downloading the models…",
    starting: "Getting the sensor ready…",
    noCamera: "No camera",
    cameraDenied: "There is no permission to use the camera. You can grant it from the browser.",
    cameraUnavailable: "I couldn't find a camera on this device.",
    engineFailed: "Face recognition couldn't be loaded.",
    retry: "Try again",
    privacy: "Everything happens on this device: the image is never stored or sent.",
  },
});

/** Qué se ve mientras carga el motor. */
export function engineStageLabel(stage: FaceEngineStage | null, locale: Locale): string {
  const t = faceCopy[locale];
  if (!stage) return t.library;
  switch (stage.stage) {
    case "library":
      return t.library;
    case "models":
      return `${t.models} ${Math.round(stage.progress * 100)} %`;
    case "starting":
      return t.starting;
  }
}
