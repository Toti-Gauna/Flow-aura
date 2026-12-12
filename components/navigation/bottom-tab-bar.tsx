"use client";

import { motion } from "motion/react";

import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePathname } from "@/components/i18n/navigation";
import { haptic } from "@/lib/device";
import { cn } from "@/lib/utils/cn";

import { activeSection, NAV_ITEMS, NAV_LABEL } from "./nav-items";

/**
 * Mobile: dock flotante de vidrio. La pestaña activa lleva una píldora con halo del aura que
 * se desliza entre secciones, y un toque háptico breve al cambiar. Flota sobre la barra de
 * gestos del sistema.
 */
export function BottomTabBar() {
  const active = activeSection(usePathname());
  const locale = useLocale();

  return (
    <nav
      aria-label={NAV_LABEL[locale]}
      className="glass-strong fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 hidden rounded-xl mobile:block"
    >
      <ul className="grid grid-cols-5 gap-0.5 p-1.5">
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
                  "relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg text-[0.6875rem] font-medium text-text-secondary",
                  "transition-colors duration-(--duration-fast) aria-[current=page]:text-text-primary",
                )}
              >
                {current && (
                  <motion.span
                    layoutId="tab-indicator"
                    aria-hidden
                    className="absolute inset-0 rounded-lg bg-white/12 shadow-glow-sm inset-ring inset-ring-white/16"
                    transition={{ type: "spring", stiffness: 520, damping: 40 }}
                  />
                )}
                <item.icon aria-hidden className="relative size-[1.375rem]" />
                <span className="relative">{item.label[locale]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
