"use client";

import { Lock, Pencil, Plus, Settings2 } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

import { PinPrompt } from "@/components/accounts/pin-prompt";
import { AvatarGlyph } from "@/components/accounts/profile-avatar";
import { ProfileEditor } from "@/components/accounts/profile-editor";
import { useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { usePrefersReducedMotion } from "@/components/motion";
import { useSceneMode } from "@/components/three";
import { FocusableButton, FocusableLink } from "@/components/tv";
import { Badge, buttonVariants, useToast } from "@/components/ui";
import { MAX_PROFILES, useAccount, type AccountProfile } from "@/lib/accounts";
import { defineCopy } from "@/lib/i18n/copy";
import {
  accountProfileView,
  demoProfileView,
  PROFILES,
  profileHome,
  selectProfile,
  type ProfileView,
} from "@/lib/profiles";
import { cn } from "@/lib/utils/cn";

import { ProfileOrb } from "./profile-orb";

const orbSize = "w-28 sm:w-36 tv:w-44";

/**
 * "¿Quién va a mirar?": un orbe del aura por perfil. Con una cuenta, sus perfiles (con
 * avatar, PIN y Kids) y "Administrar perfiles"; sin cuenta, los perfiles demo del
 * dispositivo y la invitación a ingresar. Al elegir, el orbe crece, el resto se apaga y se
 * entra a la Home (o a Kids).
 */
const copy = defineCopy({
  es: {
    manage: "Administrar perfiles",
    who: "¿Quién va a mirar?",
    edit: (name: string) => `Editar a ${name}`,
    kids: "Kids",
    withPin: "con PIN",
    add: "Agregar perfil",
    done: "Listo",
    account: "Mi cuenta",
    demoNote:
      "Estos perfiles demo se guardan en este dispositivo. Con una cuenta creás los tuyos, con avatar y PIN, y los ves en todas tus pantallas.",
    signIn: "Ingresar",
    signUp: "Crear cuenta",
  },
  en: {
    manage: "Manage profiles",
    who: "Who's watching?",
    edit: (name: string) => `Edit ${name}`,
    kids: "Kids",
    withPin: "PIN protected",
    add: "Add profile",
    done: "Done",
    account: "My account",
    demoNote:
      "These demo profiles are saved on this device. With an account you create your own, with an avatar and PIN, and see them on all your screens.",
    signIn: "Sign in",
    signUp: "Create account",
  },
});

export function ProfilePicker() {
  const mode = useSceneMode("key");
  const reduce = usePrefersReducedMotion();
  const router = useRouter();
  const toast = useToast();
  const locale = useLocale();
  const t = copy[locale];
  const { status, snapshot } = useAccount();
  const [hovered, setHovered] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [managing, setManaging] = useState(false);
  const [locked, setLocked] = useState<ProfileView | null>(null);
  const [editing, setEditing] = useState<{ profile: AccountProfile | null } | null>(null);

  const loading = status === "loading" && !snapshot;
  const profiles: ProfileView[] = snapshot
    ? snapshot.profiles.map((profile) => accountProfileView(snapshot.account.id, profile))
    : PROFILES.map((profile) => demoProfileView(profile, locale));
  const canAdd = snapshot !== null && snapshot.profiles.length < MAX_PROFILES;

  const enter = (profile: ProfileView) => {
    selectProfile(profile);
    setChosen(profile.key);
    const go = () => router.push(profileHome(profile));
    if (reduce) go();
    else window.setTimeout(go, 520);
  };

  const choose = (profile: ProfileView) => {
    if (chosen) return;
    if (managing && snapshot) {
      setEditing({ profile: snapshot.profiles.find((item) => item.id === profile.id) ?? null });
      return;
    }
    if (profile.locked) setLocked(profile);
    else enter(profile);
  };

  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center gap-12 overflow-hidden px-(--page-inset) py-16 tv:gap-14">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_45%,color-mix(in_oklab,var(--aura-1)_14%,transparent),transparent_70%)]"
      />
      <h1 className="text-center font-display text-headline font-semibold text-balance tv:text-display">
        {managing ? t.manage : t.who}
      </h1>

      {loading ? (
        <ul aria-hidden className="flex flex-wrap justify-center gap-10 tv:gap-14">
          {[0, 1, 2].map((index) => (
            <li
              key={index}
              className={cn(
                "aspect-square rounded-full bg-white/6 inset-ring inset-ring-white/8",
                orbSize,
              )}
            />
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-2 gap-x-6 gap-y-10 sm:flex sm:flex-wrap sm:justify-center sm:gap-10 tv:gap-14">
          {profiles.map((profile, index) => {
            const active = hovered === profile.key || chosen === profile.key;
            const dimmed = chosen !== null && chosen !== profile.key;
            return (
              <motion.li
                key={profile.key}
                initial={reduce ? false : { opacity: 0, y: 24 }}
                animate={{
                  opacity: dimmed ? 0.15 : 1,
                  y: 0,
                  scale: chosen === profile.key && !reduce ? 1.12 : 1,
                }}
                transition={{
                  delay: chosen ? 0 : index * 0.07,
                  duration: 0.45,
                  ease: [0.05, 0.7, 0.1, 1],
                }}
              >
                <FocusableButton
                  focusKey={`profiles:${profile.key}`}
                  initialFocus={index === 0}
                  onClick={() => choose(profile)}
                  onPointerEnter={() => setHovered(profile.key)}
                  onPointerLeave={() => setHovered(null)}
                  onFocus={() => setHovered(profile.key)}
                  onBlur={() => setHovered(null)}
                  aria-label={[
                    managing ? t.edit(profile.name) : profile.name,
                    profile.kids ? t.kids : null,
                    profile.locked && !managing ? t.withPin : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  className={cn(
                    "group/profile flex flex-col items-center gap-4 rounded-xl p-4 outline-none",
                    "transition-colors duration-(--duration-fast) hover:bg-white/5 data-[focused=true]:bg-white/8",
                    "focus-visible:ring-2 focus-visible:ring-aura-1 data-[focused=true]:ring-0",
                  )}
                >
                  <span className="relative">
                    <ProfileOrb
                      palette={profile.palette}
                      mode={mode}
                      active={active}
                      className={cn(
                        orbSize,
                        "transition-transform duration-300 ease-(--ease-emphasized)",
                        active && "[transform:scale(1.08)]",
                      )}
                    />
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <AvatarGlyph avatar={profile.avatar} className="size-[38%] opacity-90" />
                    </span>
                    {managing && (
                      <span
                        aria-hidden
                        className="absolute inset-0 flex items-center justify-center rounded-full bg-bg/55"
                      >
                        <Pencil className="size-[28%] text-text-primary" />
                      </span>
                    )}
                    {profile.locked && !managing && (
                      <span
                        aria-hidden
                        className="glass-subtle absolute right-[6%] bottom-[6%] flex size-8 items-center justify-center rounded-full tv:size-10"
                      >
                        <Lock className="size-4 text-text-primary tv:size-5" />
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2">
                    <span
                      className={cn(
                        "font-display text-lead font-semibold transition-colors tv:text-title",
                        active ? "text-text-primary" : "text-text-secondary",
                      )}
                    >
                      {profile.name}
                    </span>{" "}
                    {profile.kids && (
                      <Badge variant="new" size="sm">
                        {t.kids}
                      </Badge>
                    )}
                  </span>
                </FocusableButton>
              </motion.li>
            );
          })}
          {canAdd && managing && (
            <li>
              <FocusableButton
                focusKey="profiles:add"
                onClick={() => setEditing({ profile: null })}
                className="group/profile flex flex-col items-center gap-4 rounded-xl p-4 transition-colors duration-(--duration-fast) outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-aura-1 data-[focused=true]:bg-white/8 data-[focused=true]:ring-0"
              >
                <span
                  className={cn(
                    orbSize,
                    "flex aspect-square items-center justify-center rounded-full border-2 border-dashed border-white/25 transition-colors group-hover/profile:border-aura-1 group-data-[focused=true]/profile:border-aura-1 group-data-[focused=true]/profile:bg-white/5",
                  )}
                >
                  <Plus aria-hidden className="size-[30%] text-text-secondary" />
                </span>
                <span className="font-display text-lead font-semibold text-text-secondary tv:text-title">
                  {t.add}
                </span>
              </FocusableButton>
            </li>
          )}
        </ul>
      )}

      {snapshot ? (
        <div className="flex flex-wrap justify-center gap-3">
          <FocusableButton
            focusKey="profiles:manage"
            aria-pressed={managing}
            onClick={() => setManaging((value) => !value)}
            className={buttonVariants({ variant: managing ? "primary" : "secondary" })}
          >
            <Settings2 aria-hidden />
            {managing ? t.done : t.manage}
          </FocusableButton>
          <FocusableLink
            href="/cuenta"
            focusKey="profiles:account"
            className={buttonVariants({ variant: "ghost" })}
          >
            {t.account}
          </FocusableLink>
        </div>
      ) : (
        !loading && (
          <div className="glass-flat flex max-w-md flex-col items-center gap-4 rounded-xl p-6 text-center">
            <p className="text-caption text-text-secondary">{t.demoNote}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <FocusableLink
                href="/ingresar"
                focusKey="profiles:sign-in"
                className={buttonVariants({ variant: "secondary" })}
              >
                {t.signIn}
              </FocusableLink>
              <FocusableLink
                href="/crear-cuenta"
                focusKey="profiles:sign-up"
                className={buttonVariants({ variant: "ghost" })}
              >
                {t.signUp}
              </FocusableLink>
            </div>
          </div>
        )
      )}

      <PinPrompt
        profile={locked}
        onOpenChange={(open) => {
          if (!open) setLocked(null);
        }}
        onPass={() => {
          const profile = locked;
          setLocked(null);
          if (profile) enter(profile);
        }}
      />
      {snapshot && (
        <ProfileEditor
          open={editing !== null}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
          profile={editing?.profile ?? null}
          count={snapshot.profiles.length}
          onSaved={(message) => toast({ title: message, tone: "success", duration: 3000 })}
        />
      )}
    </div>
  );
}
