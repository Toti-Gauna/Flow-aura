"use client";

import { LogOut, Tv } from "lucide-react";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { AuraBackdrop } from "@/components/games/aura-flow/aura-backdrop";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { findGame } from "@/lib/games/registry";
import { SALA_NAME_MAX, type SalaError } from "@/lib/games/sala/protocol";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { CONTROLLERS } from "./controllers";
import { useSalaSeat, type SalaSeat } from "./use-sala";

const NAME_KEY = "flow-aura:sala:name";
const LAST_KEY = "flow-aura:sala:last";

const copy = defineCopy({
  es: {
    eyebrow: "Aura · control",
    title: "Entrá a la sala",
    intro: "Tu celular es el control. Escribí el código que ves en la pantalla grande.",
    code: "Código de sala",
    name: "Tu nombre",
    join: "Entrar",
    codeInvalid: "El código tiene 4 letras.",
    nameInvalid: "Escribí tu nombre.",
    errors: {
      "not-found": "Esa sala no existe. Fijate el código en la pantalla.",
      full: "La sala está llena.",
      name: "Probá con otro nombre.",
      busy: "El servicio está ocupado. Probá de nuevo en un rato.",
      invalid: "Algo salió mal. Probá de nuevo.",
      "slow-down": "Más despacio.",
    } satisfies Record<SalaError, string>,
    ended: "La sala se cerró.",
    reconnecting: "Reconectando…",
    look: "Mirá la pantalla grande",
    lookText: "Ya estás adentro. La partida empieza desde la tele.",
    hostAway: "La pantalla grande se desconectó. Esperando que vuelva…",
    leave: "Salir de la sala",
    unknown: "Este juego todavía no tiene control para el celular.",
  },
  en: {
    eyebrow: "Aura · controller",
    title: "Join the room",
    intro: "Your phone is the controller. Type the code you see on the big screen.",
    code: "Room code",
    name: "Your name",
    join: "Join",
    codeInvalid: "The code has 4 letters.",
    nameInvalid: "Type your name.",
    errors: {
      "not-found": "That room doesn't exist. Check the code on the screen.",
      full: "The room is full.",
      name: "Try a different name.",
      busy: "The service is busy. Try again in a moment.",
      invalid: "Something went wrong. Try again.",
      "slow-down": "Slow down.",
    } satisfies Record<SalaError, string>,
    ended: "The room was closed.",
    reconnecting: "Reconnecting…",
    look: "Look at the big screen",
    lookText: "You're in. The game starts from the TV.",
    hostAway: "The big screen disconnected. Waiting for it to come back…",
    leave: "Leave the room",
    unknown: "This game doesn't have a phone controller yet.",
  },
});

/** `/c?sala=CODE`: el celular entra a la sala y se vuelve el control del juego en curso. */
export function ControllerScreen() {
  const params = useSearchParams();
  const sala = useSalaSeat();
  const t = copy[useLocale()];
  const fromLink = (params.get("sala") ?? "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 4);

  if (!sala.you || !sala.room) {
    return (
      <Shell>
        <JoinForm sala={sala} initialCode={fromLink} />
      </Shell>
    );
  }
  const Controller = CONTROLLERS[sala.room.game];
  return (
    <Shell sala={sala}>
      {!sala.room.host ? (
        <Notice icon={<Tv aria-hidden className="size-10 text-warning" />} title={t.hostAway} />
      ) : sala.shared === undefined ? (
        <Notice
          icon={<Tv aria-hidden className="size-10 text-aura-1" />}
          title={t.look}
          text={t.lookText}
        />
      ) : Controller ? (
        // El control se baja a pedido: sin este límite, la espera subía hasta el Suspense de la
        // página, que escondía toda la pantalla y cortaba la conexión con la sala (el celular
        // volvía al formulario de entrada).
        <Suspense fallback={null}>
          <Controller sala={sala} />
        </Suspense>
      ) : (
        <Notice title={t.unknown} />
      )}
    </Shell>
  );
}

export function ControllerFallback() {
  return <Shell>{null}</Shell>;
}

function Shell({ sala, children }: { sala?: SalaSeat; children: ReactNode }) {
  const locale = useLocale();
  const t = copy[locale];
  const game = sala?.room ? findGame(sala.room.game) : undefined;
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <AuraBackdrop />
      {sala?.me ? (
        <header className="flex items-center gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-full text-body font-bold text-bg"
            style={{ backgroundColor: sala.me.color }}
          >
            {sala.me.name.slice(0, 1).toUpperCase()}
          </span>
          <p className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-body font-semibold">{sala.me.name}</span>
            <span className="truncate text-caption text-text-secondary">
              {game ? game.name[locale] : "Aura"} · {sala.room?.code}
            </span>
          </p>
          {sala.status !== "open" ? (
            <span role="status" className="text-caption text-warning">
              {t.reconnecting}
            </span>
          ) : null}
          <button
            type="button"
            onClick={sala.leave}
            aria-label={t.leave}
            className="grid size-11 place-items-center rounded-full text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary"
          >
            <LogOut aria-hidden className="size-5" />
          </button>
        </header>
      ) : null}
      <main
        id="main"
        className="flex flex-1 flex-col items-center justify-center px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {children}
      </main>
    </div>
  );
}

