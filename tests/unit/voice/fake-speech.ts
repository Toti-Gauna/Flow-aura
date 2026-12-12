/**
 * `webkitSpeechRecognition` de mentira para los tests: guarda cada instancia que crea la app
 * y deja emitir resultados, errores y cortes como lo haría el navegador.
 */
export class FakeRecognition {
  static instances: FakeRecognition[] = [];

  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  onstart: (() => void) | null = null;
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  started = false;
  aborted = false;
  private results: unknown[] = [];

  constructor() {
    FakeRecognition.instances.push(this);
  }

  start(): void {
    this.started = true;
    this.onstart?.();
  }

  stop(): void {
    this.abort();
  }

  abort(): void {
    this.aborted = true;
  }

  /** Un resultado: los parciales pisan al anterior; el final lo cierra. */
  say(transcript: string, final = true): void {
    const last = this.results[this.results.length - 1] as { isFinal: boolean } | undefined;
    const index = last && !last.isFinal ? this.results.length - 1 : this.results.length;
    this.results[index] = Object.assign([{ transcript }], { isFinal: final });
    this.onresult?.({ resultIndex: index, results: this.results });
  }

  fail(error: string): void {
    this.onerror?.({ error });
  }

  /** El navegador cortó (silencio, límite de tiempo). */
  end(): void {
    this.onend?.();
  }

  /** La instancia que está escuchando ahora. */
  static get current(): FakeRecognition {
    const last = FakeRecognition.instances[FakeRecognition.instances.length - 1];
    if (!last) throw new Error("La app no abrió el reconocimiento de voz");
    return last;
  }
}

type Scope = { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };

export function installFakeSpeech(): void {
  FakeRecognition.instances = [];
  (window as unknown as Scope).webkitSpeechRecognition = FakeRecognition;
}

export function removeFakeSpeech(): void {
  FakeRecognition.instances = [];
  delete (window as unknown as Scope).webkitSpeechRecognition;
  delete (window as unknown as Scope).SpeechRecognition;
}
