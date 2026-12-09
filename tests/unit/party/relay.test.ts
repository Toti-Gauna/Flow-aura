import { describe, expect, it } from "vitest";

import type { PartyServerMessage } from "@/lib/party/protocol";
import { HOST_GRACE_MS, PartyRelay, type PartySession } from "@/lib/party/relay";

let nextId = 1;

/** Una conexión de prueba: guarda lo que le manda el relay. */
function connect(relay: PartyRelay) {
  const inbox: PartyServerMessage[] = [];
  const connection = {
    id: `c${nextId++}`,
    closed: false,
    send: (message: PartyServerMessage) => inbox.push(message),
    close() {
      connection.closed = true;
    },
  };
  const session: PartySession = relay.open(connection);
  return {
    connection,
    inbox,
    send: (message: object) => session.receive(JSON.stringify(message)),
    drop: () => session.close(),
    last: <T extends PartyServerMessage["t"]>(t: T) =>
      inbox
        .filter((message): message is Extract<PartyServerMessage, { t: T }> => message.t === t)
        .at(-1),
  };
}

const member = (id: string, host = false) => ({ id, name: id, color: "#00ddb3", host });
const state = {
  slug: "distrito-neon",
  name: "Distrito Neón",
  part: "1x2",
  position: 30,
  playing: true,
};

function setup(now = { value: 1_000 }) {
  const relay = new PartyRelay({ now: () => now.value });
  const host = connect(relay);
  host.send({ t: "join", code: "123456", member: member("host-1", true) });
  return { relay, host, now };
}

describe("relay de Watch Party", () => {
  it("el anfitrión abre la sala y el invitado recibe presencia y el estado actual", () => {
    const { relay, host } = setup();
    expect(relay.roomCount).toBe(1);
    host.send({ t: "state", state });

    const guest = connect(relay);
    guest.send({ t: "join", code: "123456", member: member("guest-1") });
    expect(guest.last("state")?.state).toEqual(state);
    expect(guest.last("presence")?.members.map((item) => item.id)).toEqual(["host-1", "guest-1"]);
    expect(host.last("presence")?.members).toHaveLength(2);
  });

  it("un código que no existe, una sala llena y un código ocupado dan error", () => {
    const { relay } = setup();
    const lost = connect(relay);
    lost.send({ t: "join", code: "654321", member: member("guest-x") });
    expect(lost.last("error")?.reason).toBe("not-found");

    const other = connect(relay);
    other.send({ t: "join", code: "123456", member: member("host-2", true) });
    expect(other.last("error")?.reason).toBe("taken");

    for (let index = 0; index < 11; index++) {
      connect(relay).send({ t: "join", code: "123456", member: member(`guest-${index}`) });
    }
    const late = connect(relay);
    late.send({ t: "join", code: "123456", member: member("guest-late") });
    expect(late.last("error")?.reason).toBe("full");
  });

  it("solo el anfitrión publica el estado", () => {
    const { relay, host } = setup();
    const guest = connect(relay);
    const other = connect(relay);
    guest.send({ t: "join", code: "123456", member: member("guest-1") });
    other.send({ t: "join", code: "123456", member: member("guest-2") });

    guest.send({ t: "state", state: { ...state, position: 999 } });
    expect(other.last("state")).toBeUndefined();
    expect(host.last("state")).toBeUndefined();

    host.send({ t: "state", state });
    expect(other.last("state")?.state).toEqual(state);
    expect(guest.last("state")?.state).toEqual(state);
    // Al anfitrión no le vuelve su propio estado.
    expect(host.last("state")).toBeUndefined();
  });

  it("las reacciones llegan a todos (también a quien la manda) con tope por segundo", () => {
    const now = { value: 1_000 };
    const { relay, host } = setup(now);
    const guest = connect(relay);
    guest.send({ t: "join", code: "123456", member: member("guest-1") });

    for (let index = 0; index < 5; index++) guest.send({ t: "react", kind: "fuego" });
    expect(host.inbox.filter((message) => message.t === "react")).toHaveLength(4);
    expect(guest.inbox.filter((message) => message.t === "react")).toHaveLength(4);
    expect(guest.last("error")?.reason).toBe("slow-down");
    expect(host.last("react")).toEqual({ t: "react", from: "guest-1", kind: "fuego" });

    now.value += 1_000;
    guest.send({ t: "react", kind: "risa" });
    expect(host.last("react")?.kind).toBe("risa");
  });

  it("si el anfitrión sale, la sala termina para todos", () => {
    const { relay, host } = setup();
    const guest = connect(relay);
    guest.send({ t: "join", code: "123456", member: member("guest-1") });
    host.send({ t: "leave" });
    expect(guest.last("ended")).toEqual({ t: "ended" });
    expect(relay.roomCount).toBe(0);
  });

  it("si al anfitrión se le corta, tiene un margen para volver con la misma sala", () => {
    const now = { value: 1_000 };
    const { relay, host } = setup(now);
    const guest = connect(relay);
    guest.send({ t: "join", code: "123456", member: member("guest-1") });
    host.send({ t: "state", state });

    host.drop();
    expect(guest.last("presence")?.members.map((item) => item.id)).toEqual(["guest-1"]);
    now.value += HOST_GRACE_MS - 1;
    relay.sweep();
    expect(relay.roomCount).toBe(1);

    const back = connect(relay);
    back.send({ t: "join", code: "123456", member: member("host-1", true) });
    expect(back.last("error")).toBeUndefined();
    expect(guest.last("presence")?.members).toHaveLength(2);
    expect(guest.last("ended")).toBeUndefined();
  });

  it("si el anfitrión no vuelve a tiempo, la sala se cierra", () => {
    const now = { value: 1_000 };
    const { relay, host } = setup(now);
    const guest = connect(relay);
    guest.send({ t: "join", code: "123456", member: member("guest-1") });
    host.drop();
    now.value += HOST_GRACE_MS;
    relay.sweep();
    expect(guest.last("ended")).toEqual({ t: "ended" });
    expect(relay.roomCount).toBe(0);
  });

  it("un mensaje inválido se rechaza y el apagado cierra las conexiones", () => {
    const { relay, host } = setup();
    host.send({ t: "volar" });
    expect(host.last("error")?.reason).toBe("invalid");
    relay.shutdown();
    expect(host.connection.closed).toBe(true);
    expect(relay.roomCount).toBe(0);
  });
});
