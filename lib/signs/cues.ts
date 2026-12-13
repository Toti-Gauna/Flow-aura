/**
 * Subtítulos como texto: guarda los cues que el player va recibiendo y dice cuál está activo.
 * Shaka dibuja los subtítulos por su cuenta; `tapTextDisplayer` se pone en el medio para
 * leerlos sin cambiar cómo se ven.
 */
export interface TextCue {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

export class CueStore {
  private cues: TextCue[] = [];

  get size(): number {
    return this.cues.length;
  }

  add(cues: readonly TextCue[]): void {
    for (const cue of cues) {
      const text = cue.text.replace(/\s+/g, " ").trim();
      if (!text || !(cue.end > cue.start)) continue;
      const repeated = this.cues.some(
        (other) => other.start === cue.start && other.end === cue.end && other.text === text,
      );
      if (!repeated) this.cues.push({ start: cue.start, end: cue.end, text });
    }
    this.cues.sort((a, b) => a.start - b.start);
  }

  /** Saca los cues contenidos por completo en el rango. */
  remove(start: number, end: number): void {
    this.cues = this.cues.filter((cue) => cue.start < start || cue.end > end);
  }

  clear(): void {
    this.cues = [];
  }

  /** El cue activo en `time` (si se pisan, el que empezó último). */
  at(time: number): TextCue | null {
    let found: TextCue | null = null;
    for (const cue of this.cues) {
      if (cue.start > time) break;
      if (time < cue.end) found = cue;
    }
    return found;
  }
}

/** Un cue como los de Shaka: texto propio o repartido en cues anidados (TTML). */
export interface NestedCue {
  readonly startTime: number;
  readonly endTime: number;
  readonly payload: string;
  readonly nestedCues?: readonly NestedCue[];
  readonly lineBreak?: boolean;
}

export function cueText(cue: NestedCue): string {
  if (cue.lineBreak) return " ";
  const nested = cue.nestedCues?.map(cueText).join(" ") ?? "";
  return `${cue.payload} ${nested}`.replace(/\s+/g, " ").trim();
}

interface TappableDisplayer {
  append(cues: NestedCue[]): unknown;
  remove(start: number, end: number): boolean;
  destroy(): Promise<unknown>;
}

/** Envuelve un dibujante de subtítulos: todo sigue igual, pero los cues quedan en `store`. */
export function tapTextDisplayer<T extends TappableDisplayer>(displayer: T, store: CueStore): T {
  return new Proxy(displayer, {
    get(target, property, receiver) {
      if (property === "append") {
        return (cues: NestedCue[]) => {
          store.add(
            cues.map((cue) => ({ start: cue.startTime, end: cue.endTime, text: cueText(cue) })),
          );
          return target.append(cues);
        };
      }
      if (property === "remove") {
        return (start: number, end: number) => {
          store.remove(start, end);
          return target.remove(start, end);
        };
      }
      if (property === "destroy") {
        return () => {
          store.clear();
          return target.destroy();
        };
      }
      const value: unknown = Reflect.get(target, property, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

const stores = new WeakMap<object, CueStore>();

/** El almacén de cues de un `<video>` (uno por elemento; se crea al pedirlo). */
export function cueStoreFor(video: object): CueStore {
  let store = stores.get(video);
  if (!store) {
    store = new CueStore();
    stores.set(video, store);
  }
  return store;
}
