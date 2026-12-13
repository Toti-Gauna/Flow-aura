"use client";

import dynamic from "next/dynamic";

/** El juego se carga aparte y solo en el navegador (canvas, audio, cámara). */
const ArqueroGame = dynamic(() => import("./arquero-game"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-[120] bg-[#05060a]" />,
});

export function ArqueroScreen() {
  return <ArqueroGame />;
}
