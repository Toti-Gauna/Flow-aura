import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { router } = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/home",
  useSearchParams: () => new URLSearchParams(),
}));

import { LocaleProvider } from "@/components/i18n/locale-provider";
import { UIProvider } from "@/components/ui/provider";
import { VoiceControl } from "@/components/voice/voice-control";
import type { Locale } from "@/lib/i18n/locales";
import { loadVoicePrefs, resetVoicePrefsCache, saveVoicePrefs } from "@/lib/voice";

import { FakeRecognition, installFakeSpeech, removeFakeSpeech } from "./fake-speech";

function renderVoice(ui: ReactElement = <VoiceControl />, locale: Locale = "es") {
  return render(ui, {
    wrapper: ({ children }) => (
      <LocaleProvider locale={locale}>
        <UIProvider reducedMotion="always">{children}</UIProvider>
      </LocaleProvider>
    ),
  });
}

const toggle = () =>
  screen.getByRole("button", { name: /^(Voz|Apagar voz|Voice|Turn off voice)$/ });
const hud = () => document.querySelector<HTMLElement>("[data-voice-hud]");
const status = () => screen.getByRole("status", { name: /Comandos de voz|Voice commands/ });

async function listen(): Promise<FakeRecognition> {
  await userEvent.click(toggle());
  await waitFor(() => expect(toggle()).toHaveAttribute("aria-pressed", "true"));
  return FakeRecognition.current;
}

function say(text: string, final = true): void {
  act(() => FakeRecognition.current.say(text, final));
}

/** Un player con un `<video>` que el test maneja (jsdom no reproduce). */
function mountPlayer(playing: boolean) {
  const root = document.createElement("div");
  root.setAttribute("data-player", "");
  const video = document.createElement("video");
  const state = { paused: !playing };
  Object.defineProperty(video, "paused", { get: () => state.paused });
  video.pause = vi.fn(() => {
    state.paused = true;
  });
  video.play = vi.fn(() => {
    state.paused = false;
    return Promise.resolve();
  });
  Object.defineProperty(video, "duration", { value: 600 });
  root.append(video);
  document.body.append(root);
  return { root, video };
}

/** `useRouter` de la app marca cada navegación para la transición entre pantallas. */
const ROUTE = { transitionTypes: ["route"] };

