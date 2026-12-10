import type { Pose } from "@/lib/gestures";
import { defineCopy } from "@/lib/i18n/copy";
import type { Locale } from "@/lib/i18n/locales";

import type { HandCameraStage } from "./hand-camera";

/** Textos compartidos por el panel, la bienvenida y el tutorial de gestos. */
export const gestureCopy = defineCopy({
  es: {
    /** La pose en medio de una frase ("Te veo: mano abierta"). */
    pose: {
      open: "mano abierta",
      pinch: "pinza",
      fist: "puño",
      point: "índice",
      none: "tu mano",
    } satisfies Record<Pose, string>,
    /** La pose sola, como etiqueta del panel. */
    poseTitle: {
      open: "Mano abierta",
      pinch: "Pinza",
      fist: "Puño",
      point: "Índice",
      none: "Mano",
    } satisfies Record<Pose, string>,
    showHand: "Mostrá una mano a la cámara",
    seeTwo: "Te veo: dos manos",
    see: (pose: string): string => `Te veo: ${pose}`,
    camera: "Pidiendo la cámara…",
    model: "Bajando el modelo de manos…",
    starting: "Preparando el reconocimiento…",
  },
  en: {
    pose: {
      open: "open hand",
      pinch: "pinch",
      fist: "fist",
      point: "index finger",
      none: "your hand",
    },
    poseTitle: { open: "Open hand", pinch: "Pinch", fist: "Fist", point: "Index", none: "Hand" },
    showHand: "Show a hand to the camera",
    seeTwo: "I see two hands",
    see: (pose) => `I see: ${pose}`,
    camera: "Asking for the camera…",
    model: "Downloading the hand model…",
    starting: "Getting recognition ready…",
  },
});

/** Qué se ve mientras carga. */
export function stageLabel(stage: HandCameraStage, locale: Locale): string {
  const t = gestureCopy[locale];
  switch (stage.stage) {
    case "camera":
      return t.camera;
    case "model":
      return stage.progress === null ? t.model : `${t.model} ${Math.round(stage.progress * 100)} %`;
    case "starting":
      return t.starting;
  }
}
