import type { Page } from "@playwright/test";

/**
 * Reconocimiento de voz de mentira para los tests: reemplaza `webkitSpeechRecognition` antes
 * de que cargue la app y deja "decir" frases desde el test con `say()`. Sin micrófono, sin
 * red y sin el servicio de voz del navegador.
 */
export async function fakeSpeech(page: Page): Promise<void> {
  await page.addInitScript(() => {
    interface Fake {
      lang: string;
      onstart: (() => void) | null;
      onresult: ((event: unknown) => void) | null;
      onend: (() => void) | null;
    }
    const state: { active: Fake | null; results: unknown[]; lang: string } = {
      active: null,
      results: [],
      lang: "",
    };
    class FakeRecognition implements Fake {
      lang = "";
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onstart: (() => void) | null = null;
      onresult: ((event: unknown) => void) | null = null;
      onerror: ((event: { error: string }) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        state.active = this;
        state.results = [];
        state.lang = this.lang;
        setTimeout(() => this.onstart?.(), 0);
      }
      stop() {
        this.abort();
      }
      abort() {
        if (state.active === this) state.active = null;
        setTimeout(() => this.onend?.(), 0);
      }
    }
    const scope = window as unknown as Record<string, unknown>;
    scope.SpeechRecognition = undefined;
    scope.webkitSpeechRecognition = FakeRecognition;
    scope.__voice = {
      listening: () => state.active !== null,
      lang: () => state.lang,
      /** Como el navegador: los parciales pisan el último resultado; el final lo cierra. */
      say(transcript: string, final: boolean) {
        const active = state.active;
        if (!active) throw new Error("El reconocimiento de voz no está escuchando");
        const last = state.results[state.results.length - 1] as { isFinal: boolean } | undefined;
        const index = last && !last.isFinal ? state.results.length - 1 : state.results.length;
        state.results[index] = Object.assign([{ transcript, confidence: 0.9 }], {
          isFinal: final,
        });
        active.onresult?.({ resultIndex: index, results: state.results });
      },
    };
  });
}

/** Sin reconocimiento de voz, como Firefox. */
export async function noSpeech(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const scope = window as unknown as Record<string, unknown>;
    for (const name of ["SpeechRecognition", "webkitSpeechRecognition"]) {
      Object.defineProperty(scope, name, { value: undefined, configurable: true });
    }
  });
}

interface VoiceHandle {
  listening(): boolean;
  lang(): string;
  say(transcript: string, final: boolean): void;
}

const handle = () => (window as unknown as { __voice: VoiceHandle }).__voice;

/** Dice una frase (final, salvo que se pida parcial). Espera a que el micrófono esté abierto. */
export async function say(page: Page, transcript: string, final = true): Promise<void> {
  await page.waitForFunction(() => {
    const voice = (window as unknown as { __voice?: { listening(): boolean } }).__voice;
    return voice?.listening() === true;
  });
  await page.evaluate(
    ([text, done]) => {
      (
        window as unknown as { __voice: { say(transcript: string, final: boolean): void } }
      ).__voice.say(text as string, done as boolean);
    },
    [transcript, final] as const,
  );
}

/** El idioma con el que se abrió el micrófono ("es-AR", "en-US"). */
export function listeningLang(page: Page): Promise<string> {
  return page.evaluate(handle).then(() =>
    page.evaluate(() => {
      return (window as unknown as { __voice: { lang(): string } }).__voice.lang();
    }),
  );
}
