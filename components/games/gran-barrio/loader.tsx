"use client";

import dynamic from "next/dynamic";

/** Carga la pantalla del juego a pedido y solo en el navegador (necesita la sala en vivo). */
export const GranBarrioLoader = dynamic(() => import("./gran-barrio-screen"), { ssr: false });
