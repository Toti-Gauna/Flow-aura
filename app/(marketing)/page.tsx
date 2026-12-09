import {
  Gamepad2,
  Hand,
  MonitorSmartphone,
  Palette,
  PlayCircle,
  Radio,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";

import { LandingCta } from "@/components/landing/landing-cta";
import { LandingHero } from "@/components/landing/landing-hero";
import { CatalogCredits } from "@/components/navigation/catalog-credits";
import { getContentProvider } from "@/lib/content";

export const metadata: Metadata = {
  title: { absolute: "Flow Aura · Tu streaming, con aura propia" },
};

const FEATURES: readonly { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: PlayCircle,
    title: "Un player a tu medida",
    text: "Subtítulos con estilo propio, calidad, velocidad y el episodio siguiente solo. Reanudás donde dejaste.",
  },
  {
    icon: Radio,
    title: "TV en vivo",
    text: "Veinte canales con guía y zapping con el control: tecleás el número y listo.",
  },
  {
    icon: Palette,
    title: "El color de cada historia",
    text: "La pantalla se tiñe con el aura de lo que mirás: cada título tiene su paleta.",
  },
  {
    icon: Hand,
    title: "Con las manos",
    text: "Mové la mano frente a la cámara para recorrer el catálogo. Sin control, sin tocar nada.",
  },
  {
    icon: Gamepad2,
    title: "Aura Flow",
    text: "Un juego para la familia: la tele es el tablero y cada celular, un control.",
  },
  {
    icon: MonitorSmartphone,
    title: "En todas tus pantallas",
    text: "Smart TV, compu y celular, cada uno con su diseño: del control remoto al touch.",
  },
];

export default async function LandingPage() {
  const { items } = await getContentProvider().getTitles({ sort: "popularity", pageSize: 42 });
  const posters = items.map((title) => title.images.poster);
  const tints = items.map((title) => title.palette[0]);

  return (
    <>
      <LandingHero posters={posters} tints={tints} />
      <section
        aria-labelledby="features"
        className="flex flex-col gap-10 px-(--page-inset) py-20 tv:px-(--safe-x)"
      >
        <h2
          id="features"
          className="max-w-2xl font-display text-headline font-semibold text-balance"
        >
          Todo lo que esperás de un streaming, y un poco de magia.
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 tv:grid-cols-3 desktop:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li
              key={title}
              className="glass flex flex-col gap-3 rounded-2xl p-6 ring-1 ring-white/8 tv:p-8"
            >
              <span className="grid size-12 place-items-center rounded-xl bg-aura text-bg shadow-glow-sm">
                <Icon aria-hidden className="size-6" />
              </span>
              <h3 className="font-display text-title font-semibold">{title}</h3>
              <p className="text-body text-text-secondary">{text}</p>
            </li>
          ))}
        </ul>
      </section>
      <LandingCta />
      <div className="pb-6 tv:px-(--safe-x)">
        <CatalogCredits />
      </div>
    </>
  );
}
