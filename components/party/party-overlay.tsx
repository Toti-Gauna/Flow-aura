"use client";

import {
  Flame,
  Ghost,
  Heart,
  Laugh,
  PartyPopper,
  Popcorn,
  QrCode,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { JoinQr } from "@/components/games/aura-flow/join-qr";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui";
import { defineCopy } from "@/lib/i18n/copy";
import { partyJoinUrl } from "@/lib/party/links";
import { REACTIONS, type PartyMember, type ReactionKind } from "@/lib/party/protocol";
import { cn } from "@/lib/utils/cn";

import type { FloatingReaction, PartyPhase } from "./use-watch-party";

export const REACTION_STYLE: Record<ReactionKind, { icon: LucideIcon; color: string }> = {
  risa: { icon: Laugh, color: "#facc15" },
  sorpresa: { icon: Zap, color: "#22d3ee" },
  amor: { icon: Heart, color: "#f472b6" },
  fuego: { icon: Flame, color: "#fb923c" },
  aplauso: { icon: PartyPopper, color: "#a78bfa" },
  miedo: { icon: Ghost, color: "#e5e7eb" },
};

type Notice = { title: string; detail: string };
type NoticePhase = "ended" | "not-found" | "full" | "taken";

const copy = defineCopy({
  es: {
    reactions: {
      risa: "Risa",
      sorpresa: "¡Wow!",
      amor: "Amor",
      fuego: "Fuego",
      aplauso: "Aplauso",
      miedo: "Miedo",
    } satisfies Record<ReactionKind, string>,
    notices: {
      ended: {
        title: "La Watch Party terminó",
        detail: "El anfitrión cerró la sala. Podés seguir mirando por tu cuenta.",
      },
      "not-found": {
        title: "No encontramos esa Watch Party",
        detail: "Revisá el código o pedile al anfitrión que la vuelva a abrir.",
      },
      full: { title: "La sala está llena", detail: "Entran hasta 12 personas por Watch Party." },
      taken: {
        title: "Ese código ya está en uso",
        detail: "Volvé a la ficha y abrí una Watch Party nueva.",
      },
    } satisfies Record<NoticePhase, Notice>,
    reconnecting: "Reconectando…",
    connecting: "Conectando…",
    people: (count: number) => `${count} ${count === 1 ? "persona" : "personas"}`,
    hostControls: (name: string) => `La reproducción la maneja ${name}`,
    reactionsGroup: "Reacciones",
    react: (label: string) => `Reaccionar: ${label}`,
    invite: "Invitar a la Watch Party",
    keepWatching: "Seguir mirando",
    inviteTitle: "Invitá a mirar juntos",
    inviteBefore: "Escaneá el QR o entrá a",
    inviteAfter: "y tipeá el código.",
    closeInvite: "Cerrar la invitación",
    qr: (code: string) => `QR para sumarse a la Watch Party ${code}`,
  },
  en: {
    reactions: {
      risa: "Laugh",
      sorpresa: "Wow!",
      amor: "Love",
      fuego: "Fire",
      aplauso: "Applause",
      miedo: "Scared",
    },
    notices: {
      ended: {
        title: "The Watch Party ended",
        detail: "The host closed the room. You can keep watching on your own.",
      },
      "not-found": {
        title: "We couldn't find that Watch Party",
        detail: "Check the code or ask the host to open it again.",
      },
      full: { title: "The room is full", detail: "Up to 12 people fit in a Watch Party." },
      taken: {
        title: "That code is already in use",
        detail: "Go back to the title and open a new Watch Party.",
      },
    },
    reconnecting: "Reconnecting…",
    connecting: "Connecting…",
    people: (count: number) => `${count} ${count === 1 ? "person" : "people"}`,
    hostControls: (name: string) => `${name} controls playback`,
    reactionsGroup: "Reactions",
    react: (label: string) => `React: ${label}`,
    invite: "Invite to the Watch Party",
    keepWatching: "Keep watching",
    inviteTitle: "Invite people to watch together",
    inviteBefore: "Scan the QR code or go to",
    inviteAfter: "and type the code.",
    closeInvite: "Close the invite",
    qr: (code: string) => `QR code to join Watch Party ${code}`,
  },
});

const isNoticePhase = (phase: PartyPhase): phase is NoticePhase =>
  phase === "ended" || phase === "not-found" || phase === "full" || phase === "taken";

const initials = (name: string) => name.trim().slice(0, 1).toUpperCase() || "?";

/**
 * Capa de Watch Party sobre el player: quién está, el código para sumarse (con QR para el
 * anfitrión), las reacciones que suben y la barra para mandarlas.
 */
export function PartyOverlay({
  code,
  host,
  phase,
  members,
  reactions,
  hostMember,
  controlsVisible,
  onReact,
}: {
  code: string;
  host: boolean;
  phase: PartyPhase;
  members: readonly PartyMember[];
  reactions: readonly FloatingReaction[];
  hostMember: PartyMember | null;
  controlsVisible: boolean;
  onReact: (kind: ReactionKind) => void;
}) {
  const reduce = usePrefersReducedMotion();
  const [inviting, setInviting] = useState(host);
  const [dismissed, setDismissed] = useState<PartyPhase | null>(null);
  const t = copy[useLocale()];
  const notice = phase !== dismissed && isNoticePhase(phase) ? t.notices[phase] : undefined;
  const live = phase === "live" || phase === "reconnecting";

  return (
    <>
      {/* Presencia y código. */}
      <div
        className={cn(
          "pointer-events-none absolute z-40 flex flex-col gap-2 transition-opacity duration-500",
          // En el celular va debajo del título; desde `sm`, en la esquina que le deja el player.
          "top-[max(9rem,calc(var(--safe-y)+8rem))] left-1/2 [transform:translateX(-50%)] items-center",
          "sm:top-[max(1rem,var(--safe-y))] sm:right-[max(1rem,var(--safe-x))] sm:left-auto sm:[transform:none] sm:items-end",
          "desktop:top-6 desktop:right-[max(2rem,var(--safe-x))]",
          !controlsVisible && "opacity-70",
        )}
      >
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-full border border-white/12 bg-black/55 py-1.5 pr-2 pl-3.5 whitespace-nowrap backdrop-blur-md sm:gap-3 lite:backdrop-blur-none"
        >
          <Popcorn aria-hidden className="size-4 text-aura-1" />
          <span className="text-caption font-semibold text-text-primary">
            <span className="max-sm:sr-only">Watch Party </span>
            <span className="tabular-nums">{code}</span>
          </span>
          <span className="text-caption text-text-secondary">
            {phase === "reconnecting"
              ? t.reconnecting
              : phase === "connecting"
                ? t.connecting
                : t.people(members.length)}
          </span>
          <span aria-hidden className="flex -space-x-2">
            {members.slice(0, 6).map((member) => (
              <span
                key={member.id}
                title={member.name}
                className="grid size-7 place-items-center rounded-full text-[0.7rem] font-bold text-black ring-2 ring-black/60"
                style={{ backgroundColor: member.color }}
              >
                {initials(member.name)}
              </span>
            ))}
          </span>
        </div>
        {!host && hostMember && live && (
          <p className="rounded-full bg-black/45 px-3 py-1 text-caption text-text-secondary">
            {t.hostControls(hostMember.name)}
          </p>
        )}
      </div>

      {/* Reacciones que suben. */}
      <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 z-40 w-64">
        <AnimatePresence>
          {reactions.map((reaction) => {
            const style = REACTION_STYLE[reaction.kind];
            return (
              <motion.span
                key={reaction.id}
                data-reaction={reaction.kind}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 0, scale: 0.6 }}
                animate={
                  reduce
                    ? { opacity: 1 }
                    : { opacity: [0, 1, 1, 0], y: -320, scale: [0.6, 1.15, 1, 0.9] }
                }
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0.2 : 2.4, ease: "easeOut" }}
                className="absolute bottom-40 grid size-12 place-items-center rounded-full shadow-[0_8px_24px_rgb(0_0_0/0.4)] tv:size-16"
                style={{
                  right: `${72 + reaction.lane * 96}px`,
                  backgroundColor: `${style.color}33`,
                  boxShadow: `0 0 0 2px ${reaction.color}`,
                  color: style.color,
                }}
              >
                <style.icon className="size-6 tv:size-8" />
              </motion.span>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Barra de reacciones (y el QR del anfitrión). */}
      {live && (
        <div
          className={cn(
            "absolute top-1/2 right-[max(env(safe-area-inset-right),0.75rem)] z-40 flex [transform:translateY(-50%)] flex-col gap-2 transition-opacity duration-300 tv:right-(--safe-x)",
            controlsVisible ? "opacity-100" : "pointer-events-none opacity-0",
          )}
          role="group"
          aria-label={t.reactionsGroup}
        >
          {REACTIONS.map((kind) => {
            const style = REACTION_STYLE[kind];
            return (
              <FocusableButton
                key={kind}
                focusKey={`party:react:${kind}`}
                remember={false}
                aria-label={t.react(t.reactions[kind])}
                onClick={() => onReact(kind)}
                className="grid size-11 place-items-center rounded-full bg-black/50 backdrop-blur-md transition-transform hover:[transform:scale(1.1)] active:[transform:scale(0.92)] data-[focused=true]:[transform:scale(1.15)] data-[focused=true]:ring-2 data-[focused=true]:ring-aura-1 tv:size-14 lite:backdrop-blur-none"
                style={{ color: style.color }}
              >
                <style.icon aria-hidden className="size-5 tv:size-7" />
              </FocusableButton>
            );
          })}
          {host && (
            <FocusableButton
              focusKey="party:invite"
              remember={false}
              aria-label={t.invite}
              aria-expanded={inviting}
              onClick={() => setInviting((value) => !value)}
              className="mt-2 grid size-11 place-items-center rounded-full bg-aura text-bg transition-transform hover:[transform:scale(1.1)] data-[focused=true]:[transform:scale(1.15)] data-[focused=true]:shadow-glow-md tv:size-14"
            >
              <QrCode aria-hidden className="size-5 tv:size-7" />
            </FocusableButton>
          )}
        </div>
      )}

      {host && inviting && live && <InvitePanel code={code} onClose={() => setInviting(false)} />}

      {notice && (
        <div className="absolute inset-0 z-50 grid place-items-center bg-black/70 p-6 backdrop-blur-sm">
          <div
            role="alertdialog"
            aria-labelledby="party-notice-title"
            className="flex max-w-sm flex-col items-center gap-3 rounded-3xl border border-white/10 bg-surface-2 p-6 text-center"
          >
            <Popcorn aria-hidden className="size-8 text-aura-1" />
            <p id="party-notice-title" className="font-display text-title font-semibold">
              {notice.title}
            </p>
            <p className="text-body text-text-secondary">{notice.detail}</p>
            <FocusableButton
              focusKey="party:notice-ok"
              initialFocus
              remember={false}
              onClick={() => setDismissed(phase)}
              className={cn(buttonVariants({ variant: "primary" }), "mt-2")}
            >
              {t.keepWatching}
            </FocusableButton>
          </div>
        </div>
      )}
    </>
  );
}

