import { RitmoScreen } from "@/components/games/ritmo/ritmo-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Ritmo",
    description: "Golpeá las notas en el aire al compás de una música hecha en el momento.",
  },
  en: {
    title: "Rhythm",
    description: "Hit the notes in the air in time with music made on the spot.",
  },
});

/** Ritmo: juego con el sensor de movimiento. Todo pasa en el navegador. */
export default function RitmoPage() {
  return <RitmoScreen />;
}
