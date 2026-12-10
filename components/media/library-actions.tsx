"use client";

import { Bell, BellRing, Check, Plus } from "lucide-react";
import { useMemo } from "react";

import { useCopy } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { buttonVariants, iconButtonVariants, useToast } from "@/components/ui";
import { pickSummary } from "@/lib/content/summary";
import type { TitleSummary } from "@/lib/content/types";
import { defineCopy } from "@/lib/i18n/copy";
import { useLibraryItem } from "@/lib/library/store";
import { cn } from "@/lib/utils/cn";

/** Agregar o quitar de Mi Lista, con confirmación en un toast. */
const copy = defineCopy({
  es: {
    remove: (name: string) => `Quitar ${name} de Mi Lista`,
    add: (name: string) => `Agregar ${name} a Mi Lista`,
    added: "Agregado a Mi Lista",
    removed: "Quitado de Mi Lista",
    inList: "En Mi Lista",
    myList: "Mi Lista",
    unremind: (name: string) => `Quitar recordatorio de ${name}`,
    remind: (name: string) => `Recordarme ${name}`,
    willNotify: "Te vamos a avisar",
    reminderRemoved: "Recordatorio quitado",
    reminded: "Te avisamos",
    remindMe: "Recordarme",
  },
  en: {
    remove: (name: string) => `Remove ${name} from My List`,
    add: (name: string) => `Add ${name} to My List`,
    added: "Added to My List",
    removed: "Removed from My List",
    inList: "In My List",
    myList: "My List",
    unremind: (name: string) => `Cancel reminder for ${name}`,
    remind: (name: string) => `Remind me about ${name}`,
    willNotify: "We'll let you know",
    reminderRemoved: "Reminder removed",
    reminded: "Reminder set",
    remindMe: "Remind me",
  },
});

export function MyListButton({
  title,
  focusKey,
  variant = "icon",
  className,
}: {
  title: TitleSummary;
  focusKey?: string;
  /** `label` muestra el texto junto al ícono (ficha del título). */
  variant?: "icon" | "label";
  className?: string;
}) {
  const { slug, name } = title;
  const card = useMemo(() => pickSummary(title), [title]);
  const [inList, toggle] = useLibraryItem("myList", slug, card);
  const toast = useToast();
  const t = useCopy(copy);
  return (
    <FocusableButton
      focusKey={focusKey}
      aria-label={inList ? t.remove(name) : t.add(name)}
      aria-pressed={inList}
      className={cn(
        variant === "icon"
          ? iconButtonVariants({ variant: "secondary" })
          : buttonVariants({ variant: "secondary" }),
        className,
      )}
      onClick={() => {
        const added = toggle();
        toast({
          title: added ? t.added : t.removed,
          description: name,
          tone: added ? "success" : "neutral",
          duration: 3000,
        });
      }}
    >
      {inList ? <Check aria-hidden /> : <Plus aria-hidden />}
      {variant === "label" && <span>{inList ? t.inList : t.myList}</span>}
    </FocusableButton>
  );
}

export interface ReminderButtonProps {
  slug: string;
  name: string;
  /** Texto del aviso ("Llega el 12 de marzo"). */
  release: string;
  /** Clave de foco en TV (los recordatorios de un rail son navegables). */
  focusKey?: string;
  compact?: boolean;
  className?: string;
}

/** "Recordarme" de los próximos estrenos. */
export function ReminderButton({
  slug,
  name,
  release,
  focusKey,
  compact,
  className,
}: ReminderButtonProps) {
  const [reminded, toggle] = useLibraryItem("reminders", slug);
  const toast = useToast();
  const t = useCopy(copy);
  const Icon = reminded ? BellRing : Bell;
  return (
    <FocusableButton
      focusKey={focusKey}
      aria-pressed={reminded}
      aria-label={compact ? (reminded ? t.unremind(name) : t.remind(name)) : undefined}
      onClick={() => {
        const on = toggle();
        toast({
          title: on ? t.willNotify : t.reminderRemoved,
          description: on ? `${name}: ${release.toLowerCase()}` : name,
          tone: on ? "success" : "neutral",
          duration: 3000,
        });
      }}
      className={cn(
        buttonVariants({ variant: reminded ? "primary" : "secondary", size: "sm" }),
        "data-[focused=true]:shadow-glow-md",
        className,
      )}
    >
      <Icon aria-hidden />
      {!compact && (reminded ? t.reminded : t.remindMe)}
    </FocusableButton>
  );
}
