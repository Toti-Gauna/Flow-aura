"use client";

import dynamic from "next/dynamic";

/**
 * Carga a pedido de la pantalla del Ludo: es toda del navegador (sala, sonido, tablero), así
 * que no se renderiza en el servidor y su código viaja aparte del de la página.
 */
const Screen = dynamic(() => import("./ludo-screen").then((module) => module.LudoScreen), {
  ssr: false,
  loading: () => <div className="min-h-dvh" aria-busy="true" />,
});

export function LudoLoader() {
  return <Screen />;
}
