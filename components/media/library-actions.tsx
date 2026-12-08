"use client";

import { Bell, BellRing, Check, Plus } from "lucide-react";
import { useMemo } from "react";

import { FocusableButton } from "@/components/tv";
import { buttonVariants, iconButtonVariants, useToast } from "@/components/ui";
import { pickSummary } from "@/lib/content/summary";
import type { TitleSummary } from "@/lib/content/types";
import { useLibraryItem } from "@/lib/library/store";
import { cn } from "@/lib/utils/cn";

/** Agregar o quitar de Mi Lista, con confirmación en un toast. */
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
  return (
    <FocusableButton
      focusKey={focusKey}
      aria-label={inList ? `Quitar ${name} de Mi Lista` : `Agregar ${name} a Mi Lista`}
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
          title: added ? "Agregado a Mi Lista" : "Quitado de Mi Lista",
          description: name,
          tone: added ? "success" : "neutral",
          duration: 3000,
        });
      }}
    >
      {inList ? <Check aria-hidden /> : <Plus aria-hidden />}
      {variant === "label" && <span>{inList ? "En Mi Lista" : "Mi Lista"}</span>}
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
  const Icon = reminded ? BellRing : Bell;
  return (
    <FocusableButton
      focusKey={focusKey}
      aria-pressed={reminded}
      aria-label={
        compact ? `${reminded ? "Quitar recordatorio de" : "Recordarme"} ${name}` : undefined
      }
      onClick={() => {
        const on = toggle();
        toast({
          title: on ? "Te vamos a avisar" : "Recordatorio quitado",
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
      {!compact && (reminded ? "Te avisamos" : "Recordarme")}
    </FocusableButton>
  );
}
