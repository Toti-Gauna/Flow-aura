import { ArqueroScreen } from "@/components/games/arquero/arquero-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Arquero",
    description: "Atajá los pelotazos moviendo las manos frente a la cámara.",
  },
  en: {
    title: "Goalkeeper",
    description: "Block the shots by moving your hands in front of the camera.",
  },
});

/** Arquero: juego con el sensor de movimiento. Todo pasa en el navegador. */
export default function ArqueroPage() {
  return <ArqueroScreen />;
}
