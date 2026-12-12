import { WifiOff } from "lucide-react";

import { Link } from "@/components/i18n/link";
import { RetryButton } from "@/components/pwa/retry-button";
import { buttonVariants } from "@/components/ui/button";
import { defineCopy } from "@/lib/i18n/copy";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Sin conexión" },
  en: { title: "Offline" },
});

const copy = defineCopy({
  es: {
    title: "Sin conexión",
    text: "Esta pantalla todavía no estaba guardada en el dispositivo. Las que ya abriste se ven sin conexión; esta va a estar cuando vuelva internet.",
    home: "Ir al inicio",
  },
  en: {
    title: "You're offline",
    text: "This screen wasn't saved on this device yet. The ones you've already opened work offline; this one will be here once you're back online.",
    home: "Go home",
  },
});

/**
 * La página que muestra el service worker cuando no hay conexión y la pantalla pedida no está
 * guardada (docs/PWA.md). Se guarda al instalar el worker, en los dos idiomas.
 */
export default async function OfflinePage() {
  const t = copy[await getLocale()];
  return (
    <div className="flex min-h-dvh items-center justify-center px-(--page-inset) py-16">
      <section className="glass flex max-w-lg flex-col items-center gap-6 rounded-xl p-8 text-center sm:p-12">
        <span className="glass-subtle relative grid size-24 place-items-center rounded-full">
          <span
            aria-hidden
            className="absolute inset-1 -z-10 rounded-full bg-aura opacity-30 blur-xl lite:hidden"
          />
          <WifiOff aria-hidden className="size-9 text-aura-1" />
        </span>
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-headline font-semibold">{t.title}</h1>
          <p className="text-body text-pretty text-text-secondary">{t.text}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <RetryButton />
          <Link href="/home" className={buttonVariants({ variant: "secondary" })}>
            {t.home}
          </Link>
        </div>
      </section>
    </div>
  );
}
