import "./globals.css";

import type { Metadata } from "next";

import { fontDisplay, fontSans } from "@/lib/fonts";

export const metadata: Metadata = {
  title: "404 · Aura",
  description: "Esta página no existe. · This page doesn't exist.",
};

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Direcciones que no son de ninguna ruta (no sabemos el idioma): el mensaje va en los dos y
 * cada link lleva al inicio de su idioma.
 */
export default function GlobalNotFound() {
  return (
    <html lang="es-AR" className={`${fontSans.variable} ${fontDisplay.variable}`}>
      <body>
        <main
          id="main"
          className="grid min-h-dvh place-items-center bg-bg px-6 text-center text-text-primary"
        >
          <div className="flex max-w-md flex-col items-center gap-6">
            <p className="font-display text-[5rem] leading-none font-bold text-aura-1">404</p>
            <div className="flex flex-col gap-2">
              <h1 className="font-display text-headline font-semibold">Esta página no existe</h1>
              <p lang="en-US" className="text-body text-text-secondary">
                This page doesn&apos;t exist.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <a
                href={`${base}/home/`}
                className="rounded-full bg-aura px-6 py-3 font-semibold text-bg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-aura-1"
              >
                Ir al inicio
              </a>
              <a
                href={`${base}/en/home/`}
                lang="en-US"
                className="rounded-full bg-white/10 px-6 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-aura-1"
              >
                Go home
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
