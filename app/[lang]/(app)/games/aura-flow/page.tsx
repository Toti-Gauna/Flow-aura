import { AuraBackdrop } from "@/components/games/aura-flow/aura-backdrop";
import { Link } from "@/components/i18n/link";
import { buttonVariants } from "@/components/ui/button";
import { defineCopy } from "@/lib/i18n/copy";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Aura Flow",
    description:
      "Dibujo y adivinanza en equipo: la TV es la pizarra y los celulares, los controles.",
  },
  en: {
    title: "Aura Flow",
    description: "Team drawing and guessing: the TV is the board and phones are the controllers.",
  },
});

const copy = defineCopy({
  es: {
    kicker: "Juego cooperativo",
    pitch:
      "Uno dibuja con el dedo, el resto adivina en equipo. La TV es la pizarra; los celulares, los controles. De 2 a 8 jugadores, sin cuentas.",
    how: "Cómo jugar",
    host: "Usar esta pantalla",
    hostText: "Abrí la pizarra en la TV o la compu: muestra el código y el QR para entrar.",
    join: "Unirme con el celular",
    joinText: "Escribí el código de 4 letras que aparece en la pizarra.",
    gallery: "Galería de dibujos",
    back: "Volver a Aura",
  },
  en: {
    kicker: "Co-op game",
    pitch:
      "One player draws with a finger, the rest guess as a team. The TV is the board; phones are the controllers. 2 to 8 players, no accounts.",
    how: "How to play",
    host: "Use this screen",
    hostText: "Open the board on the TV or computer: it shows the code and QR to join.",
    join: "Join from my phone",
    joinText: "Type the 4-letter code shown on the board.",
    gallery: "Drawing gallery",
    back: "Back to Aura",
  },
});

export default async function AuraFlowPage() {
  const t = copy[await getLocale()];
  return (
    <div className="relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-6 py-16">
      <AuraBackdrop />
      <main id="main" className="flex max-w-2xl flex-col items-center gap-10 text-center">
        <header className="flex flex-col items-center gap-4">
          <p className="text-caption tracking-[0.3em] text-text-secondary uppercase">{t.kicker}</p>
          <h1 className="text-aura font-display text-display font-semibold">Aura Flow</h1>
          <p className="text-lead text-text-secondary">{t.pitch}</p>
        </header>
        <nav aria-label={t.how} className="grid w-full gap-4 sm:grid-cols-2">
          <Link
            href="/games/aura-flow/board"
            className="flex flex-col gap-2 rounded-xl border border-white/8 bg-surface-1/80 p-6 text-left backdrop-blur transition-[border-color,transform] duration-(--duration-fast) hover:border-white/20 focus-visible:scale-[1.02]"
          >
            <span className="font-display text-title font-semibold">{t.host}</span>
            <span className="text-body text-text-secondary">{t.hostText}</span>
          </Link>
          <Link
            href="/j"
            className="flex flex-col gap-2 rounded-xl border border-white/8 bg-surface-1/80 p-6 text-left backdrop-blur transition-[border-color,transform] duration-(--duration-fast) hover:border-white/20 focus-visible:scale-[1.02]"
          >
            <span className="font-display text-title font-semibold">{t.join}</span>
            <span className="text-body text-text-secondary">{t.joinText}</span>
          </Link>
        </nav>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/games/aura-flow/gallery"
            className={buttonVariants({ variant: "secondary" })}
          >
            {t.gallery}
          </Link>
          <Link href="/home" className={buttonVariants({ variant: "ghost" })}>
            {t.back}
          </Link>
        </div>
      </main>
    </div>
  );
}
