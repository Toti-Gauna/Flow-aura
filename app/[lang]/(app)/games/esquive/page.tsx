import { EsquiveScreen } from "@/components/games/esquive/esquive-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Esquive",
    description: "Mové el cuerpo para pasar por los huecos de las paredes de luz.",
  },
  en: {
    title: "Dodge",
    description: "Move your body to slip through the gaps in the walls of light.",
  },
});

/** Esquive: juego con el sensor de movimiento. Todo pasa en el navegador. */
export default function EsquivePage() {
  return <EsquiveScreen />;
}
