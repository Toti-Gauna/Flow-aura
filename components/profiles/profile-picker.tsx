"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { usePrefersReducedMotion } from "@/components/motion";
import { useSceneMode } from "@/components/three";
import { FocusableButton } from "@/components/tv";
import { Badge } from "@/components/ui/badge";
import { PROFILES, profileHome, setActiveProfile, type Profile } from "@/lib/profiles";
import { cn } from "@/lib/utils/cn";

import { ProfileOrb } from "./profile-orb";

/**
 * "¿Quién va a mirar?": un orbe del aura por perfil. Al elegir, el orbe crece, el resto se
 * apaga y se entra a la Home (o a Kids).
 */
export function ProfilePicker() {
  const mode = useSceneMode("key");
  const reduce = usePrefersReducedMotion();
  const router = useRouter();
  const [hovered, setHovered] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);

  const choose = (profile: Profile) => {
    if (chosen) return;
    setActiveProfile(profile.id);
    setChosen(profile.id);
    const go = () => router.push(profileHome(profile));
    if (reduce) go();
    else window.setTimeout(go, 520);
  };

  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center gap-12 overflow-hidden px-(--page-inset) py-16 tv:gap-16">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_45%,rgb(0_221_179/0.12),transparent_70%)]"
      />
      <h1 className="text-center font-display text-headline font-semibold text-balance tv:text-display">
        ¿Quién va a mirar?
      </h1>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-10 sm:flex sm:flex-wrap sm:justify-center sm:gap-10 tv:gap-14">
        {PROFILES.map((profile, index) => {
          const active = hovered === profile.id || chosen === profile.id;
          const dimmed = chosen !== null && chosen !== profile.id;
          return (
            <motion.li
              key={profile.id}
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{
                opacity: dimmed ? 0.15 : 1,
                y: 0,
                scale: chosen === profile.id && !reduce ? 1.12 : 1,
              }}
              transition={{
                delay: chosen ? 0 : index * 0.07,
                duration: 0.45,
                ease: [0.05, 0.7, 0.1, 1],
              }}
            >
              <FocusableButton
                focusKey={`profiles:${profile.id}`}
                initialFocus={index === 0}
                onClick={() => choose(profile)}
                onPointerEnter={() => setHovered(profile.id)}
                onPointerLeave={() => setHovered(null)}
                onFocus={() => setHovered(profile.id)}
                onBlur={() => setHovered(null)}
                aria-label={`${profile.name}${profile.kids ? ", perfil Kids" : ""}`}
                className={cn(
                  "group/profile flex flex-col items-center gap-4 rounded-3xl p-3 outline-none",
                  "focus-visible:ring-2 focus-visible:ring-aura-1 data-[focused=true]:ring-0",
                )}
              >
                <ProfileOrb
                  palette={profile.palette}
                  mode={mode}
                  active={active}
                  className={cn(
                    "w-28 transition-transform duration-300 ease-(--ease-emphasized) sm:w-36 tv:w-44",
                    active && "[transform:scale(1.08)]",
                  )}
                />
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      "font-display text-lead font-semibold transition-colors tv:text-title",
                      active ? "text-text-primary" : "text-text-secondary",
                    )}
                  >
                    {profile.name}
                  </span>
                  {profile.kids && (
                    <Badge variant="new" size="sm">
                      Kids
                    </Badge>
                  )}
                </span>
              </FocusableButton>
            </motion.li>
          );
        })}
      </ul>
      <p className="max-w-md text-center text-caption text-text-secondary">
        Los perfiles se guardan en este dispositivo. Con las cuentas vas a poder crear los tuyos.
      </p>
    </div>
  );
}
