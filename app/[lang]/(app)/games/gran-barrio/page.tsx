import { GranBarrioLoader } from "@/components/games/gran-barrio/loader";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Gran Barrio",
    description:
      "Comprá locales, cobrá alquileres y armá la mejor cuadra: la tele es el tablero y los celulares, los controles.",
  },
  en: {
    title: "Gran Barrio",
    description:
      "Buy shops, collect rent and build the best block: the TV is the board and phones are the controllers.",
  },
});

export default function GranBarrioPage() {
  return <GranBarrioLoader />;
}
