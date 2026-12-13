import { SabelotodoLoader } from "@/components/games/sabelotodo/loader";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Sabelotodo",
    description:
      "El quiz del living: la pregunta en la tele y las respuestas desde el celular. Más rápido, más puntos.",
  },
  en: {
    title: "Know-it-all",
    description:
      "The living-room quiz: the question on the TV, the answers from your phone. Faster means more points.",
  },
});

export default function SabelotodoPage() {
  return <SabelotodoLoader />;
}
