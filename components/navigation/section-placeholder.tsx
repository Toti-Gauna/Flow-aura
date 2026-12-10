"use client";

import type { LucideIcon } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableLink } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

import { HOME_HREF } from "./nav-items";

export interface SectionPlaceholderProps {
  title: string;
  icon: LucideIcon;
  heading: string;
  description: string;
}

/** Sección todavía sin contenido: estado vacío con una salida clara a Inicio. */
export function SectionPlaceholder({ title, icon, heading, description }: SectionPlaceholderProps) {
  const locale = useLocale();
  return (
    <div className="flex min-h-[70dvh] flex-col justify-center">
      <h1 className="sr-only">{title}</h1>
      <EmptyState
        icon={icon}
        title={heading}
        description={description}
        action={
          <FocusableLink
            href={HOME_HREF}
            focusKey="section:home"
            initialFocus
            className={buttonVariants({ variant: "secondary" })}
          >
            {locale === "en" ? "Go home" : "Ir al inicio"}
          </FocusableLink>
        }
      />
    </div>
  );
}
