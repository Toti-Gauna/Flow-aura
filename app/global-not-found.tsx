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
          className="grid min-h-dvh place-items-center bg-bg aura-mesh px-6 py-16 text-center text-text-primary"
        >
          <div className="glass flex max-w-md flex-col items-center gap-6 rounded-xl p-8 sm:p-12">
            <p className="text-aura font-display text-[6rem] leading-none font-bold">404</p>
            <div className="flex flex-col gap-2">
              <h1 className="font-display text-headline font-semibold">Esta página no existe</h1>
              <p lang="en-US" className="text-body text-text-secondary">
                This page doesn&apos;t exist.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <a
                href={`${base}/home/`}
                className="inline-flex min-h-12 items-center rounded-full bg-aura px-6 font-semibold text-bg shadow-glow-sm inset-shadow-[0_1px_0_rgb(255_255_255/0.5)]"
              >
                Ir al inicio
              </a>
              <a
                href={`${base}/en/home/`}
                lang="en-US"
                className="glass-subtle inline-flex min-h-12 items-center rounded-full px-6 font-semibold"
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
