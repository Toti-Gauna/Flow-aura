import { RuletaLoader } from "@/components/games/ruleta/loader";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Ruleta del Saber",
    description:
      "Girá la ruleta, respondé desde el celular y juntá las seis insignias: trivia por turnos para el living.",
  },
  en: {
    title: "Wheel of Wits",
    description:
      "Spin the wheel, answer on your phone and collect all six badges: turn-based trivia for the living room.",
  },
});

export default function RuletaPage() {
  return <RuletaLoader />;
}
