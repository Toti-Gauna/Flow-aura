"use client";

import { RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton, FocusableLink, setFocus } from "@/components/tv";
import { buttonVariants, Dialog, DialogContent, ProgressBar } from "@/components/ui";
import { albumProgress, RARITY, type CollectibleCard } from "@/lib/collectibles";
import { genreName } from "@/lib/content/mock/genres";
import { useDeviceTier } from "@/lib/device";
import { defineCopy } from "@/lib/i18n/copy";
import { formatList } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";

import { cardLabel, TiltCard } from "./collectible-card";

const cardKey = (card: CollectibleCard) => `album:${card.id}`;

/**
 * Álbum de temporada: grilla de cartas en 3D (se inclinan con el puntero; con el control,
 * la enfocada se balancea). Al abrir una se ve grande y se puede dar vuelta.
 */
const copy = defineCopy({
  es: {
    season: "Temporada 1 · Lo más visto",
    album: "Álbum de cartas",
    collected: "Cartas conseguidas",
    progress: (collected: number, total: number) => `${collected} de ${total}`,
    howTo: "Las cartas que faltan se ganan con misiones, logros, niveles y el pase de temporada.",
    card: (number: number) => `Carta ${number}`,
    cardOf: (number: number, total: number) => `Carta #${number} de ${total}`,
    missing: "Todavía no la tenés",
    missingHint: "Completá misiones para sumarla a tu álbum.",
    back: "Aura · Temporada 1",
    flip: "Dar vuelta",
    details: "Ver ficha",
  },
  en: {
    season: "Season 1 · Most watched",
    album: "Card album",
    collected: "Cards collected",
    progress: (collected: number, total: number) => `${collected} of ${total}`,
    howTo: "Earn the missing cards with quests, achievements, levels and the season pass.",
    card: (number: number) => `Card ${number}`,
    cardOf: (number: number, total: number) => `Card #${number} of ${total}`,
    missing: "You don't have it yet",
    missingHint: "Complete quests to add it to your album.",
    back: "Aura · Season 1",
    flip: "Flip",
    details: "View details",
  },
});

export function CardAlbum({
  cards,
  initialFocus = true,
}: {
  cards: CollectibleCard[];
  /** TV: la primera carta recibe el foco al llegar (no si el álbum va más abajo). */
  initialFocus?: boolean;
}) {
  const [selected, setSelected] = useState<CollectibleCard | null>(null);
  const tv = useDeviceTier() === "tv";
  const t = useCopy(copy);
  const locale = useLocale();
  const { collected, total } = albumProgress(cards);

  const close = (open: boolean) => {
    if (open || !selected) return;
    const key = cardKey(selected);
    setSelected(null);
    if (tv) void setFocus(key);
  };

  return (
    <section aria-labelledby="album-heading" className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 desktop:flex-row desktop:items-end desktop:justify-between">
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 text-caption tracking-[0.18em] text-aura-1 uppercase">
            <Sparkles aria-hidden className="size-4" />
            {t.season}
          </p>
          <h2 id="album-heading" className="font-display text-title text-text-primary">
            {t.album}
          </h2>
        </div>
        <div className="flex w-full max-w-xs flex-col gap-2">
          <p className="text-body text-text-secondary">
            <span className="font-semibold text-text-primary tabular-nums">{collected}</span> de{" "}
            {total} cartas
          </p>
          <ProgressBar
            value={(collected / Math.max(total, 1)) * 100}
            label={t.collected}
            valueText={t.progress(collected, total)}
          />
        </div>
      </header>
      <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4 sm:gap-6 tv:grid-cols-8 tv:gap-8 desktop:grid-cols-6">
        {cards.map((card, index) => (
          <li key={card.id} data-focus-row>
            <FocusableButton
              focusKey={cardKey(card)}
              initialFocus={initialFocus && index === 0}
              aria-label={cardLabel(card, locale)}
              onClick={() => setSelected(card)}
              className="group/card block w-full rounded-lg outline-offset-4"
            >
              <TiltCard
                card={card}
                className="group-hover/card:[transform:perspective(900px)_rotateX(var(--ry,0deg))_rotateY(var(--rx,0deg))_translateY(-4px)] group-data-[focused=true]/card:animate-card-sway motion-reduce:group-data-[focused=true]/card:animate-none"
              />
            </FocusableButton>
          </li>
        ))}
      </ul>
      <p className="text-caption text-text-secondary">{t.howTo}</p>
      <Dialog open={selected !== null} onOpenChange={close}>
        {selected && <CardViewer card={selected} tv={tv} />}
      </Dialog>
    </section>
  );
}

/** Carta en grande con su dorso: rareza, número, título y un link a la ficha. */
function CardViewer({ card, tv }: { card: CollectibleCard; tv: boolean }) {
  const [flipped, setFlipped] = useState(false);
  const rarity = RARITY[card.rarity];
  const t = useCopy(copy);
  const locale = useLocale();

  useEffect(() => {
    if (tv) void setFocus("album:flip");
  }, [tv]);

  return (
    <DialogContent
      title={card.collected ? card.title.name : t.card(card.number)}
      className="items-center tv:max-w-3xl"
    >
      <div className="w-full max-w-[16rem] [perspective:1200px] sm:max-w-[18rem] tv:max-w-[22rem]">
        <div
          data-flipped={flipped}
          className="relative transition-transform duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] [transform-style:preserve-3d] data-[flipped=true]:[transform:rotateY(180deg)] motion-reduce:duration-0"
        >
          <div className="[backface-visibility:hidden]">
            <TiltCard card={card} size="lg" />
          </div>
          <div
            className="absolute inset-0 flex [transform:rotateY(180deg)] flex-col justify-between overflow-hidden rounded-[7%/5%] p-6 [backface-visibility:hidden]"
            style={{
              backgroundImage: `linear-gradient(160deg, ${rarity.frame[1]}, #0b0f14 70%)`,
            }}
          >
            <div className="flex flex-col gap-1">
              <p
                className="text-caption tracking-[0.18em] uppercase"
                style={{ color: rarity.frame[0] }}
              >
                {rarity.label[locale]}
              </p>
              <p className="font-display text-title text-text-primary">
                {t.cardOf(card.number, card.total)}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <p className="font-display text-lead text-text-primary">
                {card.collected ? card.title.name : t.missing}
              </p>
              <p className="text-body text-text-secondary">
                {card.collected
                  ? `${card.title.year} · ${formatList(
                      locale,
                      card.title.genres.slice(0, 2).map((genre) => genreName(genre, locale)),
                    )}`
                  : t.missingHint}
              </p>
            </div>
            <p className="text-caption tracking-[0.16em] whitespace-nowrap text-white/50 uppercase">
              {t.back}
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <FocusableButton
          focusKey="album:flip"
          aria-pressed={flipped}
          onClick={() => setFlipped((value) => !value)}
          className={cn(
            buttonVariants({ variant: "secondary" }),
            "data-[focused=true]:shadow-glow-md",
          )}
        >
          <RotateCcw aria-hidden />
          {t.flip}
        </FocusableButton>
        {card.collected && (
          <FocusableLink
            href={`/title/${card.title.slug}`}
            focusKey="album:detail"
            className={cn(
              buttonVariants({ variant: "primary" }),
              "data-[focused=true]:shadow-glow-md",
            )}
          >
            {t.details}
          </FocusableLink>
        )}
      </div>
    </DialogContent>
  );
}
