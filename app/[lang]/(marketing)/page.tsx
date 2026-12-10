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
import { defineCopy } from "@/lib/i18n/copy";
import { getLocale } from "@/lib/i18n/server";

const ICONS: readonly LucideIcon[] = [
  PlayCircle,
  Radio,
  Palette,
  Hand,
  Gamepad2,
  MonitorSmartphone,
];

const copy = defineCopy({
  es: {
    title: "Aura · Tu streaming, con aura propia",
    heading: "Todo lo que esperás de un streaming, y un poco de magia.",
    features: [
      {
        title: "Un player a tu medida",
        text: "Subtítulos con estilo propio, calidad, velocidad y el episodio siguiente solo. Reanudás donde dejaste.",
      },
      {
        title: "TV en vivo",
        text: "Veinte canales con guía y zapping con el control: tecleás el número y listo.",
      },
      {
        title: "El color de cada historia",
        text: "La pantalla se tiñe con el aura de lo que mirás: cada título tiene su paleta.",
      },
      {
        title: "Con las manos",
        text: "Mové la mano frente a la cámara para recorrer el catálogo. Sin control, sin tocar nada.",
      },
      {
        title: "Aura Flow",
        text: "Un juego para la familia: la tele es el tablero y cada celular, un control.",
      },
      {
        title: "En todas tus pantallas",
        text: "Smart TV, compu y celular, cada uno con su diseño: del control remoto al touch.",
      },
    ],
  },
  en: {
    title: "Aura · Your streaming, with an aura of its own",
    heading: "Everything you expect from streaming, plus a little magic.",
    features: [
      {
        title: "A player made for you",
        text: "Subtitles in your own style, quality, speed and the next episode on its own. Pick up where you left off.",
      },
      {
        title: "Live TV",
        text: "Twenty channels with a guide and remote-control zapping: type the number and you're there.",
      },
      {
        title: "The color of every story",
        text: "The screen takes on the aura of what you watch: every title has its own palette.",
      },
      {
        title: "Hands-free",
        text: "Move your hand in front of the camera to browse the catalog. No remote, no touching.",
      },
      {
        title: "Aura Flow",
        text: "A family game: the TV is the board and every phone is a controller.",
      },
      {
        title: "On all your screens",
        text: "Smart TV, computer and phone, each with its own design: from the remote to touch.",
      },
    ],
  },
});

export async function generateMetadata(): Promise<Metadata> {
  return { title: { absolute: copy[await getLocale()].title } };
}

export default async function LandingPage() {
  const locale = await getLocale();
  const t = copy[locale];
  const { items } = await getContentProvider(locale).getTitles({
    sort: "popularity",
    pageSize: 42,
  });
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
          {t.heading}
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 tv:grid-cols-3 desktop:grid-cols-3">
          {t.features.map(({ title, text }, index) => {
            const Icon = ICONS[index] ?? PlayCircle;
            return (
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
            );
          })}
        </ul>
      </section>
      <LandingCta />
      <div className="pb-6 tv:px-(--safe-x)">
        <CatalogCredits />
      </div>
    </>
  );
}
