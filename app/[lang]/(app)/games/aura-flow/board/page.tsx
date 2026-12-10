import { BoardScreen } from "@/components/games/aura-flow/board-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Pizarra · Aura Flow",
    description: "Pantalla anfitriona de Aura Flow: código de sala, QR y partida.",
  },
  en: {
    title: "Board · Aura Flow",
    description: "Aura Flow host screen: room code, QR and the match.",
  },
});

export default function AuraFlowBoardPage() {
  return <BoardScreen />;
}
