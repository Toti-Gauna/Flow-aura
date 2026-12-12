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

const navItem = cn(
  "flex min-h-10 items-center gap-2 rounded-full px-4 text-body font-medium text-text-secondary",
  "transition-[color,background-color,box-shadow] duration-(--duration-fast) ease-(--ease-standard)",
  "hover:bg-white/8 hover:text-text-primary",
);

/**
 * Desktop: cápsula flotante de vidrio sobre el contenido. Arriba de todo ocupa el ancho de la
 * página con un vidrio liviano; al scrollear se condensa (más angosta) y pasa al vidrio
 * fuerte. El vidrio va en capas hermanas del contenido: así el mega-menú, que también es de
 * vidrio, desenfoca la página y no a la cápsula. En lite, superficies opacas.
 */
export function TopNav() {
  const pathname = usePathname();
  const active = activeSection(pathname);
  const scrolled = useScrolled();
  const profile = useProfileLabel();
  const locale = useLocale();

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 hidden px-(--page-inset) pt-3 desktop:block">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-28 bg-linear-to-b from-bg/75 to-transparent"
      />
      <div
        data-scrolled={scrolled}
        className={cn(
          "group/nav pointer-events-auto relative mx-auto flex h-14 w-full max-w-full items-center gap-6 rounded-full pr-2 pl-6",
          "transition-[max-width] duration-(--duration-slow) ease-(--ease-emphasized)",
          "data-[scrolled=true]:max-w-[68rem]",
        )}
      >
        <span
          aria-hidden
          className="glass-subtle absolute inset-0 -z-10 rounded-full transition-opacity duration-(--duration-base) group-data-[scrolled=true]/nav:opacity-0"
        />
        <span
          aria-hidden
          className="glass-strong absolute inset-0 -z-10 rounded-full opacity-0 transition-opacity duration-(--duration-base) group-data-[scrolled=true]/nav:opacity-100"
        />
        <Link
          href={HOME_HREF}
          className="rounded-full text-title"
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
                    navItem,
                    // Sección activa: píldora de vidrio con halo del aura.
                    "aria-[current=page]:bg-white/12 aria-[current=page]:text-text-primary aria-[current=page]:shadow-glow-sm aria-[current=page]:inset-ring aria-[current=page]:inset-ring-white/18",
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
          className="ml-auto flex items-center gap-3 rounded-full py-1 pr-1 pl-4 text-body font-medium text-text-secondary transition-[color,background-color,box-shadow] duration-(--duration-fast) hover:bg-white/8 hover:text-text-primary aria-[current=page]:bg-white/12 aria-[current=page]:text-text-primary aria-[current=page]:inset-ring aria-[current=page]:inset-ring-white/18"
        >
          <span className="max-w-40 truncate">{profile.label}</span>
          <ActiveProfileAvatar />
        </Link>
      </div>
    </header>
  );
}
