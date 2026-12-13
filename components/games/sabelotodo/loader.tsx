"use client";

import dynamic from "next/dynamic";

/** Carga la pantalla del quiz a pedido y solo en el navegador (necesita la sala en vivo). */
export const SabelotodoLoader = dynamic(() => import("./sabelotodo-screen"), { ssr: false });
