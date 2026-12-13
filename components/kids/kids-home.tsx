"use client";

import { Hand, Lock, LogOut, Sparkles } from "lucide-react";
import Image from "next/image";
import { lazy, Suspense, useMemo, useState } from "react";

import { AuraLogo } from "@/components/brand/aura-logo";
import { useCopy } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { MyListButton } from "@/components/media/library-actions";
import { Rail } from "@/components/media/rail";
import { useRail } from "@/components/media/rail-context";
import { FocusableButton, useTvFocusable } from "@/components/tv";
import { Dialog, DialogContent } from "@/components/ui";
import { auraPlaceholder, auraStyle } from "@/lib/aura";
import type { TitleSummary } from "@/lib/content/types";
import { defineCopy } from "@/lib/i18n/copy";
import { allowedInKids, useParentalSettings } from "@/lib/kids/parental";
import { useLibraryList } from "@/lib/library/store";
import { cn } from "@/lib/utils/cn";

import { Mascot } from "./mascot";
import { ParentalGate, ParentalSettings } from "./parental-gate";
import { useKidsExit } from "./use-exit-path";

/** Un título de Kids: la tarjeta más lo que muestra su ficha. */
export interface KidsTitle extends TitleSummary {
  synopsis: string;
  runtime: string;
}

export interface KidsShelf {
  id: string;
  title: string;
  genre: string | null;
}

/** Colores de cada estante (Kids no toma el aura de cada título: es siempre colorido). */
const SHELF_COLORS = ["#ff7a59", "#4cc9f0", "#f72585", "#80ed99", "#ffd166", "#9b5de5"];

type Gate = "exit" | "settings" | null;

/** Señas se abre adentro de Kids (sin salir del modo infantil) y baja recién al abrirla. */
const SignPlayground = lazy(() =>
  import("@/components/signs/sign-playground").then((module) => ({
    default: module.SignPlayground,
  })),
);

/**
 * Kids: estantes coloridos, la mascota y tarjetas grandes que abren una ficha simple (sin
 * tráiler automático). Salir o cambiar el control parental pide el PIN o una cuenta.
 */
const copy = defineCopy({
  es: {
    myList: "Mi lista",
    signs: "Señas",
    signsText: "Escribí algo y miralo en señas",
    parents: "Padres",
    exit: "Salir",
    welcome: "Bienvenida",
    hello: "¡Hola! ¿Qué vemos?",
    stories: (count: number) => `${count} historias para descubrir`,
    exitTitle: "Salir de Kids",
    parental: "Control parental",
  },
  en: {
    myList: "My list",
    signs: "Signs",
    signsText: "Type something and watch it signed",
    parents: "Parents",
    exit: "Exit",
    welcome: "Welcome",
    hello: "Hi there! What shall we watch?",
    stories: (count: number) => `${count} stories to discover`,
    exitTitle: "Exit Kids",
    parental: "Parental controls",
  },
});

