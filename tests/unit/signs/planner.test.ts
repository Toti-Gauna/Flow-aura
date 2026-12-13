import { describe, expect, it } from "vitest";

import {
  MAX_SPEEDUP,
  itemAt,
  lookupSign,
  normalizeWord,
  planText,
  resolveText,
  tokenize,
  wordVariants,
} from "@/lib/signs/planner";
import { REST_POSE } from "@/lib/signs/pose";
import { samplePose } from "@/lib/signs/timeline";

const glosses = (text: string) => resolveText(text).map((entry) => entry.gloss);

describe("planificador de texto a señas", () => {
  it("normaliza mayúsculas y acentos, pero conserva la ñ", () => {
    expect(normalizeWord("MAMÁ")).toBe("mama");
    expect(normalizeWord("Niño")).toBe("niño");
    expect(normalizeWord("pingüino")).toBe("pinguino");
  });

  it("separa palabras y saca la puntuación", () => {
    expect(tokenize("¡Hola, amigo!  ¿Cómo estás?").map((token) => token.word)).toEqual([
      "hola",
      "amigo",
      "como",
      "estas",
    ]);
    expect(tokenize("   ")).toEqual([]);
  });

  it("omite artículos y palabras de enlace", () => {
    const entries = resolveText("el perro y la casa");
    expect(entries.map((entry) => entry.sign?.id)).toEqual(["perro", "casa"]);
  });

  it("deletrea lo que no conoce, letra por letra", () => {
    const [entry] = resolveText("Zulma");
    expect(entry?.kind).toBe("spell");
    expect(entry?.letters.map((letter) => letter.id)).toEqual([
      "letra-z",
      "letra-u",
      "letra-l",
      "letra-m",
      "letra-a",
    ]);
    expect(entry?.text).toBe("Zulma");
  });

  it("deletrea la ñ y los números", () => {
    const [word] = resolveText("ñandú");
    expect(word?.letters[0]?.id).toBe("letra-ñ");
    const [number] = resolveText("2026");
    expect(number?.letters.map((letter) => letter.id)).toEqual([
      "numero-2",
      "numero-0",
      "numero-2",
      "numero-6",
    ]);
  });

  it("reconoce plurales, género, diminutivos y verbos conjugados", () => {
    expect(lookupSign("perros")?.id).toBe("perro");
    expect(lookupSign("amigas")?.id).toBe("amigo");
    expect(lookupSign("gatito")?.id).toBe("gato");
    expect(lookupSign("jugamos")?.id).toBe("jugar");
    expect(lookupSign("xyzzy")).toBeUndefined();
    expect(wordVariants("casas")).toContain("casa");
  });

  it("junta las frases conocidas en una sola seña", () => {
    expect(resolveText("por favor").map((entry) => entry.sign?.id)).toEqual(["por-favor"]);
    expect(resolveText("te quiero mamá").map((entry) => entry.sign?.id)).toEqual(["amor", "mama"]);
  });

  it("distingue «sí» de «si» y las preguntas", () => {
    expect(resolveText("sí").map((entry) => entry.sign?.id)).toEqual(["si"]);
    expect(resolveText("si venís").map((entry) => entry.sign?.id)).toEqual(["venir"]);
    expect(resolveText("¿Dónde está el gato?").map((entry) => entry.sign?.id)).toEqual([
      "donde",
      "gato",
    ]);
  });

  it("es determinista: el mismo texto da el mismo plan", () => {
    const text = "Hola amigo, ¿querés jugar con Zoe?";
    expect(planText(text)).toEqual(planText(text));
    expect(glosses(text)).toEqual(glosses(text));
  });

  it("arma un plan con tiempos crecientes que arranca y termina en descanso", () => {
    const plan = planText("hola amigo");
    expect(plan.items.map((item) => item.text)).toEqual(["hola", "amigo"]);
    expect(plan.items[0]!.start).toBeGreaterThanOrEqual(0);
    expect(plan.items[0]!.end).toBeLessThanOrEqual(plan.items[1]!.start + 1e-9);
    expect(plan.duration).toBeCloseTo(plan.items[1]!.end, 5);
    expect(plan.total).toBeGreaterThan(plan.duration);
    expect(samplePose(plan.keys, 0)).toEqual(REST_POSE);
    expect(samplePose(plan.keys, plan.total + 1).right.position).toEqual(REST_POSE.right.position);
    expect(plan.items.every((item) => item.reviewed === false)).toBe(true);
  });

  it("texto vacío o solo artículos: plan vacío", () => {
    expect(planText("").items).toEqual([]);
    expect(planText("el la los").items).toEqual([]);
  });

  it("acelera para entrar en la duración del subtítulo, hasta el tope", () => {
    const natural = planText("hola amigo");
    const tight = planText("hola amigo", { duration: natural.duration / 1.3 });
    expect(tight.speed).toBeGreaterThan(1);
    expect(tight.speed).toBeLessThanOrEqual(MAX_SPEEDUP + 1e-9);
    expect(tight.omitted).toEqual([]);
    expect(tight.duration).toBeLessThanOrEqual(natural.duration / 1.3 + 0.05);
  });

  it("si no entra ni acelerando, deja afuera primero el deletreo y los pronombres", () => {
    const natural = planText("yo quiero agua con Bartolomeo");
    const tight = planText("yo quiero agua con Bartolomeo", { duration: natural.duration / 4 });
    expect(tight.speed).toBeCloseTo(MAX_SPEEDUP, 5);
    expect(tight.omitted).toContain("Bartolomeo");
    expect(tight.items.map((item) => item.signId)).toContain("agua");
    expect(tight.items.length).toBeLessThan(natural.items.length);
  });

  it("dice qué seña va en cada momento", () => {
    const plan = planText("hola amigo");
    const [first, second] = plan.items;
    expect(itemAt(plan, (first!.start + first!.end) / 2)).toBe(0);
    expect(itemAt(plan, (second!.start + second!.end) / 2)).toBe(1);
    expect(itemAt(plan, plan.total + 5)).toBe(-1);
  });

  it("el deletreo trae el tiempo de cada letra", () => {
    const plan = planText("Zoe");
    const letters = plan.items[0]!.letters;
    expect(letters.map((letter) => letter.char)).toEqual(["Z", "O", "E"]);
    for (let index = 1; index < letters.length; index += 1) {
      expect(letters[index]!.start).toBeGreaterThanOrEqual(letters[index - 1]!.end - 1e-9);
    }
  });
});
