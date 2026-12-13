"use client";

import { Sparkles } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { usePathname } from "@/components/i18n/navigation";
import { FocusableLink, navFocusKey, normalizePath } from "@/components/tv";
import { contentFocusKey } from "@/components/tv/focus-memory";
import { FocusContext, setFocus, useFocusable } from "@/components/tv/spatial";
import { useDeviceTier } from "@/lib/device";
import { cn } from "@/lib/utils/cn";

import { Brand } from "./brand";
import {
  ACCOUNT_HREF,
  activeSection,
  MY_AURA_HREF,
  MY_AURA_LABEL,
  NAV_ITEMS,
  NAV_LABEL,
} from "./nav-items";
import { ActiveProfileAvatar, useProfileLabel } from "./profile-link";

/**
 * TV: riel lateral de vidrio, colapsado (solo íconos), que se expande con los nombres cuando
 * recibe el foco. Al entrar, el foco cae en la sección actual. Se superpone al contenido: expandirlo
 * no mueve el layout.
 */
export function TvSideNav() {
  const tv = useDeviceTier() === "tv";
  const pathname = normalizePath(usePathname());
  const active = activeSection(pathname);
  const profile = useProfileLabel();
  const locale = useLocale();

  // → vuelve al contenido donde estaba el foco. El menú expandido tapa el borde de los
  // rails, así que la navegación geométrica no siempre encontraría el póster de al lado.
  const toContent = (direction: string) => {
    if (direction !== "right") return true;
    const key = contentFocusKey(pathname);
    if (!key) return true;
    void setFocus(key);
    return false;
  };
  const { ref, focusKey, hasFocusedChild } = useFocusable<HTMLElement>({
    focusKey: "nav",
    focusable: tv,
    trackChildren: true,
    saveLastFocusedChild: false,
    preferredChildFocusKey: active ? navFocusKey(active) : undefined,
  });

  return (
    <FocusContext.Provider value={focusKey}>
      <nav
        ref={ref}
        aria-label={NAV_LABEL[locale]}
        data-expanded={hasFocusedChild}
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col gap-10 py-(--safe-y) pr-5 pl-(--safe-x) tv:flex",
          "group/tvnav w-(--tv-nav-collapsed) transition-[width] duration-(--duration-fast) ease-(--ease-standard)",
          "data-[expanded=true]:w-(--tv-nav-expanded)",
        )}
      >
        {/* Velo que separa el riel del contenido y, detrás de los ítems, el panel de vidrio. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 -z-20 w-[150%] bg-linear-to-r from-bg via-bg/80 to-transparent transition-opacity duration-(--duration-fast) group-data-[expanded=true]/tvnav:via-bg/95"
        />
        <span
          aria-hidden
          className="glass-strong absolute inset-y-[calc(var(--safe-y)-0.75rem)] right-2 left-[calc(var(--safe-x)-0.75rem)] -z-10 rounded-xl"
        />
        <div className="flex h-12 items-center pl-3 text-title">
          <Brand compact />
        </div>
        <ul className="flex flex-1 flex-col justify-center gap-2">
          {NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <FocusableLink
                href={item.href}
                focusKey={navFocusKey(item.href)}
                remember={false}
                onArrowPress={toContent}
                aria-current={active === item.href ? "page" : undefined}
                className={cn(
                  "group/item relative flex h-14 items-center gap-5 rounded-lg px-3 text-body font-medium text-text-secondary outline-none",
                  "transition-[background-color,color,transform,box-shadow] duration-(--duration-fast) ease-(--ease-standard)",
                  "aria-[current=page]:bg-white/8 aria-[current=page]:text-text-primary",
                  "data-[focused=true]:scale-[1.04] data-[focused=true]:bg-white/14 data-[focused=true]:text-text-primary data-[focused=true]:inset-ring data-[focused=true]:inset-ring-white/20",
                )}
              >
                <span
                  aria-hidden
                  className="absolute top-3 bottom-3 left-0 w-1 rounded-full bg-aura opacity-0 transition-opacity duration-(--duration-fast) group-aria-[current=page]/item:opacity-100"
                />
                <item.icon aria-hidden className="size-7 shrink-0" />
                <span
                  className={cn(
                    "whitespace-nowrap transition-opacity duration-(--duration-fast)",
                    hasFocusedChild ? "opacity-100" : "opacity-0",
                  )}
                >
                  {item.label[locale]}
                </span>
              </FocusableLink>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2">
          <FocusableLink
            href={MY_AURA_HREF}
            focusKey={navFocusKey(MY_AURA_HREF)}
            remember={false}
            onArrowPress={toContent}
            aria-current={pathname === MY_AURA_HREF ? "page" : undefined}
            className={cn(
              "flex h-14 items-center gap-5 rounded-lg px-3 text-body font-medium text-text-secondary outline-none",
              "transition-[background-color,color,transform] duration-(--duration-fast) ease-(--ease-standard)",
              "aria-[current=page]:bg-white/8 aria-[current=page]:text-text-primary",
              "data-[focused=true]:scale-[1.04] data-[focused=true]:bg-white/14 data-[focused=true]:text-text-primary data-[focused=true]:inset-ring data-[focused=true]:inset-ring-white/20",
            )}
          >
            <Sparkles aria-hidden className="size-7 shrink-0 text-aura-1" />
            <span
              className={cn(
                "whitespace-nowrap transition-opacity duration-(--duration-fast)",
                hasFocusedChild ? "opacity-100" : "opacity-0",
              )}
            >
              {MY_AURA_LABEL[locale]}
            </span>
          </FocusableLink>
          <FocusableLink
            href={ACCOUNT_HREF}
            focusKey={navFocusKey(ACCOUNT_HREF)}
            remember={false}
            onArrowPress={toContent}
            aria-label={profile.title}
            aria-current={pathname === ACCOUNT_HREF ? "page" : undefined}
            className={cn(
              "flex h-16 items-center gap-4 rounded-lg px-2 text-body font-medium text-text-secondary outline-none",
              "transition-[background-color,color,transform,box-shadow] duration-(--duration-fast) ease-(--ease-standard)",
              "aria-[current=page]:bg-white/8 aria-[current=page]:text-text-primary",
              "data-[focused=true]:scale-[1.04] data-[focused=true]:bg-white/14 data-[focused=true]:text-text-primary data-[focused=true]:inset-ring data-[focused=true]:inset-ring-white/20",
            )}
          >
            <ActiveProfileAvatar className="size-11" />
            <span
              className={cn(
                "truncate whitespace-nowrap transition-opacity duration-(--duration-fast)",
                hasFocusedChild ? "opacity-100" : "opacity-0",
              )}
            >
              {profile.label}
            </span>
          </FocusableLink>
        </div>
      </nav>
    </FocusContext.Provider>
  );
}
