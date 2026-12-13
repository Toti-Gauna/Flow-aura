import { describe, expect, it, vi } from "vitest";

import { CueStore, cueStoreFor, cueText, tapTextDisplayer, type NestedCue } from "@/lib/signs/cues";
import { DEFAULT_SIGN_PREFS, parseSignPrefs } from "@/lib/signs/prefs";
import {
  chooseSource,
  type SignSourceListener,
  type SignSourceStatus,
  type SignTextSegment,
  type SignTextSource,
} from "@/lib/signs/sources";
import { SignStream } from "@/lib/signs/stream";

const cue = (
  startTime: number,
  endTime: number,
  payload: string,
  nested?: NestedCue[],
): NestedCue => ({
  startTime,
  endTime,
  payload,
  nestedCues: nested,
});

describe("elección de la fuente de texto", () => {
  const audio = { microphone: true, model: true };

  it("con subtítulos, los usa", () => {
    expect(chooseSource({ hasSubtitles: true, wanted: null, ...audio })).toBe("subtitles");
    expect(chooseSource({ hasSubtitles: true, wanted: "subtitles", ...audio })).toBe("subtitles");
  });

  it("sin subtítulos no elige sola: ofrece las fuentes de audio", () => {
    expect(chooseSource({ hasSubtitles: false, wanted: null, ...audio })).toBeNull();
  });

  it("usa la fuente de audio pedida si está disponible", () => {
    expect(chooseSource({ hasSubtitles: false, wanted: "microphone", ...audio })).toBe(
      "microphone",
    );
    expect(chooseSource({ hasSubtitles: false, wanted: "model", ...audio })).toBe("model");
    expect(chooseSource({ hasSubtitles: true, wanted: "microphone", ...audio })).toBe("microphone");
  });

  it("si el modelo no se puede usar, cae al micrófono y después a los subtítulos", () => {
    expect(
      chooseSource({ hasSubtitles: false, wanted: "model", microphone: true, model: false }),
    ).toBe("microphone");
    expect(
      chooseSource({ hasSubtitles: true, wanted: "model", microphone: false, model: false }),
    ).toBe("subtitles");
    expect(
      chooseSource({ hasSubtitles: false, wanted: "microphone", microphone: false, model: false }),
    ).toBeNull();
  });
});

describe("contrato de las fuentes", () => {
  /** Fuente de mentira: entrega lo que el test le dicta. */
  function fakeSource(): SignTextSource & { emit(segment: SignTextSegment | null): void } {
    let listener: SignSourceListener | null = null;
    return {
      kind: "microphone",
      start(next) {
        listener = next;
        next.onStatus({ state: "starting" });
        next.onStatus({ state: "listening" });
      },
      stop() {
        listener?.onStatus({ state: "idle" });
        listener = null;
      },
      emit(segment) {
        listener?.onSegment(segment);
      },
    };
  }

  it("una fuente entrega estado y segmentos, y calla después de stop", () => {
    const source = fakeSource();
    const statuses: SignSourceStatus[] = [];
    const onSegment = vi.fn<SignSourceListener["onSegment"]>();
    source.start({ onSegment, onStatus: (status) => statuses.push(status) });
    source.emit({ text: "hola", final: false });
    source.stop();
    source.emit({ text: "tarde", final: true });
    expect(statuses.map((status) => status.state)).toEqual(["starting", "listening", "idle"]);
    expect(onSegment).toHaveBeenCalledTimes(1);
  });

  it("los segmentos de una fuente alimentan las señas en vivo", () => {
    const source = fakeSource();
    const stream = new SignStream();
    source.start({
      onSegment: (segment) => {
        if (segment) stream.push(segment.text, segment.final);
      },
      onStatus: () => undefined,
    });
    source.emit({ text: "hola", final: false });
    source.emit({ text: "hola gato", final: false });
    source.emit({ text: "hola gato", final: true });
    stream.update(0);
    expect(stream.current(0.3)?.item.text).toBe("hola");
    expect(stream.busy(0.3)).toBe(true);
  });
});

