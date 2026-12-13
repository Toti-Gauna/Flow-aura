"use client";

import dynamic from "next/dynamic";

/**
 * Carga a pedido de la pantalla de la Generala: es toda del navegador (sala, sonido, dados),
 * así que no se renderiza en el servidor y su código viaja aparte del de la página.
 */
const Screen = dynamic(() => import("./generala-screen").then((module) => module.GeneralaScreen), {
  ssr: false,
  loading: () => <div className="min-h-dvh" aria-busy="true" />,
});

export function GeneralaLoader() {
  return <Screen />;
}
