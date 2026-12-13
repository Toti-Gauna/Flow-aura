import { GuantesScreen } from "@/components/games/guantes/guantes-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Guantes",
    description: "Pegale a los blancos con los puños y esquivá los golpes que vienen.",
  },
  en: {
    title: "Gloves",
    description: "Punch the targets with your fists and dodge the incoming hits.",
  },
});

/** Guantes: juego con el sensor de movimiento. Todo pasa en el navegador. */
export default function GuantesPage() {
  return <GuantesScreen />;
}
