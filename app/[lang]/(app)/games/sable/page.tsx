import { SableScreen } from "@/components/games/sable/sable-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Sable",
    description: "Cortá en el aire las auras que saltan moviendo la mano frente a la cámara.",
  },
  en: {
    title: "Saber",
    description: "Slash the leaping auras mid-air by swiping your hand in front of the camera.",
  },
});

/** Sable: juego con el sensor de movimiento. Todo pasa en el navegador. */
export default function SablePage() {
  return <SableScreen />;
}
