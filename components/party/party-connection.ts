"use client";

import { resolveRealtimeUrl } from "@/lib/games/aura-flow/client/urls";
import { createLocalClient, createRelayClient, type PartyClient } from "@/lib/party/client";
import { LOCAL_PARTY } from "@/lib/party/links";

const MEMBER_KEY = "flow-aura:party-member";

/** Relay del servicio realtime o, en el sitio estático sin servicio, entre pestañas. */
export function createPartyClient(): PartyClient {
  if (LOCAL_PARTY) return createLocalClient();
  const base = resolveRealtimeUrl(process.env.NEXT_PUBLIC_REALTIME_URL, window.location);
  return createRelayClient({ url: `${base}/party` });
}

/**
 * Id de este dispositivo en las Watch Parties (por pestaña: dos pestañas son dos personas, como
 * en la demo de Aura Flow). Estable al recargar, así el anfitrión recupera su sala.
 */
export function partyMemberId(): string {
  try {
    const stored = window.sessionStorage.getItem(MEMBER_KEY);
    if (stored) return stored;
    const id = `m${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem(MEMBER_KEY, id);
    return id;
  } catch {
    return `m${Math.random().toString(36).slice(2, 12)}`;
  }
}