describe("<VoiceControl>", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetVoicePrefsCache();
    installFakeSpeech();
    Object.values(router).forEach((mock) => mock.mockClear());
  });

  afterEach(() => {
    removeFakeSpeech();
    document.querySelectorAll("[data-player]").forEach((node) => node.remove());
  });

  it("sin reconocimiento de voz en el navegador no muestra nada", () => {
    removeFakeSpeech();
    renderVoice();
    expect(document.querySelector("[data-voice-toggle]")).toBeNull();
    expect(screen.queryByRole("button", { name: "Voz" })).not.toBeInTheDocument();
    expect(hud()).toBeNull();
  });

  it("el botón prende el micrófono en el idioma de la app y abre el HUD", async () => {
    renderVoice();
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(toggle()).toHaveTextContent("Voz");
    expect(hud()).toBeNull();

    const recognition = await listen();
    expect(recognition).toMatchObject({ lang: "es-AR", continuous: true, interimResults: true });
    expect(toggle()).toHaveTextContent("Apagar voz");
    expect(loadVoicePrefs().enabled).toBe(true);

    // El HUD vive en el body, los gestos lo saltean y no toma el foco.
    expect(hud()?.parentElement).toBe(document.body);
    expect(hud()).toHaveAttribute("data-gesture-ui");
    expect(status()).toHaveAttribute("aria-live", "polite");
    expect(status()).toHaveTextContent("Te escucho");
    expect(hud()).not.toContainElement(document.activeElement as HTMLElement);
  });

  it("muestra lo que se va oyendo y ejecuta la frase final", async () => {
    renderVoice();
    await listen();
    say("ir a en vi", false);
    expect(status()).toHaveTextContent("«ir a en vi»");
    expect(router.push).not.toHaveBeenCalled();

    say("ir a en vivo");
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/live", ROUTE);
    expect(status()).toHaveAttribute("data-result", "ok");
    expect(status()).toHaveTextContent("Ir a En vivo");
    expect(status()).toHaveTextContent("«ir a en vivo»");
  });

  it("buscar lleva a la búsqueda con el texto y volver vuelve", async () => {
    renderVoice();
    await listen();
    say("Buscá películas de terror.");
    expect(router.push).toHaveBeenLastCalledWith("/search?q=pel%C3%ADculas%20de%20terror", ROUTE);
    expect(status()).toHaveTextContent("Buscar «películas de terror»");
    say("volver");
    expect(router.back).toHaveBeenCalledOnce();
  });

  it("en inglés escucha en-US y navega bajo /en", async () => {
    renderVoice(<VoiceControl />, "en");
    const recognition = await listen();
    expect(recognition.lang).toBe("en-US");
    expect(status()).toHaveTextContent("Listening");
    say("Go to search.");
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/en/search", ROUTE);
    expect(status()).toHaveTextContent("Go to Search");
  });

  it("lo que no entiende lo dice con calma, y se borra solo", async () => {
    renderVoice();
    await listen();
    say("qué lindo día");
    expect(status()).toHaveAttribute("data-result", "miss");
    expect(status()).toHaveTextContent("No entendí «qué lindo día»");
    expect(status()).toHaveTextContent("Decí «ayuda»");
    expect(router.push).not.toHaveBeenCalled();
    // A los 4 s vuelve a "Te escucho" (con el reloj de verdad: motion no anda con uno falso).
    await waitFor(() => expect(status()).toHaveAttribute("data-result", "idle"), {
      timeout: 6000,
    });
    expect(status()).toHaveTextContent("Te escucho");
  }, 10_000);

  it("con un video sonando pide «Aura» antes de la orden", async () => {
    const { video } = mountPlayer(true);
    renderVoice();
    await listen();
    await waitFor(() => expect(status()).toHaveTextContent("decí «Aura» antes"));

    say("pausá");
    expect(video.pause).not.toHaveBeenCalled();
    expect(status()).toHaveAttribute("data-result", "wake");
    expect(status()).toHaveTextContent("Decí «Aura» antes de la orden");

    // Lo que dice el programa y no es una orden no molesta.
    say("y entonces ella dijo que no");
    expect(status()).toHaveAttribute("data-result", "wake");

    say("Aura, pausá");
    expect(video.pause).toHaveBeenCalledOnce();
    expect(status()).toHaveTextContent("Pausar");

    // En pausa ya no hay audio que confunda: sin «Aura» alcanza.
    say("play");
    expect(video.play).toHaveBeenCalledOnce();
  });

  it("«Aura» sola deja la próxima frase habilitada", async () => {
    const { video } = mountPlayer(true);
    renderVoice();
    await listen();
    say("aura");
    expect(status()).toHaveAttribute("data-result", "armed");
    expect(status()).toHaveTextContent("Te escucho, decí la orden");
    say("pausá");
    expect(video.pause).toHaveBeenCalledOnce();
  });

  it("la preferencia «nunca» no pide «Aura» ni con un video sonando", async () => {
    saveVoicePrefs({ wakeWord: "never" });
    const { video } = mountPlayer(true);
    renderVoice();
    await listen();
    say("pausá");
    expect(video.pause).toHaveBeenCalledOnce();
  });

  it("los comandos del player: saltar, volumen y silencio sobre el <video>", async () => {
    const { video } = mountPlayer(false);
    video.currentTime = 100;
    video.volume = 0.5;
    renderVoice();
    await listen();
    say("adelantá 30 segundos");
    expect(video.currentTime).toBe(130);
    expect(status()).toHaveTextContent("Adelantar 30 s");
    say("volvé un minuto y medio");
    expect(video.currentTime).toBe(40);
    expect(status()).toHaveTextContent("Retroceder 1 min 30 s");
    say("subí el volumen");
    expect(video.volume).toBeCloseTo(0.6);
    say("silencio");
    expect(video.muted).toBe(true);
    say("activar sonido");
    expect(video.muted).toBe(false);
  });

  it("un comando del player sin player lo avisa", async () => {
    renderVoice();
    await listen();
    say("pausa");
    expect(status()).toHaveAttribute("data-result", "fail");
    expect(status()).toHaveTextContent("No hay un video en pantalla");
  });

  it("«ayuda» abre la lista de comandos y «cerrar» la cierra", async () => {
    renderVoice();
    await listen();
    say("ayuda");
    const help = await screen.findByRole("dialog", { name: "Qué podés decir" });
    expect(help).toHaveTextContent("En el player");
    expect(help).toHaveTextContent("puede mandar el audio a su servicio de voz");
    say("cerrar");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.back).not.toHaveBeenCalled();
  });

  it("«dejá de escuchar» apaga el micrófono y lo recuerda", async () => {
    renderVoice();
    const recognition = await listen();
    say("dejá de escuchar");
    expect(recognition.aborted).toBe(true);
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(hud()).toBeNull();
    expect(loadVoicePrefs().enabled).toBe(false);
  });

  it("si quedó prendida la última vez, se prende sola al entrar", async () => {
    saveVoicePrefs({ enabled: true });
    renderVoice();
    await waitFor(() => expect(toggle()).toHaveAttribute("aria-pressed", "true"));
    expect(FakeRecognition.current.started).toBe(true);
  });

  it("sin permiso para el micrófono: avisa, se apaga y no insiste", async () => {
    renderVoice();
    const recognition = await listen();
    act(() => recognition.fail("not-allowed"));
    expect(await screen.findByText("Sin permiso para el micrófono")).toBeInTheDocument();
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(loadVoicePrefs().enabled).toBe(false);
  });

  it("la tecla V prende y apaga, salvo mientras se escribe", async () => {
    renderVoice(
      <>
        <input aria-label="Buscar" />
        <VoiceControl />
      </>,
    );
    await userEvent.keyboard("v");
    await waitFor(() => expect(toggle()).toHaveAttribute("aria-pressed", "true"));
    await userEvent.keyboard("V");
    await waitFor(() => expect(toggle()).toHaveAttribute("aria-pressed", "false"));

    await userEvent.type(screen.getByRole("textbox", { name: "Buscar" }), "vivo");
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
  });

  it("con dos controles montados (shell y player) hay un solo micrófono y un solo HUD", async () => {
    saveVoicePrefs({ enabled: true });
    renderVoice(
      <>
        <VoiceControl />
        <VoiceControl standalone />
      </>,
    );
    await waitFor(() =>
      expect(document.querySelectorAll("[data-voice-toggle][aria-pressed='true']")).toHaveLength(1),
    );
    expect(FakeRecognition.instances.filter((one) => one.started && !one.aborted)).toHaveLength(1);
    expect(document.querySelectorAll("[data-voice-hud]")).toHaveLength(1);
    say("mi lista");
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/my-list", ROUTE);
  });
});