describe("subtítulos como texto", () => {
  it("dice qué cue está activo en cada momento", () => {
    const store = new CueStore();
    store.add([
      { start: 5, end: 8, text: "Segundo" },
      { start: 1, end: 4, text: "  Primer \n cue " },
    ]);
    expect(store.at(0.5)).toBeNull();
    expect(store.at(2)?.text).toBe("Primer cue");
    expect(store.at(4)).toBeNull();
    expect(store.at(6)?.text).toBe("Segundo");
    expect(store.at(9)).toBeNull();
  });

  it("ignora cues vacíos, invertidos o repetidos", () => {
    const store = new CueStore();
    store.add([
      { start: 1, end: 2, text: " " },
      { start: 3, end: 3, text: "nada" },
      { start: 4, end: 6, text: "hola" },
      { start: 4, end: 6, text: "hola" },
    ]);
    expect(store.size).toBe(1);
  });

  it("si dos cues se pisan gana el que empezó último", () => {
    const store = new CueStore();
    store.add([
      { start: 1, end: 10, text: "largo" },
      { start: 3, end: 5, text: "corto" },
    ]);
    expect(store.at(4)?.text).toBe("corto");
    expect(store.at(7)?.text).toBe("largo");
  });

  it("saca los cues de un rango y se vacía", () => {
    const store = new CueStore();
    store.add([
      { start: 1, end: 2, text: "a" },
      { start: 3, end: 4, text: "b" },
      { start: 5, end: 9, text: "c" },
    ]);
    store.remove(0, 4.5);
    expect(store.size).toBe(1);
    expect(store.at(6)?.text).toBe("c");
    store.clear();
    expect(store.size).toBe(0);
  });

  it("junta el texto de los cues anidados", () => {
    const nested = cue(0, 2, "", [
      cue(0, 2, "Hola"),
      { ...cue(0, 2, ""), lineBreak: true },
      cue(0, 2, "amigo"),
    ]);
    expect(cueText(nested)).toBe("Hola amigo");
    expect(cueText(cue(0, 1, "  suelto  "))).toBe("suelto");
  });

  it("espía al dibujante de subtítulos sin cambiar lo que hace", async () => {
    const store = new CueStore();
    const inner = {
      visible: false,
      append: vi.fn<(cues: NestedCue[]) => unknown>(() => undefined),
      remove: vi.fn<(start: number, end: number) => boolean>(() => true),
      destroy: vi.fn(() => Promise.resolve()),
      setTextVisibility(on: boolean) {
        this.visible = on;
      },
      isTextVisible() {
        return this.visible;
      },
    };
    const tapped = tapTextDisplayer(inner, store);
    const cues = [cue(1, 3, "Hola"), cue(4, 6, "Chau")];
    tapped.append(cues);
    expect(inner.append).toHaveBeenCalledWith(cues);
    expect(store.at(2)?.text).toBe("Hola");
    tapped.setTextVisibility(true);
    expect(inner.visible).toBe(true);
    expect(tapped.isTextVisible()).toBe(true);
    expect(tapped.remove(0, 3.5)).toBe(true);
    expect(inner.remove).toHaveBeenCalledWith(0, 3.5);
    expect(store.size).toBe(1);
    await tapped.destroy();
    expect(inner.destroy).toHaveBeenCalled();
    expect(store.size).toBe(0);
  });

  it("hay un almacén por video", () => {
    const first = {};
    const second = {};
    expect(cueStoreFor(first)).toBe(cueStoreFor(first));
    expect(cueStoreFor(first)).not.toBe(cueStoreFor(second));
  });
});

describe("preferencias guardadas", () => {
  it("sin nada guardado no se enciende sola", () => {
    expect(parseSignPrefs(null)).toEqual(DEFAULT_SIGN_PREFS);
    expect(DEFAULT_SIGN_PREFS.enabled).toBe(false);
  });

  it("lee lo guardado y descarta valores desconocidos", () => {
    expect(
      parseSignPrefs(
        JSON.stringify({ enabled: true, character: "chapita", size: "l", side: "left" }),
      ),
    ).toEqual({ enabled: true, character: "chapita", size: "l", side: "left" });
    expect(
      parseSignPrefs(JSON.stringify({ enabled: "yes", character: "woody", size: "xl", side: 3 })),
    ).toEqual(DEFAULT_SIGN_PREFS);
    expect(parseSignPrefs("{roto")).toEqual(DEFAULT_SIGN_PREFS);
    expect(parseSignPrefs("null")).toEqual(DEFAULT_SIGN_PREFS);
  });
});
