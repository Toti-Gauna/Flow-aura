import { VueloGame } from "@/components/games/vuelo/vuelo-game";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Vuelo",
    description:
      "Abrí los brazos y pilotá un avión entre aros de luz, en 3D, con el sensor de movimiento.",
  },
  en: {
    title: "Flight",
    description:
      "Spread your arms and fly a plane through rings of light, in 3D, with the motion sensor.",
  },
});

/** Vuelo: juego 3D con el sensor de movimiento (la escena se baja al abrirlo). */
export default function VueloPage() {
  return <VueloGame />;
}
