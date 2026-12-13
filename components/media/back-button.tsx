"use client";

import { ArrowLeft } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { useTvFocusable } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { iconButtonVariants } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils/cn";

/** Volver a la pantalla anterior (o a Inicio si se entró directo a esta URL). */
export function BackButton({
  fallback = "/home",
  initialFocus = true,
  variant = "label",
  className,
}: {
  fallback?: string;
  /** TV: recibe el foco al llegar (si la pantalla no tiene otra acción principal). */
  initialFocus?: boolean;
  /** `icon` es un círculo con solo la flecha (ficha del título); el nombre accesible no cambia. */
  variant?: "label" | "icon";
  className?: string;
}) {
  const router = useRouter();
  const locale = useLocale();
  const { ref } = useTvFocusable<HTMLButtonElement>({
    focusKey: "detail:back",
    initialFocus,
  });
  return (
    <button
      ref={ref}
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
      className={cn(
        variant === "icon"
          ? iconButtonVariants({ variant: "secondary" })
          : buttonVariants({ variant: "secondary" }),
        className,
      )}
    >
      <ArrowLeft aria-hidden />
      <span className={variant === "icon" ? "sr-only" : undefined}>
        {locale === "en" ? "Back" : "Volver"}
      </span>
    </button>
  );
}
