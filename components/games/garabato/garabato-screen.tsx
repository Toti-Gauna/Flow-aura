"use client";

import { Check, Clock, Copy, Crown, LogOut, Pencil, Send, Users } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { AuraBackdrop } from "@/components/games/aura-flow/aura-backdrop";
import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { BASE_PATH } from "@/lib/games/aura-flow/client/demo";
import type { ChatLine, GarabatoClient, GarabatoSnapshot } from "@/lib/games/garabato/client";
import {
  DRAW_TIME_OPTIONS,
  GARABATO_MIN_PLAYERS,
  ROUND_OPTIONS,
  type GarabatoError,
  type GarabatoLanguage,
  type GarabatoPlayer,
  type GarabatoRoomView,
  type GarabatoSettings,
} from "@/lib/games/garabato/protocol";
import { defineCopy } from "@/lib/i18n/copy";
import { localizePath } from "@/lib/i18n/locales";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";

import { Board } from "./board";
import { useGarabato, useSecondsLeft } from "./use-garabato";

const NAME_KEY = "flow-aura:garabato:name";
const AVATARS = [
  "#00ddb3",
  "#ff5c8a",
  "#ffc23d",
  "#7b5cff",
  "#3da9ff",
  "#ff7a3d",
  "#8ee04a",
  "#f25cff",
];

const copy = defineCopy({
  es: {
    kicker: "Online · de 2 a 8",
    pitch: "Uno dibuja, el resto adivina escribiendo. Cuanto antes la sacás, más puntos.",
    name: "Tu nombre",
    color: "Tu color",
    colorN: (n: number) => `Color ${n}`,
    create: "Crear sala",
    or: "o entrá a una",
    code: "Código",
    join: "Entrar",
    nameInvalid: "Escribí tu nombre.",
    codeInvalid: "El código tiene 4 letras.",
    errors: {
      invalid: "Algo salió mal. Probá de nuevo.",
      "not-found": "Esa sala no existe.",
      full: "La sala está llena.",
      name: "Probá con otro nombre.",
      busy: "El servicio está ocupado. Probá en un rato.",
      "slow-down": "Más despacio.",
      "few-players": "Hacen falta al menos 2 personas.",
    } satisfies Record<GarabatoError, string>,
    offline:
      "No hay conexión con el servicio de salas. Para jugar online hace falta levantarlo (pnpm dev:all).",
    reconnecting: "Reconectando…",
    back: "Volver a Aura",
    room: "Sala",
    share: "Copiar invitación",
    copied: "¡Copiado!",
    players: "Jugadores",
    you: "vos",
    host: "Anfitrión",
    away: "sin conexión",
    settings: "Partida",
    rounds: "Rondas",
    drawTime: "Tiempo para dibujar",
    seconds: (n: number) => `${n} s`,
    language: "Palabras",
    languages: { "es-AR": "Español", en: "Inglés", "pt-BR": "Portugués" } satisfies Record<
      GarabatoLanguage,
      string
    >,
    kids: "Modo chicos (palabras fáciles)",
    start: "Empezar",
    need: "Esperando a que entre alguien más…",
    waitHost: "El anfitrión empieza la partida.",
    round: (n: number, of: number) => `Ronda ${n} de ${of}`,
    choose: "Elegí qué dibujar",
    choosing: (name: string) => `${name} está eligiendo qué dibujar…`,
    yourWord: "Dibujá",
    guessed: "¡La adivinaste!",
    wordWas: "La palabra era",
    letters: (n: number) => `${n} letras`,
    hidden: "letra oculta",
    timeLeft: (n: number) => `Quedan ${n} segundos`,
    chat: "Intentos y chat",
    guessPlaceholder: "Escribí qué es…",
    chatPlaceholder: "Escribí un mensaje…",
    send: "Enviar",
    near: (text: string) => `«${text}» está cerca`,
    correct: (name: string) => `${name} adivinó`,
    joined: (name: string) => `${name} entró`,
    left: (name: string) => `${name} salió`,
    drawer: "dibuja",
    points: (n: number) => `${n} pts`,
    final: "Resultado",
    winner: (name: string) => `¡Ganó ${name}!`,
    again: "Otra partida",
    waitAgain: "El anfitrión puede empezar otra.",
    leave: "Salir de la sala",
  },
  en: {
    kicker: "Online · 2 to 8",
    pitch: "One draws, everyone else types their guess. The sooner you get it, the more points.",
    name: "Your name",
    color: "Your color",
    colorN: (n: number) => `Color ${n}`,
    create: "Create room",
    or: "or join one",
    code: "Code",
    join: "Join",
    nameInvalid: "Type your name.",
    codeInvalid: "The code has 4 letters.",
    errors: {
      invalid: "Something went wrong. Try again.",
      "not-found": "That room doesn't exist.",
      full: "The room is full.",
      name: "Try a different name.",
      busy: "The service is busy. Try again in a moment.",
      "slow-down": "Slow down.",
      "few-players": "You need at least 2 people.",
    } satisfies Record<GarabatoError, string>,
    offline: "Can't reach the rooms service. Playing online needs it running (pnpm dev:all).",
    reconnecting: "Reconnecting…",
    back: "Back to Aura",
    room: "Room",
    share: "Copy invite",
    copied: "Copied!",
    players: "Players",
    you: "you",
    host: "Host",
    away: "offline",
    settings: "Match",
    rounds: "Rounds",
    drawTime: "Drawing time",
    seconds: (n: number) => `${n} s`,
    language: "Words",
    languages: { "es-AR": "Spanish", en: "English", "pt-BR": "Portuguese" } satisfies Record<
      GarabatoLanguage,
      string
    >,
    kids: "Kids mode (easy words)",
    start: "Start",
    need: "Waiting for someone else to join…",
    waitHost: "The host starts the match.",
    round: (n: number, of: number) => `Round ${n} of ${of}`,
    choose: "Pick what to draw",
    choosing: (name: string) => `${name} is picking what to draw…`,
    yourWord: "Draw",
    guessed: "You got it!",
    wordWas: "The word was",
    letters: (n: number) => `${n} letters`,
    hidden: "hidden letter",
    timeLeft: (n: number) => `${n} seconds left`,
    chat: "Guesses and chat",
    guessPlaceholder: "Type what it is…",
    chatPlaceholder: "Type a message…",
    send: "Send",
    near: (text: string) => `"${text}" is close`,
    correct: (name: string) => `${name} got it`,
    joined: (name: string) => `${name} joined`,
    left: (name: string) => `${name} left`,
    drawer: "drawing",
    points: (n: number) => `${n} pts`,
    final: "Results",
    winner: (name: string) => `${name} wins!`,
    again: "Play again",
    waitAgain: "The host can start another one.",
    leave: "Leave the room",
  },
});

