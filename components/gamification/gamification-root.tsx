"use client";

import { useEffect } from "react";

import { readDevice } from "@/lib/device/store";
import type { DemoTitle } from "@/lib/gamification/demo";
import { registerDemoTitles, track } from "@/lib/gamification/store";
import { dayKey } from "@/lib/gamification/time";
import { useActiveProfile } from "@/lib/profiles";

/** Espera para no competir con la carga de la página (el historial demo se arma acá). */
const VISIT_DELAY_MS = 1200;

export function GamificationRoot({ titles }: { titles: readonly DemoTitle[] }) {
  const profile = useActiveProfile();
  const profileKey = profile?.key ?? "ninguno";

  useEffect(() => {
    registerDemoTitles(titles);
  }, [titles]);

  // Una visita por día y perfil ("Entrá 5 días distintos").
  useEffect(() => {
    const timer = window.setTimeout(() => {
      track({
        type: "visit",
        id: `visita:${dayKey(Date.now())}`,
        tv: readDevice() === "tv",
      });
    }, VISIT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [profileKey]);

  return null;
}