function Notice({ icon, title, text }: { icon?: ReactNode; title: string; text?: string }) {
  return (
    <div role="status" className="flex max-w-xs flex-col items-center gap-3 text-center">
      {icon}
      <p className="font-display text-title font-semibold">{title}</p>
      {text ? <p className="text-body text-text-secondary">{text}</p> : null}
    </div>
  );
}

const field = cn(
  "glass-subtle min-h-14 w-full rounded-2xl px-4 text-center text-lead font-semibold text-text-primary",
  "placeholder:font-normal placeholder:text-text-secondary/60",
);

function JoinForm({ sala, initialCode }: { sala: SalaSeat; initialCode: string }) {
  const t = copy[useLocale()];
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const codeId = useId();
  const nameId = useId();
  const errorId = useId();

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(NAME_KEY);
      // El nombre guardado solo existe en el navegador.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored) setName(stored);
    } catch {
      // Sin almacenamiento: se escribe el nombre cada vez.
    }
  }, []);

  // Tras recargar la página: si este celular ya tenía su lugar en la sala del link (queda el
  // token guardado), vuelve a entrar solo, con el mismo nombre.
  const rejoined = useRef(false);
  const { status, join } = sala;
  useEffect(() => {
    if (rejoined.current || status !== "open") return;
    rejoined.current = true;
    try {
      // El código sale del link o, si se escribió a mano, de lo último que usó esta pestaña.
      const last = initialCode || (window.sessionStorage.getItem(LAST_KEY) ?? "");
      if (!/^[A-Z]{4}$/.test(last)) return;
      const stored = window.localStorage.getItem(NAME_KEY);
      const seat = window.localStorage.getItem(`flow-aura:sala:player:${last}`);
      if (stored && seat) join(last, stored);
    } catch {
      // Sin almacenamiento: entra a mano.
    }
  }, [status, join, initialCode]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!/^[A-Z]{4}$/.test(code)) return setProblem(t.codeInvalid);
    if (!trimmed) return setProblem(t.nameInvalid);
    setProblem(null);
    try {
      window.localStorage.setItem(NAME_KEY, trimmed);
      window.sessionStorage.setItem(LAST_KEY, code);
    } catch {
      // Ver arriba.
    }
    sala.join(code, trimmed);
  };
  const message = problem ?? (sala.error ? t.errors[sala.error] : sala.ended ? t.ended : null);

  return (
    <form onSubmit={submit} noValidate className="flex w-full max-w-sm flex-col gap-5">
      <header className="flex flex-col gap-2 text-center">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 className="font-display text-title font-semibold">{t.title}</h1>
        <p className="text-body text-text-secondary">{t.intro}</p>
      </header>
      <div className="flex flex-col gap-3">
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
          // Con `name`, un "Entrar" antes de hidratar (envío nativo) conserva el código.
          name="sala"
          placeholder="ABCD"
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={message ? errorId : undefined}
          className={cn(field, "font-display text-headline tracking-[0.3em]")}
        />
        <label htmlFor={nameId} className="sr-only">
          {t.name}
        </label>
        <input
          id={nameId}
          value={name}
          onChange={(event) => setName(event.target.value.slice(0, SALA_NAME_MAX))}
          placeholder={t.name}
          autoComplete="nickname"
          maxLength={SALA_NAME_MAX}
          className={field}
        />
      </div>
      {message ? (
        <p id={errorId} role="alert" className="text-center text-body text-danger">
          {message}
        </p>
      ) : null}
      <Button type="submit" size="lg" block>
        {t.join}
      </Button>
    </form>
  );
}