type Texts = (typeof copy)["es"];

/** Garabato: entrada, sala de espera, partida y resultado, según la fase de la sala. */
export function GarabatoScreen() {
  const { client, state } = useGarabato();
  const { room, you } = state;
  const inRoom = client && room && you;
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <AuraBackdrop />
      {inRoom ? (
        <Room client={client} state={state} room={room} you={you} />
      ) : (
        <Entry client={client} state={state} />
      )}
    </div>
  );
}

/* ── Entrada ──────────────────────────────────────────────────────────────────────────── */

const field = cn(
  "glass-subtle min-h-14 w-full rounded-2xl px-4 text-lead font-semibold text-text-primary",
  "placeholder:font-normal placeholder:text-text-secondary/60",
);

function Entry({ client, state }: { client: GarabatoClient | null; state: GarabatoSnapshot }) {
  const locale = useLocale();
  const t = copy[locale];
  const params = useSearchParams();
  const invited = (params.get("sala") ?? "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 4);
  const [name, setName] = useState("");
  const [color, setColor] = useState(AVATARS[0]!);
  const [code, setCode] = useState(invited);
  const [problem, setProblem] = useState<string | null>(null);
  const nameId = useId();
  const codeId = useId();

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(NAME_KEY);
      // Lo guardado solo existe en el navegador; el color arranca al azar para que no choquen.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored) setName(stored);
      setColor(AVATARS[Math.floor(Math.random() * AVATARS.length)] ?? AVATARS[0]!);
    } catch {
      // Sin almacenamiento: se escribe el nombre cada vez.
    }
  }, []);

  const ready = (): string | null => {
    const trimmed = name.trim();
    if (!trimmed) {
      setProblem(t.nameInvalid);
      return null;
    }
    setProblem(null);
    try {
      window.localStorage.setItem(NAME_KEY, trimmed);
    } catch {
      // Ver arriba.
    }
    return trimmed;
  };
  const create = () => {
    const trimmed = ready();
    if (trimmed) client?.create(trimmed, color, locale === "en" ? "en" : "es-AR");
  };
  const join = (event: FormEvent) => {
    event.preventDefault();
    if (!/^[A-Z]{4}$/.test(code)) return setProblem(t.codeInvalid);
    const trimmed = ready();
    if (trimmed) client?.join(code, trimmed, color);
  };
  const offline = state.status === "reconnecting";
  const waiting = offline || !client;
  const message = problem ?? (state.error ? t.errors[state.error] : offline ? t.offline : null);

  return (
    <main id="main" className="flex flex-1 items-center justify-center px-5 py-12">
      <div className="flex w-full max-w-md flex-col gap-7">
        <header className="flex flex-col items-center gap-3 text-center">
          <p className="eyebrow">{t.kicker}</p>
          <h1 className="text-aura font-display text-display font-semibold">Garabato</h1>
          <p className="text-lead text-text-secondary">{t.pitch}</p>
        </header>
        <form
          onSubmit={join}
          noValidate
          className="glass-strong flex flex-col gap-5 rounded-3xl p-6"
        >
          <div className="flex flex-col gap-2">
            <label htmlFor={nameId} className="eyebrow">
              {t.name}
            </label>
            <input
              id={nameId}
              value={name}
              onChange={(event) => setName(event.target.value.slice(0, 16))}
              autoComplete="nickname"
              maxLength={16}
              className={field}
            />
          </div>
          <div role="radiogroup" aria-label={t.color} className="flex flex-wrap gap-2">
            {AVATARS.map((value, index) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={color === value}
                aria-label={t.colorN(index + 1)}
                onClick={() => setColor(value)}
                className={cn(
                  "size-9 rounded-full ring-1 ring-white/20 transition-transform duration-(--duration-fast) ease-(--ease-spring)",
                  color === value && "scale-110 ring-2 ring-white",
                )}
                style={{ backgroundColor: value }}
              />
            ))}
          </div>
          {invited ? null : (
            <>
              <Button type="button" size="lg" block onClick={create} disabled={waiting}>
                {t.create}
              </Button>
              <p className="text-center eyebrow">{t.or}</p>
            </>
          )}
          <div className="flex gap-3">
            <label htmlFor={codeId} className="sr-only">
              {t.code}
            </label>
            <input
              id={codeId}
              value={code}
              onChange={(event) =>
                setCode(
                  event.target.value
                    .toUpperCase()
                    .replace(/[^A-Z]/g, "")
                    .slice(0, 4),
                )
              }
              placeholder="ABCD"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className={cn(field, "min-w-0 flex-1 text-center font-display tracking-[0.3em]")}
            />
            <Button
              type="submit"
              size="lg"
              variant={invited ? "primary" : "secondary"}
              disabled={waiting}
            >
              {t.join}
            </Button>
          </div>
          {message ? (
            <p role="alert" className="text-center text-body text-danger">
              {message}
            </p>
          ) : null}
        </form>
        <Link href="/aura" className={cn(buttonVariants({ variant: "ghost" }), "self-center")}>
          {t.back}
        </Link>
      </div>
    </main>
  );
}

