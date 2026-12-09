"use client";

import { Popcorn } from "lucide-react";
import { useRouter } from "next/navigation";

import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import type { TitleSummary } from "@/lib/content/types";
import type { ContinueWatching } from "@/lib/library/types";
import { withParty } from "@/lib/party/links";
import { newPartyCode } from "@/lib/party/protocol";
import { playTarget, useProgress } from "@/lib/player/progress";

export interface PartyButtonProps {
  title: Pick<TitleSummary, "slug" | "name">;
  demo?: Pick<ContinueWatching, "episode" | "durationMinutes" | "positionMinutes"> | null;
  focusKey: string;
}

/**
 * "Ver juntos": abre el player como anfitrión de una Watch Party nueva, en el mismo punto
 * que "Reproducir". Desde ahí se invita con el código o el QR.
 */
export function PartyButton({ title, demo = null, focusKey }: PartyButtonProps) {
  const router = useRouter();
  const local = useProgress(title.slug);
  return (
    <FocusableButton
      focusKey={focusKey}
      aria-label={`Ver ${title.name} juntos en una Watch Party`}
      className={buttonVariants({ variant: "secondary" })}
      onClick={() => {
        const target = playTarget(title.slug, local, demo);
        router.push(withParty(target.href, newPartyCode(), true));
      }}
    >
      <Popcorn aria-hidden />
      Ver juntos
    </FocusableButton>
  );
}
