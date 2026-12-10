"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { usePathname } from "@/components/i18n/navigation";
import { FocusableLink, navFocusKey, normalizePath } from "@/components/tv";
import { contentFocusKey } from "@/components/tv/focus-memory";
import { FocusContext, setFocus, useFocusable } from "@/components/tv/spatial";
import { useDeviceTier } from "@/lib/device";
import { cn } from "@/lib/utils/cn";

import { Brand } from "./brand";
import { activeSection, NAV_ITEMS, NAV_LABEL } from "./nav-items";
import { ActiveProfileAvatar, useProfileLabel } from "./profile-link";

/**
 * TV: menú lateral colapsado (solo íconos) que se expande con los nombres cuando recibe el
 * foco. Al entrar, el foco cae en la sección actual. Se superpone al contenido: expandirlo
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
          "w-(--tv-nav-collapsed) transition-[width,background-color] duration-(--duration-fast) ease-(--ease-standard)",
          "bg-linear-to-r from-bg via-bg/85 to-transparent",
          "data-[expanded=true]:w-(--tv-nav-expanded) data-[expanded=true]:bg-bg/95 data-[expanded=true]:shadow-[24px_0_64px_-16px_rgb(0_0_0/0.8)]",
        )}
      >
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
                  "group/item relative flex h-14 items-center gap-5 rounded-xl px-3 text-body text-text-secondary outline-none",
                  "transition-[background-color,color,transform] duration-(--duration-fast) ease-(--ease-standard)",
                  "aria-[current=page]:text-text-primary",
                  "data-[focused=true]:scale-[1.04] data-[focused=true]:bg-white/10 data-[focused=true]:text-text-primary data-[focused=true]:shadow-glow-md",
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
        <FocusableLink
          href="/cuenta"
          focusKey={navFocusKey("/cuenta")}
          remember={false}
          onArrowPress={toContent}
          aria-label={profile.title}
          aria-current={pathname === "/cuenta" ? "page" : undefined}
          className={cn(
            "flex h-16 items-center gap-4 rounded-xl px-2 text-body text-text-secondary outline-none",
            "transition-[background-color,color,transform] duration-(--duration-fast) ease-(--ease-standard)",
            "aria-[current=page]:text-text-primary",
            "data-[focused=true]:scale-[1.04] data-[focused=true]:bg-white/10 data-[focused=true]:text-text-primary data-[focused=true]:shadow-glow-md",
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
      </nav>
    </FocusContext.Provider>
  );
}
