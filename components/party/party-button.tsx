"use client";

import { Popcorn } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import type { TitleSummary } from "@/lib/content/types";
import { defineCopy } from "@/lib/i18n/copy";
import type { ContinueWatching } from "@/lib/library/types";
import { withParty } from "@/lib/party/links";
import { newPartyCode } from "@/lib/party/protocol";
import { playTarget, useProgress } from "@/lib/player/progress";
import { cn } from "@/lib/utils/cn";

const copy = defineCopy({
  es: { label: (name: string) => `Ver juntos: Watch Party de ${name}`, button: "Ver juntos" },
  en: {
    label: (name: string) => `Watch together: ${name} Watch Party`,
    button: "Watch together",
  },
});

export interface PartyButtonProps {
  title: Pick<TitleSummary, "slug" | "name">;
  demo?: Pick<ContinueWatching, "episode" | "durationMinutes" | "positionMinutes"> | null;
  focusKey: string;
  className?: string;
}

/**
 * "Ver juntos": abre el player como anfitrión de una Watch Party nueva, en el mismo punto
 * que "Reproducir". Desde ahí se invita con el código o el QR.
 */
export function PartyButton({ title, demo = null, focusKey, className }: PartyButtonProps) {
  const router = useRouter();
  const local = useProgress(title.slug);
  const t = copy[useLocale()];
  return (
    <FocusableButton
      focusKey={focusKey}
      aria-label={t.label(title.name)}
      title={t.button}
      className={cn(buttonVariants({ variant: "secondary" }), className)}
      onClick={() => {
        const target = playTarget(title.slug, local, demo);
        router.push(withParty(target.href, newPartyCode(), true));
      }}
    >
      <Popcorn aria-hidden />
      <span>{t.button}</span>
    </FocusableButton>
  );
}
