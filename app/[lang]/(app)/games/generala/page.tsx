import { GeneralaLoader } from "@/components/games/generala/generala-loader";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Generala",
    description:
      "La generala de siempre para jugar en familia: los dados y la planilla en la tele, y cada celular tira, guarda y anota.",
  },
  en: {
    title: "Generala",
    description:
      "The classic five-dice game for the whole family: dice and score sheet on the TV, and each phone rolls, holds and scores.",
  },
});

export default function GeneralaPage() {
  return <GeneralaLoader />;
}
