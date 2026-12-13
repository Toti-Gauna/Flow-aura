import type { GameKind } from "@/lib/games/registry";
import { defineCopy } from "@/lib/i18n/copy";

/** Textos del hub de juegos (`/aura`). */
export const hubCopy = defineCopy({
  es: {
    eyebrow: "Aura · Juegos",
    title: "Jugá en familia",
    lead: "Con el celular, con el cuerpo, online o de a uno: elegí un juego y dale.",
    featured: "Destacado",
    play: "Jugar",
    playLabel: (name: string) => `Jugar ${name}`,
    players: (players: string) =>
      players === "1" ? "1 jugador" : `${players.replace("–", " a ")} jugadores`,
    families: "Familias de juegos",
    count: (count: number) => (count === 1 ? "1 juego" : `${count} juegos`),
    kinds: {
      phones: {
        heading: "Con los celulares de control",
        text: "La pantalla grande es el tablero y cada celular, un control.",
        badge: "Celulares",
      },
      motion: {
        heading: "Con el sensor de movimiento",
        text: "Se juega con el cuerpo frente a la cámara.",
        badge: "Movimiento",
      },
      online: {
        heading: "Online",
        text: "Cada persona en su pantalla, en una sala con código.",
        badge: "Online",
      },
      solo: {
        heading: "De a uno",
        text: "Para jugar solo, con control, teclado, mouse o el dedo.",
        badge: "De a uno",
      },
    } satisfies Record<GameKind, { heading: string; text: string; badge: string }>,
  },
  en: {
    eyebrow: "Aura · Games",
    title: "Play together",
    lead: "With your phone, your body, online or solo: pick a game and go.",
    featured: "Featured",
    play: "Play",
    playLabel: (name: string) => `Play ${name}`,
    players: (players: string) =>
      players === "1" ? "1 player" : `${players.replace("–", " to ")} players`,
    families: "Game families",
    count: (count: number) => (count === 1 ? "1 game" : `${count} games`),
    kinds: {
      phones: {
        heading: "With phones as controllers",
        text: "The big screen is the board and every phone is a controller.",
        badge: "Phones",
      },
      motion: {
        heading: "With the motion sensor",
        text: "You play with your body in front of the camera.",
        badge: "Motion",
      },
      online: {
        heading: "Online",
        text: "Everyone on their own screen, in a room with a code.",
        badge: "Online",
      },
      solo: {
        heading: "Solo",
        text: "Play on your own with a remote, keyboard, mouse or finger.",
        badge: "Solo",
      },
    } satisfies Record<GameKind, { heading: string; text: string; badge: string }>,
  },
});
