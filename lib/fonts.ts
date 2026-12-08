import { Inter, Outfit } from "next/font/google";

/** Texto: Inter variable. Expone la variable CSS `--font-inter` (usada por `--font-sans`). */
export const fontSans = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

/**
 * Display: Outfit variable (geométrica y redondeada, de la familia del wordmark de Flow).
 * Expone `--font-display-loaded`, que usa `--font-display` (ver app/globals.css).
 */
export const fontDisplay = Outfit({
  subsets: ["latin"],
  variable: "--font-display-loaded",
  display: "swap",
});