export function KidsHome({
  titles,
  shelves,
}: {
  titles: readonly KidsTitle[];
  shelves: readonly KidsShelf[];
}) {
  const { limit } = useParentalSettings();
  const myList = useLibraryList("myList");
  const router = useRouter();
  const exit = useKidsExit();
  const t = useCopy(copy);
  const [gate, setGate] = useState<Gate>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selected, setSelected] = useState<KidsTitle | null>(null);
  const [signsOpen, setSignsOpen] = useState(false);

  const allowed = useMemo(
    () => titles.filter((title) => allowedInKids(title, limit)),
    [titles, limit],
  );
  const rails = useMemo(() => {
    const saved = myList.flatMap((slug) => allowed.filter((title) => title.slug === slug));
    const list = [
      { id: "kids-my-list", title: t.myList, items: saved },
      ...shelves.map((shelf) => ({
        id: shelf.id,
        title: shelf.title,
        items: shelf.genre
          ? allowed.filter((title) => title.genres.includes(shelf.genre!))
          : [...allowed].sort((a, b) => b.score - a.score).slice(0, 16),
      })),
    ];
    // Un estante de género con uno o dos títulos se ve vacío: queda para cuando haya más.
    return list.filter((rail) => rail.items.length >= (rail.id === "kids-my-list" ? 1 : 3));
  }, [allowed, myList, shelves, t.myList]);

  return (
    <div className="flex flex-col gap-8 pb-12">
      <header
        data-focus-row
        className="flex items-center gap-3 px-(--page-inset) pt-[max(env(safe-area-inset-top),1rem)] tv:px-0 tv:pt-0"
      >
        <p className="flex items-center gap-3 font-display text-title font-bold tracking-tight">
          <AuraLogo title="Aura" className="h-8 w-auto tv:h-10" />
          <span className="rounded-full bg-[#f72585] px-3 py-0.5 text-body text-white">Kids</span>
        </p>
        <div className="ml-auto flex gap-2">
          <FocusableButton
            focusKey="kids:signs"
            onClick={() => setSignsOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#ffd166] px-5 text-body font-semibold text-[#1d1b38] inset-shadow-[0_1px_0_rgb(255_255_255/0.5)] transition-[filter] hover:brightness-110 data-[focused=true]:bg-white"
          >
            <Hand aria-hidden className="size-4" />
            {t.signs}
          </FocusableButton>
          <FocusableButton
            focusKey="kids:parents"
            onClick={() => setGate("settings")}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/14 px-5 text-body font-semibold text-white inset-shadow-[0_1px_0_rgb(255_255_255/0.25)] inset-ring inset-ring-white/25 transition-colors hover:bg-white/22 data-[focused=true]:bg-white data-[focused=true]:text-[#1d1b38]"
          >
            <Lock aria-hidden className="size-4" />
            {t.parents}
          </FocusableButton>
          <FocusableButton
            focusKey="kids:exit"
            onClick={() => setGate("exit")}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/14 px-5 text-body font-semibold text-white inset-shadow-[0_1px_0_rgb(255_255_255/0.25)] inset-ring inset-ring-white/25 transition-colors hover:bg-white/22 data-[focused=true]:bg-white data-[focused=true]:text-[#1d1b38]"
          >
            <LogOut aria-hidden className="size-4" />
            {t.exit}
          </FocusableButton>
        </div>
      </header>

      <section
        data-focus-row
        aria-label={t.welcome}
        className="flex flex-col gap-4 px-(--page-inset) tv:px-0 desktop:flex-row desktop:items-end desktop:justify-between"
      >
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-display font-bold text-balance text-white">{t.hello}</h1>
          <p className="flex items-center gap-2 text-lead text-white/80">
            <Sparkles aria-hidden className="size-5 text-[#ffd166]" />
            {t.stories(allowed.length)}
          </p>
        </div>
        <Mascot />
      </section>

      {rails.map((rail, index) => (
        <div
          key={rail.id}
          style={{ "--shelf": SHELF_COLORS[index % SHELF_COLORS.length] } as React.CSSProperties}
        >
          <Rail
            id={rail.id}
            title={rail.title}
            items={rail.items}
            getKey={(title) => title.slug}
            estimateWidth={312}
            renderItem={(title, position) => (
              <KidsCard
                title={title}
                initialFocus={index === 0 && position === 0}
                onOpen={() => setSelected(title)}
              />
            )}
          />
        </div>
      ))}

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        {selected && (
          <DialogContent
            title={selected.name}
            description={selected.runtime}
            className="max-w-xl rounded-[2rem] border-4 border-[#ffd166] bg-[#24124a]/95"
          >
            <div
              style={auraStyle(selected.palette)}
              className="relative aspect-video overflow-hidden rounded-3xl"
            >
              <Image
                src={selected.images.backdrop}
                alt=""
                fill
                sizes="(min-width: 640px) 36rem, 90vw"
                placeholder={auraPlaceholder(selected.palette)}
                className="object-cover"
              />
            </div>
            <p className="text-lead text-white/90">{selected.synopsis}</p>
            <div className="flex flex-wrap gap-3">
              <MyListButton title={selected} focusKey="kids:detail:my-list" variant="label" />
            </div>
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={signsOpen} onOpenChange={setSignsOpen}>
        {signsOpen && (
          <DialogContent
            title={t.signs}
            description={t.signsText}
            className="max-h-[88dvh] max-w-5xl overflow-y-auto"
          >
            <Suspense
              fallback={<div aria-hidden className="h-96 animate-pulse rounded-xl bg-white/5" />}
            >
              <SignPlayground embedded />
            </Suspense>
          </DialogContent>
        )}
      </Dialog>

      <ParentalGate
        open={gate !== null}
        onOpenChange={(open) => !open && setGate(null)}
        title={gate === "exit" ? t.exitTitle : t.parental}
        onPass={() => {
          const target = gate;
          setGate(null);
          if (target === "exit") router.push(exit.path);
          else setSettingsOpen(true);
        }}
      />
      <ParentalSettings open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}

function KidsCard({
  title,
  initialFocus,
  onOpen,
}: {
  title: KidsTitle;
  initialFocus: boolean;
  onOpen: () => void;
}) {
  const rail = useRail();
  const { ref } = useTvFocusable<HTMLButtonElement>({
    focusKey: rail ? `${rail.railId}:${title.slug}` : undefined,
    initialFocus,
  });
  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      aria-label={`${title.name}, ${title.runtime}`}
      className={cn(
        "group/kid relative block aspect-video w-72 overflow-hidden rounded-[1.75rem] border-4 border-(--shelf) bg-surface-2 text-left outline-none tv:w-80",
        "transition-[transform,box-shadow] duration-200 ease-out hover:scale-[1.04] hover:-rotate-1 motion-reduce:transition-none motion-reduce:hover:transform-none",
        "focus-visible:scale-[1.06] data-[focused=true]:scale-[1.08]",
      )}
    >
      <Image
        src={title.images.backdrop}
        alt=""
        fill
        sizes="20rem"
        placeholder={auraPlaceholder(title.palette)}
        className="object-cover"
      />
      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-black/80 to-transparent"
      />
      <span
        aria-hidden
        className="absolute inset-x-4 bottom-3 line-clamp-2 font-display text-lead leading-tight font-bold text-white tv:text-title"
      >
        {title.name}
      </span>
    </button>
  );
}
