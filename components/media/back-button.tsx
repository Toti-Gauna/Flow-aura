"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

import { useTvFocusable } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

/** Volver a la pantalla anterior (o a Inicio si se entró directo a esta URL). */
export function BackButton({
  fallback = "/home",
  className,
}: {
  fallback?: string;
  className?: string;
}) {
  const router = useRouter();
  const { ref } = useTvFocusable<HTMLButtonElement>({
    focusKey: "detail:back",
    initialFocus: true,
  });
  return (
    <button
      ref={ref}
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
      className={cn(buttonVariants({ variant: "secondary" }), className)}
    >
      <ArrowLeft aria-hidden />
      Volver
    </button>
  );
}