/* ── Sala ─────────────────────────────────────────────────────────────────────────────── */

interface RoomProps {
  client: GarabatoClient;
  state: GarabatoSnapshot;
  room: GarabatoRoomView;
  you: string;
}

function Room({ client, state, room, you }: RoomProps) {
  const t = copy[useLocale()];
  const me = room.players.find((player) => player.id === you);
  const drawer = room.players.find((player) => player.id === room.drawerId);
  const amDrawer = room.drawerId === you;
  const playing = room.phase === "choosing" || room.phase === "drawing" || room.phase === "reveal";
  useRoomSounds(state, room, you);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[100rem] flex-col gap-3 px-3 py-3 sm:px-5 sm:py-4">
      <header className="flex items-center gap-3">
        <p className="font-display text-title font-semibold">Garabato</p>
        <p className="glass-subtle rounded-full px-3 py-1 text-caption text-text-secondary">
          {t.room}{" "}
          <span
            data-testid="garabato-code"
            className="font-display font-semibold tracking-[0.2em] text-text-primary"
          >
            {room.code}
          </span>
        </p>
        {state.status !== "open" ? (
          <p role="status" className="text-caption text-warning">
            {t.reconnecting}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => client.leave()}
          aria-label={t.leave}
          className="ml-auto grid size-11 place-items-center rounded-full text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary"
        >
          <LogOut aria-hidden className="size-5" />
        </button>
      </header>

      {room.phase === "lobby" ? (
        <Lobby client={client} room={room} you={you} host={me?.host ?? false} error={state.error} />
      ) : room.phase === "final" ? (
        <Final client={client} room={room} you={you} host={me?.host ?? false} />
      ) : (
        <main
          id="main"
          className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[15rem_minmax(0,1fr)_20rem] lg:grid-rows-[auto_minmax(0,1fr)]"
        >
          <TopBar room={room} state={state} drawer={drawer} amDrawer={amDrawer} t={t} />
          <Scoreboard room={room} you={you} t={t} className="max-lg:order-3" />
          <section className="relative flex min-h-0 flex-col">
            <Board client={client} drawing={amDrawer && room.phase === "drawing"} />
            {room.phase === "choosing" ? (
              <Overlay>
                {amDrawer ? (
                  <>
                    <p className="font-display text-title font-semibold">{t.choose}</p>
                    <div className="flex flex-wrap justify-center gap-3">
                      {state.choices.map((word, index) => (
                        <Button
                          key={word}
                          size="lg"
                          variant={index === 0 ? "primary" : "secondary"}
                          onClick={() => client.send({ t: "pick", index })}
                        >
                          {word}
                        </Button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="font-display text-title font-semibold">
                    {t.choosing(drawer?.name ?? "…")}
                  </p>
                )}
              </Overlay>
            ) : room.phase === "reveal" ? (
              <Overlay>
                <p className="eyebrow">{t.wordWas}</p>
                <p className="text-aura font-display text-headline font-semibold">{room.word}</p>
                <ul className="flex flex-wrap justify-center gap-2">
                  {room.gains
                    .filter((gain) => gain.points > 0)
                    .sort((a, b) => b.points - a.points)
                    .map((gain) => {
                      const player = room.players.find((other) => other.id === gain.id);
                      return player ? (
                        <li
                          key={gain.id}
                          className="glass-subtle rounded-full px-3 py-1 text-body font-semibold"
                        >
                          {player.name} <span className="text-aura-1">+{gain.points}</span>
                        </li>
                      ) : null;
                    })}
                </ul>
              </Overlay>
            ) : null}
          </section>
          <Chat
            client={client}
            lines={state.chat}
            you={you}
            canGuess={playing && !amDrawer && !(me?.guessed ?? false) && room.phase === "drawing"}
            disabled={amDrawer && room.phase === "drawing"}
            t={t}
          />
        </main>
      )}
    </div>
  );
}

/** Sonidos de la partida: cambio de fase, aciertos (el mío suena distinto) y últimos segundos. */
function useRoomSounds(state: GarabatoSnapshot, room: GarabatoRoomView, you: string) {
  const { phase } = room;
  useEffect(() => {
    if (phase === "choosing") playSound("whoosh");
    else if (phase === "drawing") playSound("open");
    else if (phase === "reveal") playSound("close");
    else if (phase === "final") playSound("success");
  }, [phase]);
  const last = state.chat.at(-1);
  const lastKey = last?.key;
  useEffect(() => {
    if (!last) return;
    if (last.kind === "correct") playSound(last.from === you ? "success" : "coin");
    else if (last.kind === "near") playSound("select");
    else if (last.kind === "guess" && last.from !== you) playSound("tick");
    // Solo cuando llega una línea nueva.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKey]);
  const seconds = useSecondsLeft(state.endsAt);
  useEffect(() => {
    if (phase === "drawing" && seconds > 0 && seconds <= 5) playSound("tick");
  }, [phase, seconds]);
}

function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 grid animate-fade-up place-items-center rounded-2xl bg-bg/80 p-4 backdrop-blur-sm motion-reduce:animate-none">
      <div className="glass-strong flex max-w-full flex-col items-center gap-4 rounded-3xl px-6 py-6 text-center">
        {children}
      </div>
    </div>
  );
}

function TopBar({
  room,
  state,
  drawer,
  amDrawer,
  t,
}: {
  room: GarabatoRoomView;
  state: GarabatoSnapshot;
  drawer: GarabatoPlayer | undefined;
  amDrawer: boolean;
  t: Texts;
}) {
  const seconds = useSecondsLeft(state.endsAt);
  const total = room.phase === "drawing" ? room.settings.drawTime : 0;
  const letters = room.mask.filter((cell) => cell !== " ").length;
  return (
    <div className="glass-subtle flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl px-4 py-2.5 lg:col-span-3">
      <p className="text-caption text-text-secondary">
        {t.round(Math.max(1, room.round), room.settings.rounds)}
      </p>
      <div className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
        {state.word && room.phase === "drawing" ? (
          <>
            <p className="eyebrow">{amDrawer ? t.yourWord : t.guessed}</p>
            <p data-testid="garabato-word" className="font-display text-title font-semibold">
              {state.word}
            </p>
          </>
        ) : room.phase === "drawing" ? (
          <>
            <p className="eyebrow">
              {drawer?.name} {t.drawer} · {t.letters(letters)}
            </p>
            <p
              aria-label={t.letters(letters)}
              data-testid="garabato-mask"
              className="flex flex-wrap justify-center gap-1.5 font-display text-title font-semibold"
            >
              {room.mask.map((cell, index) =>
                cell === " " ? (
                  <span key={index} className="w-3" />
                ) : (
                  <span
                    key={index}
                    className="grid h-8 w-6 place-items-end justify-center border-b-2 border-white/50 leading-none"
                  >
                    {cell ?? ""}
                  </span>
                ),
              )}
            </p>
          </>
        ) : (
          <p className="font-display text-title font-semibold">Garabato</p>
        )}
      </div>
      <p
        role="timer"
        aria-label={t.timeLeft(seconds)}
        className={cn(
          "flex min-w-16 items-center justify-end gap-1.5 font-display text-title font-semibold tabular-nums",
          total > 0 && seconds <= 10 && "text-danger",
        )}
      >
        <Clock aria-hidden className="size-5 text-text-secondary" />
        {state.endsAt > 0 ? seconds : "–"}
      </p>
    </div>
  );
}

function Scoreboard({
  room,
  you,
  t,
  className,
}: {
  room: GarabatoRoomView;
  you: string;
  t: Texts;
  className?: string;
}) {
  const sorted = [...room.players].sort((a, b) => b.score - a.score);
  return (
    <aside aria-label={t.players} className={cn("min-h-0", className)}>
      <ul className="flex gap-2 overflow-auto lg:flex-col">
        {sorted.map((player, index) => (
          <li
            key={player.id}
            className={cn(
              "glass-subtle flex min-w-36 items-center gap-2.5 rounded-2xl px-3 py-2",
              player.guessed && "ring-1 ring-aura-1/70",
              !player.connected && "opacity-50",
            )}
          >
            <span className="w-4 text-caption text-text-secondary tabular-nums">{index + 1}</span>
            <Avatar player={player} />
            <p className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-body font-semibold">
                {player.name}
                {player.id === you ? (
                  <span className="font-normal text-text-secondary"> ({t.you})</span>
                ) : null}
              </span>
              <span className="text-caption text-text-secondary tabular-nums">
                {t.points(player.score)}
              </span>
            </p>
            {player.id === room.drawerId ? (
              <Pencil aria-label={t.drawer} className="size-4 text-aura-1" />
            ) : player.guessed ? (
              <Check aria-hidden className="size-4 text-aura-1" />
            ) : null}
          </li>
        ))}
      </ul>
    </aside>
  );
}

function Avatar({ player, className }: { player: GarabatoPlayer; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full text-caption font-bold text-bg",
        className,
      )}
      style={{ backgroundColor: player.color }}
    >
      {player.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Chat({
  client,
  lines,
  you,
  canGuess,
  disabled,
  t,
}: {
  client: GarabatoClient;
  lines: readonly ChatLine[];
  you: string;
  canGuess: boolean;
  disabled: boolean;
  t: Texts;
}) {
  const [text, setText] = useState("");
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lines]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    client.send({ t: "guess", text: trimmed.slice(0, 40) });
    setText("");
  };
  return (
    <section
      aria-label={t.chat}
      className="glass-subtle flex min-h-48 flex-col overflow-hidden rounded-2xl max-lg:order-2 lg:min-h-0"
    >
      <ol
        ref={listRef}
        aria-live="polite"
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-3 text-body max-lg:max-h-40"
      >
        {lines.map((line) => (
          <li
            key={line.key}
            className={cn(
              "animate-fade-up rounded-lg px-2 py-0.5 motion-reduce:animate-none",
              line.kind === "correct" && "bg-aura-1/15 font-semibold text-aura-1",
              line.kind === "near" && "bg-warning/15 text-warning",
              (line.kind === "joined" || line.kind === "left") && "text-text-secondary",
            )}
          >
            {line.kind === "guess" ? (
              <>
                <span className="font-semibold">{line.from === you ? t.you : line.name}:</span>{" "}
                {line.text}
              </>
            ) : line.kind === "near" ? (
              t.near(line.text)
            ) : line.kind === "correct" ? (
              t.correct(line.name)
            ) : line.kind === "joined" ? (
              t.joined(line.name)
            ) : (
              t.left(line.name)
            )}
          </li>
        ))}
      </ol>
      <form onSubmit={submit} className="flex gap-2 border-t border-white/10 p-2">
        <label className="sr-only" htmlFor="garabato-guess">
          {canGuess ? t.guessPlaceholder : t.chatPlaceholder}
        </label>
        <input
          id="garabato-guess"
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, 40))}
          placeholder={canGuess ? t.guessPlaceholder : t.chatPlaceholder}
          disabled={disabled}
          autoComplete="off"
          enterKeyHint="send"
          className="min-h-11 min-w-0 flex-1 rounded-full bg-white/8 px-4 text-body text-text-primary placeholder:text-text-secondary/70 disabled:opacity-40"
        />
        <button
          type="submit"
          aria-label={t.send}
          disabled={disabled}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-aura text-bg transition-transform duration-(--duration-fast) ease-(--ease-spring) active:scale-90 disabled:opacity-40"
        >
          <Send aria-hidden className="size-5" />
        </button>
      </form>
    </section>
  );
}

