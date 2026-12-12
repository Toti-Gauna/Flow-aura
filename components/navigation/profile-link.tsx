"use client";

import { UserRound } from "lucide-react";

import { ProfileAvatar } from "@/components/accounts/profile-avatar";
import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { useAccount } from "@/lib/accounts";
import { useActiveProfile } from "@/lib/profiles";
import { cn } from "@/lib/utils/cn";

/** Avatar del perfil activo (o un ícono si no hay ninguno), para la navegación. */
export function ActiveProfileAvatar({ className }: { className?: string }) {
  const profile = useActiveProfile();
  if (!profile) {
    return (
      <span
        aria-hidden
        className={cn(
          "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-white/12 inset-ring inset-ring-white/16",
          className,
        )}
      >
        <UserRound className="size-[55%] text-text-secondary" />
      </span>
    );
  }
  return (
    <ProfileAvatar
      name={profile.name}
      palette={profile.palette}
      avatar={profile.avatar}
      className={className}
    />
  );
}

/**
 * Texto del acceso a la cuenta: el perfil activo, o "Ingresar" sin sesión. El nombre accesible
 * (`title`) siempre incluye el texto visible, para quien maneja la app con la voz.
 */
export function useProfileLabel(): { label: string; title: string } {
  const profile = useActiveProfile();
  const { snapshot } = useAccount();
  const en = useLocale() === "en";
  const account = en ? "My account" : "Mi cuenta";
  if (profile) {
    return {
      label: profile.name,
      title: `${account}, ${en ? "profile" : "perfil"} ${profile.name}`,
    };
  }
  if (snapshot)
    return { label: snapshot.account.name, title: `${account}, ${snapshot.account.name}` };
  const signIn = en ? "Sign in" : "Ingresar";
  return { label: signIn, title: `${signIn}, ${account}` };
}

/**
 * Mobile: el avatar del perfil arriba a la derecha de la Home (en desktop y TV el acceso está
 * en la navegación).
 */
export function MobileProfileLink() {
  const { title } = useProfileLabel();
  return (
    <Link
      href="/cuenta"
      aria-label={title}
      className="glass-subtle absolute top-[max(env(safe-area-inset-top),0.75rem)] right-(--page-inset) z-30 rounded-full p-1 tv:hidden desktop:hidden"
    >
      <ActiveProfileAvatar className="size-9" />
    </Link>
  );
}
