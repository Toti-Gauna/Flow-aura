import type { Metadata } from "next";

import { BoardScreen } from "@/components/games/aura-flow/board-screen";

export const metadata: Metadata = {
  title: "Pizarra · Aura Flow",
  description: "Pantalla anfitriona de Aura Flow: código de sala, QR y partida.",
};

export default function AuraFlowBoardPage() {
  return <BoardScreen />;
}