function InvitePanel({ code, onClose }: { code: string; onClose: () => void }) {
  const locale = useLocale();
  const t = copy[locale];
  const [url] = useState(() => partyJoinUrl(window.location.origin, code, locale));
  return (
    <div className="absolute bottom-36 left-[max(env(safe-area-inset-left),1rem)] z-40 flex w-[min(20rem,calc(100vw-2rem))] flex-col gap-4 rounded-3xl border border-white/10 bg-black/75 p-5 backdrop-blur-md tv:left-(--safe-x) tv:w-[24rem] lite:backdrop-blur-none">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="font-display text-body font-semibold">{t.inviteTitle}</p>
          <p className="text-caption text-text-secondary">
            {t.inviteBefore} <strong className="text-text-primary">Watch Party</strong>{" "}
            {t.inviteAfter}
          </p>
        </div>
        <FocusableButton
          focusKey="party:invite-close"
          remember={false}
          aria-label={t.closeInvite}
          onClick={onClose}
          className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 data-[focused=true]:ring-2 data-[focused=true]:ring-aura-1"
        >
          <X aria-hidden className="size-4" />
        </FocusableButton>
      </div>
      <div className="flex items-center gap-4">
        <JoinQr url={url} label={t.qr(code)} className="size-28 shrink-0 tv:size-36" />
        <p className="font-display text-[2rem] leading-none font-bold tracking-[0.12em] text-text-primary tabular-nums">
          {code}
        </p>
      </div>
    </div>
  );
}
