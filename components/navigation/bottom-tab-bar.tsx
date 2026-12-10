"use client";

import { motion } from "motion/react";

import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePathname } from "@/components/i18n/navigation";
import { haptic } from "@/lib/device";
import { cn } from "@/lib/utils/cn";

import { activeSection, NAV_ITEMS, NAV_LABEL } from "./nav-items";

/**
 * Mobile: tab bar inferior de vidrio con indicador animado (se desliza a la pestaña activa)
 * y un toque háptico breve al cambiar de sección. Respeta la barra de gestos del sistema.
 */
export function BottomTabBar() {
  const active = activeSection(usePathname());
  const locale = useLocale();

  return (
    <nav
      aria-label={NAV_LABEL[locale]}
      className="glass fixed inset-x-0 bottom-0 z-40 hidden border-t border-white/8 pb-[env(safe-area-inset-bottom)] mobile:block lite:bg-surface-1"
    >
      <ul className="grid grid-cols-5">
        {NAV_ITEMS.map((item) => {
          const current = active === item.href;
          return (
            <li key={item.href} className="relative">
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                onClick={() => {
                  if (!current) haptic();
                }}
                className={cn(
                  "relative flex h-16 flex-col items-center justify-center gap-1 text-caption text-text-secondary",
                  "transition-colors duration-(--duration-fast) aria-[current=page]:text-text-primary",
                )}
              >
                {current && (
                  <motion.span
                    layoutId="tab-indicator"
                    aria-hidden
                    className="absolute top-0 h-0.5 w-10 rounded-full bg-aura shadow-glow-sm"
                    transition={{ type: "spring", stiffness: 520, damping: 40 }}
                  />
                )}
                <item.icon aria-hidden className="size-6" />
                {item.label[locale]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
