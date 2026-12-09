import type { Metadata } from "next";
import Link from "next/link";

import { AuraBackdrop } from "@/components/games/aura-flow/aura-backdrop";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Aura Flow",
  description: "Dibujo y adivinanza en equipo: la TV es la pizarra y los celulares, los controles.",
};

export default function AuraFlowPage() {
  return (
    <div className="relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-6 py-16">
      <AuraBackdrop />
      <main id="main" className="flex max-w-2xl flex-col items-center gap-10 text-center">
        <header className="flex flex-col items-center gap-4">
          <p className="text-caption tracking-[0.3em] text-text-secondary uppercase">
            Juego cooperativo
          </p>
          <h1 className="text-aura font-display text-display font-semibold">Aura Flow</h1>
          <p className="text-lead text-text-secondary">
            Uno dibuja con el dedo, el resto adivina en equipo. La TV es la pizarra; los celulares,
            los controles. De 2 a 8 jugadores, sin cuentas.
          </p>
        </header>
        <nav aria-label="Cómo jugar" className="grid w-full gap-4 sm:grid-cols-2">
          <Link
            href="/games/aura-flow/board"
            className="flex flex-col gap-2 rounded-xl border border-white/8 bg-surface-1/80 p-6 text-left backdrop-blur transition-[border-color,transform] duration-(--duration-fast) hover:border-white/20 focus-visible:scale-[1.02]"
          >
            <span className="font-display text-title font-semibold">Usar esta pantalla</span>
            <span className="text-body text-text-secondary">
              Abrí la pizarra en la TV o la compu: muestra el código y el QR para entrar.
            </span>
          </Link>
          <Link
            href="/j"
            className="flex flex-col gap-2 rounded-xl border border-white/8 bg-surface-1/80 p-6 text-left backdrop-blur transition-[border-color,transform] duration-(--duration-fast) hover:border-white/20 focus-visible:scale-[1.02]"
          >
            <span className="font-display text-title font-semibold">Unirme con el celular</span>
            <span className="text-body text-text-secondary">
              Escribí el código de 4 letras que aparece en la pizarra.
            </span>
          </Link>
        </nav>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/games/aura-flow/gallery"
            className={buttonVariants({ variant: "secondary" })}
          >
            Galería de dibujos
          </Link>
          <Link href="/home" className={buttonVariants({ variant: "ghost" })}>
            Volver a Flow Aura
          </Link>
        </div>
      </main>
    </div>
  );
}
