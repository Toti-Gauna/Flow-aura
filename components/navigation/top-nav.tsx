"use client";

import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePathname } from "@/components/i18n/navigation";
import { cn } from "@/lib/utils/cn";

import { Brand } from "./brand";
import { CategoriesMenu } from "./categories-menu";
import { activeSection, HOME_HREF, NAV_ITEMS, NAV_LABEL } from "./nav-items";
import { ActiveProfileAvatar, useProfileLabel } from "./profile-link";
import { useScrolled } from "./use-scrolled";

/**
 * Desktop: barra superior translúcida sobre el contenido que se vuelve sólida (vidrio) al
 * scrollear. En lite, el vidrio se reemplaza por una superficie opaca.
 */
export function TopNav() {
  const pathname = usePathname();
  const active = activeSection(pathname);
  const scrolled = useScrolled();
  const profile = useProfileLabel();
  const locale = useLocale();

  return (
    <header
      data-scrolled={scrolled}
      className={cn(
        "fixed inset-x-0 top-0 z-40 hidden h-16 items-center gap-10 px-(--page-inset) desktop:flex",
        "border-b border-transparent bg-linear-to-b from-bg/85 to-transparent",
        "transition-[background-color,border-color,backdrop-filter] duration-(--duration-base) ease-(--ease-standard)",
        "data-[scrolled=true]:border-white/8 data-[scrolled=true]:bg-surface-1/80 data-[scrolled=true]:backdrop-blur-xl",
        "lite:data-[scrolled=true]:bg-surface-1 lite:data-[scrolled=true]:backdrop-blur-none",
      )}
    >
      <Link
        href={HOME_HREF}
        className="rounded-md text-title"
        aria-label={locale === "en" ? "Aura, home" : "Aura, inicio"}
      >
        <Brand />
      </Link>
      <nav aria-label={NAV_LABEL[locale]}>
        <ul className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active === item.href ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-full px-4 py-2 text-body text-text-secondary",
                  "transition-colors duration-(--duration-fast) hover:text-text-primary",
                  "aria-[current=page]:bg-white/8 aria-[current=page]:text-text-primary",
                )}
              >
                <item.icon aria-hidden className="size-4" />
                {item.label[locale]}
              </Link>
            </li>
          ))}
          <CategoriesMenu />
        </ul>
      </nav>
      <Link
        href="/cuenta"
        aria-label={profile.title}
        aria-current={pathname.replace(/\/+$/, "") === "/cuenta" ? "page" : undefined}
        className="ml-auto flex items-center gap-3 rounded-full py-1 pr-1 pl-4 text-body text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary aria-[current=page]:bg-white/8 aria-[current=page]:text-text-primary"
      >
        <span className="max-w-40 truncate">{profile.label}</span>
        <ActiveProfileAvatar />
      </Link>
    </header>
  );
}
