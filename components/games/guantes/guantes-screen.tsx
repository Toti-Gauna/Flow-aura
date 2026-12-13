"use client";

import dynamic from "next/dynamic";

/** El juego se carga aparte y solo en el navegador (canvas, audio, cámara). */
const GuantesGame = dynamic(() => import("./guantes-game"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-[120] bg-[#05060a]" />,
});

export function GuantesScreen() {
  return <GuantesGame />;
}
