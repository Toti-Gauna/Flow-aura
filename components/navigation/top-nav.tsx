"use client";

import { Sparkles } from "lucide-react";

import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePathname } from "@/components/i18n/navigation";
import { cn } from "@/lib/utils/cn";

import { Brand } from "./brand";
import { CategoriesMenu } from "./categories-menu";
import {
  ACCOUNT_HREF,
  activeSection,
  HOME_HREF,
  MY_AURA_HREF,
  MY_AURA_LABEL,
  NAV_ITEMS,
  NAV_LABEL,
} from "./nav-items";
import { ActiveProfileAvatar, useProfileLabel } from "./profile-link";
import { useScrolled } from "./use-scrolled";

// La densidad se adapta al ancho de la cápsula (container queries), no al de la ventana: así
// también se acomoda cuando la cápsula se angosta al scrollear. Nada se parte en dos renglones.
const navItem = cn(
  "flex min-h-10 shrink-0 items-center gap-2 rounded-full px-3 text-body font-medium whitespace-nowrap text-text-secondary @[78rem]/nav:px-4",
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
  const path = pathname.replace(/\/+$/, "");
  const inMyAura = path === MY_AURA_HREF || path.startsWith(`${MY_AURA_HREF}/`);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 hidden px-(--page-inset) pt-3 desktop:block">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-28 bg-linear-to-b from-bg/75 to-transparent"
      />
      <div
        data-scrolled={scrolled}
        className={cn(
          "group/nav @container/nav pointer-events-auto relative mx-auto flex h-14 w-full max-w-full items-center gap-3 rounded-full pr-2 pl-5 @[78rem]/nav:gap-6 @[78rem]/nav:pl-6",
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
          className="shrink-0 rounded-full text-title"
          aria-label={locale === "en" ? "Aura, home" : "Aura, inicio"}
        >
          <Brand />
        </Link>
        <nav aria-label={NAV_LABEL[locale]} className="min-w-0">
          <ul className="flex items-center gap-0.5 @[78rem]/nav:gap-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active === item.href ? "page" : undefined}
                  className={cn(
                    navItem,
                    // Sección activa: píldora de vidrio con halo del aura.
                    "aria-[current=page]:bg-white/12 aria-[current=page]:text-text-primary aria-[current=page]:inset-ring aria-[current=page]:inset-ring-white/18",
                  )}
                >
                  <item.icon aria-hidden className="hidden size-4 @[70rem]/nav:block" />
                  {item.label[locale]}
                </Link>
              </li>
            ))}
            <CategoriesMenu />
          </ul>
        </nav>
        {/* Tu Aura (nivel, racha, logros) es del usuario: va junto a su avatar. */}
        <Link
          href={MY_AURA_HREF}
          aria-current={inMyAura ? "page" : undefined}
          aria-label={MY_AURA_LABEL[locale]}
          title={MY_AURA_LABEL[locale]}
          className="ml-auto flex min-h-10 shrink-0 items-center gap-2 rounded-full px-3 text-body font-medium whitespace-nowrap text-text-secondary transition-[color,background-color] duration-(--duration-fast) hover:bg-white/8 hover:text-text-primary aria-[current=page]:bg-white/12 aria-[current=page]:text-text-primary aria-[current=page]:inset-ring aria-[current=page]:inset-ring-white/18"
        >
          <Sparkles aria-hidden className="size-4 text-aura-1" />
          <span aria-hidden className="hidden @[84rem]/nav:inline">
            {MY_AURA_LABEL[locale]}
          </span>
        </Link>
        <Link
          href={ACCOUNT_HREF}
          aria-label={profile.title}
          aria-current={path === ACCOUNT_HREF ? "page" : undefined}
          className="flex shrink-0 items-center gap-3 rounded-full py-1 pr-1 pl-1 text-body font-medium whitespace-nowrap text-text-secondary transition-[color,background-color,box-shadow] duration-(--duration-fast) hover:bg-white/8 hover:text-text-primary aria-[current=page]:bg-white/12 aria-[current=page]:text-text-primary aria-[current=page]:inset-ring aria-[current=page]:inset-ring-white/18 @[64rem]/nav:pl-4"
        >
          <span className="hidden max-w-40 truncate @[64rem]/nav:inline">{profile.label}</span>
          <ActiveProfileAvatar />
        </Link>
      </div>
    </header>
  );
}
