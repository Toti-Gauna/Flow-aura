"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";

import { ProfileAvatar } from "@/components/accounts/profile-avatar";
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
          "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10",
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

/** Texto del acceso a la cuenta: el perfil activo, o "Ingresar" sin sesión. */
export function useProfileLabel(): { label: string; title: string } {
  const profile = useActiveProfile();
  const { snapshot } = useAccount();
  if (snapshot) {
    return {
      label: profile?.name ?? snapshot.account.name,
      title: `Mi cuenta${profile ? `, perfil ${profile.name}` : ""}`,
    };
  }
  return { label: profile?.name ?? "Ingresar", title: "Mi cuenta" };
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
      className="absolute top-[max(env(safe-area-inset-top),0.75rem)] right-(--page-inset) z-30 rounded-full p-1 tv:hidden desktop:hidden"
    >
      <ActiveProfileAvatar className="size-10 ring-2 ring-white/20" />
    </Link>
  );
}
