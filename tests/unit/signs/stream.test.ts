import { describe, expect, it } from "vitest";

import { REST_POSE } from "@/lib/signs/pose";
import { SignStream } from "@/lib/signs/stream";

/** Avanza el reloj de a pasos y junta los rótulos por los que pasa. */
function run(stream: SignStream, from: number, to: number): string[] {
  const seen: string[] = [];
  for (let now = from; now <= to; now += 0.05) {
    stream.update(now);
    const text = stream.current(now)?.item.text;
    if (text && seen[seen.length - 1] !== text) seen.push(text);
  }
  return seen;
}

describe("señas en vivo a partir de texto que va llegando", () => {
  it("sin texto queda en descanso", () => {
    const stream = new SignStream();
    stream.update(1);
    expect(stream.sample(1)).toEqual(REST_POSE);
    expect(stream.current(1)).toBeNull();
    expect(stream.busy(1)).toBe(false);
  });

  it("de un parcial solo toma las palabras que ya no cambian", () => {
    const stream = new SignStream();
    stream.push("hola", false);
    expect(stream.backlog).toBe(0);
    stream.push("hola amigo", false);
    expect(stream.backlog).toBe(1);
    stream.push("hola amigo perro", false);
    expect(stream.backlog).toBe(2);
    stream.push("hola amigo perro", true);
    expect(stream.backlog).toBe(3);
  });

  it("un parcial que se corrige no repite ni reinicia lo ya señado", () => {
    const stream = new SignStream();
    stream.push("hola ami", false);
    stream.push("hola amigo", false);
    stream.update(0);
    expect(stream.current(0.3)?.item.text).toBe("hola");
    stream.push("hola amigo gato", false);
    stream.push("hola amigo gato", true);
    const seen = run(stream, 0.3, 12);
    expect(seen).toEqual(["hola", "amigo", "gato"]);
    expect(stream.busy(30)).toBe(false);
  });

  it("espera la palabra siguiente cuando puede empezar una frase", () => {
    const stream = new SignStream();
    stream.push("por", false);
    stream.push("por favor", false);
    stream.push("por favor agua", false);
    expect(stream.backlog).toBe(1);
    stream.update(0);
    expect(stream.current(0.2)?.item.signId).toBe("por-favor");
  });

  it("la frase siguiente arranca de cero", () => {
    const stream = new SignStream();
    stream.push("hola", true);
    stream.push("gato", false);
    stream.push("gato grande", true);
    expect(run(stream, 0, 12)).toEqual(["hola", "gato", "grande"]);
  });

  it("encadena tramos desde la pose en la que quedó, sin saltos", () => {
    const stream = new SignStream({ chunk: 1 });
    stream.push("hola casa", true);
    let previous = stream.sample(0);
    for (let now = 0; now <= 6; now += 1 / 60) {
      stream.update(now);
      const pose = stream.sample(now);
      const jump = Math.hypot(
        pose.right.position[0] - previous.right.position[0],
        pose.right.position[1] - previous.right.position[1],
        pose.right.position[2] - previous.right.position[2],
      );
      expect(jump).toBeLessThan(0.12);
      previous = pose;
    }
  });

  it("con atraso saltea primero lo menos importante y avisa cuánto salteó", () => {
    const stream = new SignStream({ maxBacklog: 3 });
    stream.push("hola Wenceslao Bartolomeo Hermenegilda perro gato casa agua", true);
    const before = stream.backlog;
    stream.update(0);
    expect(stream.skipped).toBeGreaterThan(0);
    expect(stream.backlog).toBeLessThan(before);
    const seen = run(stream, 0, 20);
    expect(seen).toContain("agua");
    expect(seen).not.toContain("Wenceslao");
  });

  it("reset vuelve al descanso", () => {
    const stream = new SignStream();
    stream.push("hola amigo", true);
    stream.update(0);
    stream.reset();
    expect(stream.backlog).toBe(0);
    expect(stream.sample(0.5)).toEqual(REST_POSE);
  });
});