/* ── Sala de espera ───────────────────────────────────────────────────────────────────── */

function Lobby({
  client,
  room,
  you,
  host,
  error,
}: {
  client: GarabatoClient;
  room: GarabatoRoomView;
  you: string;
  host: boolean;
  error: GarabatoError | null;
}) {
  const locale = useLocale();
  const t = copy[locale];
  const [copied, setCopied] = useState(false);
  const enough = room.players.filter((player) => player.connected).length >= GARABATO_MIN_PLAYERS;
  const change = (patch: Partial<GarabatoSettings>) =>
    client.send({ t: "settings", settings: { ...room.settings, ...patch } });
  const share = async () => {
    const url = `${window.location.origin}${BASE_PATH}${localizePath(`/games/garabato?sala=${room.code}`, locale)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Sin permiso de portapapeles: el código está a la vista.
    }
  };

  return (
    <main id="main" className="flex flex-1 items-center justify-center py-6">
      <div className="grid w-full max-w-4xl gap-5 md:grid-cols-2">
        <section className="glass-strong flex flex-col items-center gap-4 rounded-3xl p-7 text-center">
          <p className="eyebrow">{t.room}</p>
          <p className="text-aura font-display text-display font-semibold tracking-[0.18em]">
            {room.code}
          </p>
          <Button variant="secondary" onClick={share}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? t.copied : t.share}
          </Button>
          <h2 className="mt-3 flex items-center gap-2 eyebrow">
            <Users aria-hidden className="size-4" />
            {t.players} · {room.players.length}/8
          </h2>
          <ul className="flex flex-wrap justify-center gap-2">
            {room.players.map((player) => (
              <li
                key={player.id}
                className={cn(
                  "glass-subtle flex items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 text-body font-semibold",
                  !player.connected && "opacity-50",
                )}
              >
                <Avatar player={player} />
                {player.name}
                {player.id === you ? (
                  <span className="font-normal text-text-secondary">({t.you})</span>
                ) : null}
                {player.host ? <Crown aria-label={t.host} className="size-4 text-warning" /> : null}
              </li>
            ))}
          </ul>
        </section>
        <section className="glass-strong flex flex-col gap-5 rounded-3xl p-7">
          <h2 className="eyebrow">{t.settings}</h2>
          <fieldset disabled={!host} className="flex flex-col gap-4 disabled:opacity-70">
            <Choice
              label={t.rounds}
              options={ROUND_OPTIONS.map((value) => ({ value, label: String(value) }))}
              value={room.settings.rounds}
              onChange={(rounds) => change({ rounds })}
            />
            <Choice
              label={t.drawTime}
              options={DRAW_TIME_OPTIONS.map((value) => ({ value, label: t.seconds(value) }))}
              value={room.settings.drawTime}
              onChange={(drawTime) => change({ drawTime })}
            />
            <Choice
              label={t.language}
              options={(["es-AR", "en", "pt-BR"] as const).map((value) => ({
                value,
                label: t.languages[value],
              }))}
              value={room.settings.language}
              onChange={(language) => change({ language })}
            />
            <label className="flex items-center gap-3 text-body">
              <input
                type="checkbox"
                checked={room.settings.kids}
                onChange={(event) => change({ kids: event.target.checked })}
                className="size-5 accent-(--aura-1)"
              />
              {t.kids}
            </label>
          </fieldset>
          <div className="mt-auto flex flex-col gap-2">
            {host ? (
              <Button
                size="lg"
                block
                disabled={!enough}
                onClick={() => client.send({ t: "start" })}
              >
                {t.start}
              </Button>
            ) : null}
            <p role="status" className="text-center text-body text-text-secondary">
              {error === "few-players" || !enough ? t.need : host ? "" : t.waitHost}
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange(value: T): void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-2">
      <p className="text-caption text-text-secondary">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              "min-h-10 rounded-full px-4 text-body font-semibold transition-[background-color,color,transform] duration-(--duration-fast) ease-(--ease-spring) active:scale-95",
              option.value === value
                ? "bg-aura text-bg"
                : "glass-subtle text-text-secondary hover:text-text-primary",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Resultado ────────────────────────────────────────────────────────────────────────── */

function Final({
  client,
  room,
  you,
  host,
}: {
  client: GarabatoClient;
  room: GarabatoRoomView;
  you: string;
  host: boolean;
}) {
  const t = copy[useLocale()];
  const sorted = [...room.players].sort((a, b) => b.score - a.score);
  const winner = sorted[0];
  return (
    <main id="main" className="flex flex-1 items-center justify-center py-6">
      <section className="glass-strong flex w-full max-w-lg flex-col items-center gap-5 rounded-3xl p-8 text-center">
        <p className="eyebrow">{t.final}</p>
        {winner ? (
          <h2 className="text-aura font-display text-headline font-semibold">
            {t.winner(winner.name)}
          </h2>
        ) : null}
        <ol className="flex w-full flex-col gap-2">
          {sorted.map((player, index) => (
            <li
              key={player.id}
              className={cn(
                "glass-subtle flex animate-fade-up items-center gap-3 rounded-2xl px-4 py-2.5 text-left motion-reduce:animate-none",
                index === 0 && "ring-1 ring-warning/70",
              )}
              style={{ animationDelay: `${index * 80}ms` }}
            >
              <span className="w-5 font-display text-title font-semibold tabular-nums">
                {index + 1}
              </span>
              <Avatar player={player} />
              <span className="min-w-0 flex-1 truncate text-body font-semibold">
                {player.name}
                {player.id === you ? (
                  <span className="font-normal text-text-secondary"> ({t.you})</span>
                ) : null}
              </span>
              <span className="font-display text-title font-semibold tabular-nums">
                {player.score}
              </span>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap justify-center gap-3">
          {host ? (
            <Button size="lg" onClick={() => client.send({ t: "again" })}>
              {t.again}
            </Button>
          ) : (
            <p className="text-body text-text-secondary">{t.waitAgain}</p>
          )}
          <Link href="/aura" className={buttonVariants({ variant: "ghost", size: "lg" })}>
            {t.back}
          </Link>
        </div>
      </section>
    </main>
  );
}
