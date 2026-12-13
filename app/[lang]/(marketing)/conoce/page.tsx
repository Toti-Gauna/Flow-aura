import {
  Gamepad2,
  Hand,
  MonitorSmartphone,
  Palette,
  PlayCircle,
  Popcorn,
  Radio,
  Smile,
  Sparkles,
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

/** Íconos de "más que mirar", en el orden del copy. */
const MORE_ICONS: readonly LucideIcon[] = [Sparkles, Popcorn, Smile];

const copy = defineCopy({
  es: {
    title: "Flow Aura · Tu streaming, con aura propia",
    eyebrow: "Por qué Flow Aura",
    heading: "Todo lo que esperás de un streaming, y un poco de magia.",
    facts: [
      { value: "20", label: "canales en vivo con guía" },
      { value: "3", label: "pantallas: tele, compu y celular" },
      { value: "1", label: "aura propia por cada título" },
      { value: "0", label: "controles: también con las manos" },
    ],
    moreEyebrow: "Más que mirar",
    moreHeading: "Mirar suma, se comparte y es para todos.",
    more: [
      {
        title: "Tu Aura sube de nivel",
        text: "Mirando sumás XP, completás misiones, desbloqueás logros y coleccionás cartas de tus títulos.",
      },
      {
        title: "Watch Party",
        text: "Abrí una sala, compartí el código de seis números y miren lo mismo, al mismo tiempo, cada uno en su pantalla.",
      },
      {
        title: "Kids, con Auri",
        text: "Un espacio aparte, más grande y colorido, con salida protegida por PIN para los adultos.",
      },
    ],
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
    title: "Flow Aura · Your streaming, with an aura of its own",
    eyebrow: "Why Flow Aura",
    heading: "Everything you expect from streaming, plus a little magic.",
    facts: [
      { value: "20", label: "live channels with a guide" },
      { value: "3", label: "screens: TV, computer and phone" },
      { value: "1", label: "aura of its own for every title" },
      { value: "0", label: "remotes: your hands work too" },
    ],
    moreEyebrow: "More than watching",
    moreHeading: "Watching adds up, gets shared and is for everyone.",
    more: [
      {
        title: "Your Aura levels up",
        text: "Watching earns XP, completes quests, unlocks achievements and collects cards of your titles.",
      },
      {
        title: "Watch Party",
        text: "Open a room, share the six-digit code and watch the same thing at the same time, each on your own screen.",
      },
      {
        title: "Kids, with Auri",
        text: "A separate space, bigger and more colorful, with a PIN-protected exit for grown-ups.",
      },
    ],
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

/** `/conoce`: la presentación del producto (se llega desde la pantalla de ingreso). */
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
      {/* La promesa en cuatro datos: una sola barra de vidrio. */}
      <section
        aria-label={t.eyebrow}
        className="relative z-10 -mt-6 px-(--page-inset) tv:mt-0 tv:px-(--safe-x)"
      >
        <dl className="glass grid grid-cols-2 gap-x-6 gap-y-6 rounded-xl p-6 sm:p-8 lg:grid-cols-4">
          {t.facts.map(({ value, label }) => (
            <div key={label} className="flex flex-col-reverse gap-1">
              <dt className="text-caption text-text-secondary">{label}</dt>
              <dd className="text-aura font-display text-headline font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section
        aria-labelledby="features"
        className="flex flex-col gap-10 px-(--page-inset) py-20 tv:px-(--safe-x) tv:py-16"
      >
        <header className="flex flex-col gap-3">
          <p className="eyebrow text-aura-1">{t.eyebrow}</p>
          <h2
            id="features"
            className="max-w-2xl font-display text-headline font-semibold text-balance"
          >
            {t.heading}
          </h2>
        </header>
        <ul className="grid gap-4 sm:grid-cols-2 tv:grid-cols-3 desktop:grid-cols-3">
          {t.features.map(({ title, text }, index) => {
            const Icon = ICONS[index] ?? PlayCircle;
            return (
              <li key={title} className="glass-flat flex flex-col gap-4 rounded-xl p-6 tv:p-8">
                <span className="grid size-12 place-items-center rounded-lg bg-aura-1/14 text-aura-1 inset-ring inset-ring-aura-1/35">
                  <Icon aria-hidden className="size-6" />
                </span>
                <div className="flex flex-col gap-2">
                  <h3 className="font-display text-lead font-semibold">{title}</h3>
                  <p className="text-body text-text-secondary">{text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <section
        aria-labelledby="more"
        className="flex flex-col gap-10 px-(--page-inset) pb-20 tv:px-(--safe-x) tv:pb-16"
      >
        <header className="flex flex-col gap-3">
          <p className="eyebrow text-aura-1">{t.moreEyebrow}</p>
          <h2 id="more" className="max-w-2xl font-display text-headline font-semibold text-balance">
            {t.moreHeading}
          </h2>
        </header>
        <ul className="grid gap-4 lg:grid-cols-3">
          {t.more.map(({ title, text }, index) => {
            const Icon = MORE_ICONS[index] ?? Sparkles;
            return (
              <li
                key={title}
                className="glass relative flex min-h-56 flex-col justify-end gap-2 overflow-hidden rounded-xl p-6 sm:p-8"
              >
                <div
                  aria-hidden
                  className="absolute -top-16 -right-16 -z-10 size-56 rounded-full bg-aura opacity-25 blur-3xl lite:opacity-10 lite:blur-none"
                />
                <Icon
                  aria-hidden
                  className="absolute top-6 right-6 size-10 text-aura-1 sm:top-8 sm:right-8"
                />
                <h3 className="font-display text-title font-semibold">{title}</h3>
                <p className="max-w-md text-body text-text-secondary">{text}</p>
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
