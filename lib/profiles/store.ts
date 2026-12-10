import { useSyncExternalStore } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { paletteColors, type AvatarId } from "@/lib/accounts/avatars";
import { accountProfile, useAccount } from "@/lib/accounts/store";
import type { AccountProfile } from "@/lib/accounts/types";
import type { AuraPalette } from "@/lib/aura/extract";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

import {
  parseProfileRef,
  profileRefRaw,
  setActiveProfileRef,
  subscribeScope,
  type ProfileRef,
} from "./scope";

export { PROFILE_KEY } from "./scope";

/**
 * Perfiles demo del dispositivo: los que se ven sin cuenta. Con una cuenta, `/perfiles`
 * muestra los de la cuenta (hasta 6, con avatar, aura, Kids y PIN).
 */
export interface Profile {
  id: string;
  name: string;
  palette: AuraPalette;
  /** Abre Kids en lugar de la Home. */
  kids: boolean;
}

export const PROFILES: readonly Profile[] = [
  { id: "principal", name: "Principal", palette: ["#00ddb3", "#22d3ee", "#7b5cff"], kids: false },
  { id: "invitado", name: "Invitado", palette: ["#a78bfa", "#f472b6", "#60a5fa"], kids: false },
  { id: "familia", name: "Familia", palette: ["#fb923c", "#f43f5e", "#facc15"], kids: false },
  { id: "kids", name: "Kids", palette: ["#a3e635", "#facc15", "#38bdf8"], kids: true },
];

/** El nombre de los perfiles demo en inglés ("Kids" queda igual). */
const DEMO_NAMES_EN: Readonly<Record<string, string>> = {
  principal: "Main",
  invitado: "Guest",
  familia: "Family",
};

export function demoProfileName(profile: Profile, locale: Locale): string {
  return locale === "en" ? (DEMO_NAMES_EN[profile.id] ?? profile.name) : profile.name;
}

/** Un perfil como lo muestra la UI, sea demo o de una cuenta. */
export interface ProfileView {
  /** Único entre todos los perfiles (para `key` y el foco). */
  key: string;
  ref: ProfileRef;
  id: string;
  name: string;
  palette: AuraPalette;
  kids: boolean;
  /** Ícono sobre el orbe (los perfiles demo no tienen). */
  avatar: AvatarId | null;
  /** Pide PIN para entrar. */
  locked: boolean;
}

export function demoProfileView(profile: Profile, locale: Locale = DEFAULT_LOCALE): ProfileView {
  return {
    key: `demo:${profile.id}`,
    ref: { kind: "demo", id: profile.id },
    id: profile.id,
    name: demoProfileName(profile, locale),
    palette: profile.palette,
    kids: profile.kids,
    avatar: null,
    locked: false,
  };
}

export function accountProfileView(accountId: string, profile: AccountProfile): ProfileView {
  return {
    key: `cuenta:${profile.id}`,
    ref: { kind: "account", accountId, id: profile.id },
    id: profile.id,
    name: profile.name,
    palette: paletteColors(profile.palette),
    kids: profile.kids,
    avatar: profile.avatar,
    locked: profile.locked,
  };
}

export function profileById(id: string | null): Profile | null {
  return PROFILES.find((profile) => profile.id === id) ?? null;
}

/** Adónde lleva elegir un perfil. */
export function profileHome(profile: Pick<Profile, "kids">): string {
  return profile.kids ? "/kids" : "/home";
}

/** Elige un perfil demo. */
export function setActiveProfile(id: string): void {
  setActiveProfileRef({ kind: "demo", id });
}

/** Elige un perfil (demo o de la cuenta). El PIN se comprueba antes. */
export function selectProfile(profile: Pick<ProfileView, "ref">): void {
  setActiveProfileRef(profile.ref);
}

/** Perfil elegido en este dispositivo (en el servidor, ninguno). */
export function useActiveProfile(): ProfileView | null {
  const raw = useSyncExternalStore(subscribeScope, profileRefRaw, () => null);
  const { snapshot } = useAccount();
  const locale = useLocale();
  const ref = parseProfileRef(raw);
  if (!ref) return null;
  if (ref.kind === "demo") {
    const profile = profileById(ref.id);
    return profile ? demoProfileView(profile, locale) : null;
  }
  const profile = accountProfile(snapshot, ref.accountId, ref.id);
  return profile ? accountProfileView(ref.accountId, profile) : null;
}
