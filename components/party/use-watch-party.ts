"use client";

import { useEffect, useRef, useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { track } from "@/lib/gamification/store";
import { pick } from "@/lib/i18n/copy";
import type { PartyClient, PartyStatus } from "@/lib/party/client";
import {
  DRIFT_TOLERANCE_S,
  expectedPosition,
  STATE_HEARTBEAT_MS,
  type PartyError,
  type PartyMember,
  type PlaybackState,
  type ReactionKind,
} from "@/lib/party/protocol";
import { useActiveProfile } from "@/lib/profiles";

import { createPartyClient, partyMemberId } from "./party-connection";

export type PartyPhase = "connecting" | "live" | "reconnecting" | "ended" | PartyError;

export interface FloatingReaction {
  id: number;
  kind: ReactionKind;
  /** Color del aura de quien reaccionó. */
  color: string;
  /** 0 a 1: dónde sube. */
  lane: number;
}

export interface WatchPartyOptions {
  code: string;
  host: boolean;
  /** Lo que se está viendo en este player. */
  slug: string;
  name: string;
  part: string;
  video: HTMLVideoElement | null;
  /** El anfitrión cambió de episodio (`TxE`). */
  onPart?: (part: string) => void;
  /** El anfitrión cambió de título. */
  onTitle?: (slug: string, part: string) => void;
}

const REACTION_LIFE_MS = 2600;
const DRIFT_CHECK_MS = 2000;
let reactionId = 0;

/**
 * Una Watch Party desde el player: entra a la sala, lleva la presencia y las reacciones y
 * sincroniza la reproducción. El anfitrión publica en cada play, pausa o salto (y cada 4 s);
 * los invitados lo siguen y saltan si se corren más de 1,5 s.
 */
export function useWatchParty({
  code,
  host,
  slug,
  name,
  part,
  video,
  onPart,
  onTitle,
}: WatchPartyOptions) {
  const profile = useActiveProfile();
  const [memberId] = useState(() => (typeof window === "undefined" ? "" : partyMemberId()));
  const [phase, setPhase] = useState<PartyPhase>("connecting");
  const [members, setMembers] = useState<PartyMember[]>([]);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const client = useRef<PartyClient | null>(null);
  const latest = useRef<{ state: PlaybackState; receivedAt: number } | null>(null);
  const context = useRef({ slug, part, video, onPart, onTitle, members });
  useEffect(() => {
    context.current = { slug, part, video, onPart, onTitle, members };
  });

  const guest = pick(useLocale(), { es: "Invitado", en: "Guest" });
  const memberName = (profile?.name ?? guest).slice(0, 24);
  const memberColor = profile?.palette[0] ?? "#00ddb3";
  const member = useRef<PartyMember>({ id: memberId, name: memberName, color: memberColor, host });
  useEffect(() => {
    member.current = { id: memberId, name: memberName, color: memberColor, host };
  }, [memberId, memberName, memberColor, host]);

  // Conexión: una por sala.
  useEffect(() => {
    if (!memberId) return;
    const party = createPartyClient();
    client.current = party;
    let counted = false;

    const apply = () => {
      const current = latest.current;
      const { video: element } = context.current;
      if (!current || !element || host) return;
      const target = expectedPosition(current.state, current.receivedAt, Date.now());
      if (Math.abs(element.currentTime - target) > DRIFT_TOLERANCE_S) element.currentTime = target;
      if (current.state.playing && element.paused) void element.play().catch(() => undefined);
      if (!current.state.playing && !element.paused) element.pause();
    };

    const offMessage = party.onMessage((message) => {
      switch (message.t) {
        case "presence":
          setMembers(message.members);
          setPhase("live");
          if (!counted && message.members.some((item) => item.id === memberId)) {
            counted = true;
            track({ type: "party", id: `party:${code}:${host ? "anfitrion" : "invitado"}`, host });
          }
          break;
        case "state": {
          const {
            slug: current,
            part: currentPart,
            onPart: changePart,
            onTitle: changeTitle,
          } = context.current;
          latest.current = { state: message.state, receivedAt: Date.now() };
          if (message.state.slug !== current) changeTitle?.(message.state.slug, message.state.part);
          else if (message.state.part !== currentPart) changePart?.(message.state.part);
          else apply();
          break;
        }
        case "react": {
          const from = context.current.members.find((item) => item.id === message.from);
          const id = ++reactionId;
          setReactions((list) => [
            ...list.slice(-11),
            { id, kind: message.kind, color: from?.color ?? "#00ddb3", lane: Math.random() },
          ]);
          window.setTimeout(
            () => setReactions((list) => list.filter((item) => item.id !== id)),
            REACTION_LIFE_MS,
          );
          break;
        }
        case "error":
          if (message.reason !== "slow-down" && message.reason !== "invalid") {
            setPhase(message.reason);
          }
          break;
        case "ended":
          if (!host) setPhase("ended");
          break;
      }
    });
    const offStatus = party.onStatus((status: PartyStatus) => {
      if (status === "reconnecting") setPhase("reconnecting");
    });
    party.join(code, member.current);
    const drift = window.setInterval(apply, DRIFT_CHECK_MS);
    return () => {
      window.clearInterval(drift);
      offMessage();
      offStatus();
      party.leave();
      client.current = null;
    };
  }, [code, host, memberId]);

  // Anfitrión: publica el estado en cada cambio y cada tanto.
  useEffect(() => {
    if (!host || !video) return;
    const publish = () => {
      if (!Number.isFinite(video.currentTime)) return;
      client.current?.publish({
        slug,
        name,
        part,
        position: Math.max(0, video.currentTime),
        playing: !video.paused && !video.ended,
      });
    };
    const events = ["play", "pause", "seeked", "playing", "ended"] as const;
    for (const type of events) video.addEventListener(type, publish);
    const heartbeat = window.setInterval(publish, STATE_HEARTBEAT_MS);
    publish();
    return () => {
      for (const type of events) video.removeEventListener(type, publish);
      window.clearInterval(heartbeat);
    };
  }, [host, video, slug, name, part]);

  const react = (kind: ReactionKind) => client.current?.react(kind);
  const hostMember = members.find((item) => item.host) ?? null;
  return { phase, members, reactions, react, hostMember, memberId };
}
