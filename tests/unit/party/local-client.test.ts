import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createLocalClient,
  LOCAL_FIND_MS,
  LOCAL_HELLO_MS,
  LOCAL_TIMEOUT_MS,
  type PartyClient,
} from "@/lib/party/client";
import type { PartyServerMessage } from "@/lib/party/protocol";

/** Un "navegador" de prueba: los canales con el mismo nombre se hablan (sin eco propio). */
function createBus() {
  const channels = new Set<{ name: string; channel: BroadcastChannel }>();
  return (name: string): BroadcastChannel => {
    const channel = {
      onmessage: null as ((event: MessageEvent) => void) | null,
      postMessage(data: unknown) {
        const copy = JSON.parse(JSON.stringify(data)) as unknown;
        for (const other of channels) {
          if (other.name === name && other.channel !== (channel as unknown)) {
            queueMicrotask(() => other.channel.onmessage?.({ data: copy } as MessageEvent));
          }
        }
      },
      close() {
        for (const entry of channels)
          if (entry.channel === (channel as unknown)) channels.delete(entry);
      },
    } as unknown as BroadcastChannel;
    channels.add({ name, channel });
    return channel;
  };
}

function client(createChannel: (name: string) => BroadcastChannel) {
  const party = createLocalClient({ createChannel, now: Date.now });
  const inbox: PartyServerMessage[] = [];
  party.onMessage((message) => inbox.push(message));
  const last = <T extends PartyServerMessage["t"]>(t: T) =>
    inbox
      .filter((message): message is Extract<PartyServerMessage, { t: T }> => message.t === t)
      .at(-1);
  return { party, inbox, last };
}

const member = (id: string, host = false) => ({ id, name: id, color: "#00ddb3", host });
const state = {
  slug: "distrito-neon",
  name: "Distrito Neón",
  part: "",
  position: 12,
  playing: true,
};

describe("Watch Party local (entre pestañas)", () => {
  let parties: PartyClient[] = [];
  beforeEach(() => {
    vi.useFakeTimers();
    parties = [];
  });
  afterEach(() => {
    for (const party of parties) party.leave();
    vi.useRealTimers();
  });

  const open = (bus: ReturnType<typeof createBus>) => {
    const created = client(bus);
    parties.push(created.party);
    return created;
  };

  it("el invitado ve al anfitrión enseguida y recibe el estado al llegar", async () => {
    const bus = createBus();
    const host = open(bus);
    host.party.join("123456", member("host-1", true));
    host.party.publish(state);

    const guest = open(bus);
    guest.party.join("123456", member("guest-1"));
    await vi.advanceTimersByTimeAsync(10);

    expect(guest.last("state")?.state).toEqual(state);
    expect(guest.last("presence")?.members.map((item) => item.id)).toEqual(["host-1", "guest-1"]);
    expect(host.last("presence")?.members).toHaveLength(2);

    await vi.advanceTimersByTimeAsync(LOCAL_FIND_MS);
    expect(guest.last("error")).toBeUndefined();
  });

  it("sin anfitrión, la sala no existe", async () => {
    const guest = open(createBus());
    guest.party.join("999999", member("guest-1"));
    await vi.advanceTimersByTimeAsync(LOCAL_FIND_MS);
    expect(guest.last("error")).toEqual({ t: "error", reason: "not-found" });
  });

  it("las reacciones llegan a todos, incluida la pestaña que la manda", async () => {
    const bus = createBus();
    const host = open(bus);
    const guest = open(bus);
    host.party.join("123456", member("host-1", true));
    guest.party.join("123456", member("guest-1"));
    guest.party.react("amor");
    await vi.advanceTimersByTimeAsync(10);
    expect(host.last("react")).toEqual({ t: "react", from: "guest-1", kind: "amor" });
    expect(guest.last("react")).toEqual({ t: "react", from: "guest-1", kind: "amor" });
  });

  it("si el anfitrión cierra la sala o desaparece, la Watch Party termina", async () => {
    const bus = createBus();
    const host = open(bus);
    const guest = open(bus);
    host.party.join("123456", member("host-1", true));
    guest.party.join("123456", member("guest-1"));
    await vi.advanceTimersByTimeAsync(10);
    host.party.leave();
    await vi.advanceTimersByTimeAsync(10);
    expect(guest.last("ended")).toEqual({ t: "ended" });
  });

  it("si la pestaña del anfitrión se cierra de golpe (deja de saludar), también termina", async () => {
    const bus = createBus();
    let muted = false;
    const host = open((name) => {
      const channel = bus(name);
      const post = channel.postMessage.bind(channel);
      channel.postMessage = (data: unknown) => {
        if (!muted) post(data);
      };
      return channel;
    });
    const guest = open(bus);
    host.party.join("123456", member("host-1", true));
    guest.party.join("123456", member("guest-1"));
    await vi.advanceTimersByTimeAsync(10);
    expect(guest.last("presence")?.members).toHaveLength(2);

    muted = true;
    await vi.advanceTimersByTimeAsync(LOCAL_HELLO_MS);
    expect(guest.last("ended")).toBeUndefined();
    await vi.advanceTimersByTimeAsync(LOCAL_TIMEOUT_MS + LOCAL_HELLO_MS);
    expect(guest.last("ended")).toEqual({ t: "ended" });
    expect(guest.last("presence")?.members.map((item) => item.id)).toEqual(["guest-1"]);
  });

  it("un invitado que se va sale de la presencia del resto", async () => {
    const bus = createBus();
    const host = open(bus);
    const guest = open(bus);
    host.party.join("123456", member("host-1", true));
    guest.party.join("123456", member("guest-1"));
    await vi.advanceTimersByTimeAsync(10);
    expect(host.last("presence")?.members).toHaveLength(2);
    guest.party.leave();
    await vi.advanceTimersByTimeAsync(10);
    expect(host.last("presence")?.members.map((item) => item.id)).toEqual(["host-1"]);
    expect(LOCAL_TIMEOUT_MS).toBeGreaterThan(LOCAL_HELLO_MS * 2);
  });
});
