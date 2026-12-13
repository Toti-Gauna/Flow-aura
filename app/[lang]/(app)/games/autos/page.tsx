import { AutosGame } from "@/components/games/autos/autos-game";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Autos",
    description:
      "Agarrá un volante en el aire y corré de noche por la autopista, en 3D, con el sensor de movimiento.",
  },
  en: {
    title: "Racing",
    description:
      "Grab a wheel in the air and race down the night highway, in 3D, with the motion sensor.",
  },
});

/** Autos: juego 3D con el sensor de movimiento (la escena se baja al abrirlo). */
export default function AutosPage() {
  return <AutosGame />;
}
