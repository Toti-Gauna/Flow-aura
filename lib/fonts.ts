import { Inter } from "next/font/google";

/** Texto: Inter variable. Expone la variable CSS `--font-inter` (usada por `--font-sans`). */
export const fontSans = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

/**
 * Display: General Sans / Clash Display (Fontshare, licencia libre) con `next/font/local`.
 * Pendiente: el archivo no pudo descargarse desde este entorno. Mientras tanto,
 * `--font-display` cae a Inter (ver app/globals.css). Pasos para activarla en docs/DESIGN_SYSTEM.md.
 */
