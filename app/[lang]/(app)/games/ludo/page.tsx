import { LudoLoader } from "@/components/games/ludo/ludo-loader";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Ludo",
    description:
      "El clásico de las fichas y el dado para jugar en familia: la tele es el tablero y los celulares, los controles.",
  },
  en: {
    title: "Ludo",
    description:
      "The classic race of tokens and dice for the whole family: the TV is the board and phones are the controllers.",
  },
});

export default function LudoPage() {
  return <LudoLoader />;
}
