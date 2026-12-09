"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";

import { Badge, ProgressBar } from "@/components/ui";
import { auraGradient } from "@/lib/aura";
import type { ChannelCategory } from "@/lib/content/mock/channels";
import { programAt, type EpgTitle } from "@/lib/content/mock/epg";
import type { Channel, Program } from "@/lib/content/types";
import { cn } from "@/lib/utils/cn";

import { CardShell } from "./card-shell";

/** Cada cuánto avanza el reloj del vivo (progreso y cambio de programa). */
export const LIVE_TICK_MS = 30_000;

let now = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((notify) => notify());
    }, LIVE_TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/**
 * Reloj compartido del vivo (ms). En el servidor y en la hidratación vale `null`: lo que
 * está "en vivo" depende de la hora de quien mira, así que se calcula en el navegador.
 */
export function useLiveClock(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => (now === 0 ? (now = Date.now()) : now),
    () => null,
  );
}

const timeFormat = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Argentina/Buenos_Aires",
});

export function programWindow(program: Pick<Program, "startsAt" | "endsAt">): string {
  return `${timeFormat.format(new Date(program.startsAt))} – ${timeFormat.format(new Date(program.endsAt))}`;
}

export function programProgress(program: Pick<Program, "startsAt" | "endsAt">, at: number) {
  const start = Date.parse(program.startsAt);
  const end = Date.parse(program.endsAt);
  return end > start ? Math.min(1, Math.max(0, (at - start) / (end - start))) : 0;
}

/** Canal en vivo: logo, programa actual y su avance en tiempo real. */
export function ChannelCard({
  channel,
  titles,
  initialFocus,
}: {
  channel: Channel;
  titles: readonly EpgTitle[];
  initialFocus?: boolean;
}) {
  const clock = useLiveClock();
  const program =
    clock === null
      ? null
      : programAt(
          { id: channel.id, slug: channel.slug, category: channel.category as ChannelCategory },
          new Date(clock),
          titles,
        );
  const progress = program && clock !== null ? programProgress(program, clock) : 0;

  return (
    <CardShell
      href={`/live?canal=${channel.slug}`}
      focusKey={`live:${channel.slug}`}
      palette={channel.palette}
      label={`${channel.name}, canal ${channel.number}, en vivo${program ? `: ${program.name}` : ""}`}
      initialFocus={initialFocus}
      activeScale={1.05}
      className="aspect-video w-72 tv:w-[23rem] desktop:w-80"
    >
      <div
        aria-hidden
        style={{ backgroundImage: auraGradient(channel.palette, 150) }}
        className="absolute inset-0 opacity-35"
      />
      <div className="absolute inset-0 bg-linear-to-t from-bg via-bg/60 to-transparent" />
      <div className="relative flex h-full flex-col justify-between p-3">
        <div className="flex items-start justify-between gap-2">
          <Image
            src={channel.logo}
            alt=""
            width={56}
            height={56}
            className="size-12 rounded-md tv:size-14"
          />
          <Badge size="sm" variant="live">
            En vivo
          </Badge>
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="text-caption text-text-secondary">
            {channel.number} · {channel.name}
          </p>
          <p
            className={cn(
              "truncate font-display text-body font-bold text-text-primary",
              !program && "h-[1.5em] w-2/3 animate-pulse rounded bg-white/10",
            )}
          >
            {program?.name}
          </p>
          <div className="flex items-center gap-2">
            <ProgressBar
              value={progress * 100}
              label={`Avance de ${program?.name ?? "la emisión"}`}
              size="thin"
              className="flex-1"
            />
            <span className="shrink-0 text-[0.6875rem] text-text-secondary tabular-nums">
              {program ? programWindow(program) : " "}
            </span>
          </div>
        </div>
      </div>
    </CardShell>
  );
}
