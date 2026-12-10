import { GestureSandbox } from "@/components/gestures/sandbox/gesture-sandbox";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Jugá con las manos" },
  en: { title: "Play with your hands" },
});

/** Sandbox de gestos: pintar en el aire, burbujas, un aura de partículas y un theremin. */
export default function GesturesSandboxPage() {
  return <GestureSandbox />;
}
