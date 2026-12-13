import { describe, expect, it } from "vitest";

import { ALPHABET, DIGITS, letterSign } from "@/lib/signs/alphabet";
import { HANDSHAPES } from "@/lib/signs/handshapes";
import { LEXICON, lexiconSign } from "@/lib/signs/lexicon";
import { resolveSteps } from "@/lib/signs/pose";
import { solveSkeleton } from "@/lib/signs/skeleton";
import { signDuration } from "@/lib/signs/timeline";
import type { SignDefinition } from "@/lib/signs/types";

const LETTERS = [..."abcdefghijklmnñopqrstuvwxyz"];
const everySign: SignDefinition[] = [...ALPHABET, ...DIGITS, ...LEXICON];

function shapeNames(sign: SignDefinition): string[] {
  return sign.steps.flatMap((step) =>
    [step.hand, step.other]
      .filter((hand) => typeof hand === "object" && hand !== null)
      .flatMap((hand) => (typeof hand.shape === "string" ? [hand.shape] : [])),
  );
}

const finite = (values: readonly number[]) => values.every((value) => Number.isFinite(value));

describe("abecedario, números y vocabulario (borrador)", () => {
  it("tiene las 27 letras, con la ñ", () => {
    expect(ALPHABET).toHaveLength(27);
    for (const letter of LETTERS) {
      expect(letterSign(letter)?.id, letter).toBe(`letra-${letter}`);
      expect(letterSign(letter.toUpperCase())?.id).toBe(`letra-${letter}`);
    }
  });

  it("tiene los números del 0 al 9", () => {
    expect(DIGITS).toHaveLength(10);
    for (let digit = 0; digit <= 9; digit += 1) {
      expect(letterSign(String(digit))?.id).toBe(`numero-${digit}`);
    }
  });

  it("las letras con acento usan la letra base; lo demás no se deletrea", () => {
    expect(letterSign("á")?.id).toBe("letra-a");
    expect(letterSign("ü")?.id).toBe("letra-u");
    expect(letterSign("-")).toBeUndefined();
  });

  it("el vocabulario inicial tiene entre 30 y 45 señas, sin ids repetidos", () => {
    expect(LEXICON.length).toBeGreaterThanOrEqual(30);
    expect(LEXICON.length).toBeLessThanOrEqual(45);
    const ids = everySign.map((sign) => sign.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(lexiconSign("hola")?.gloss).toBe("HOLA");
  });

  it("ninguna seña figura como revisada: todo es borrador", () => {
    expect(everySign.filter((sign) => sign.reviewed)).toEqual([]);
  });

  it("cada seña trae descripción legible en español e inglés y al menos un paso", () => {
    for (const sign of everySign) {
      expect(sign.description.length, sign.id).toBeGreaterThan(5);
      expect(sign.english.length, sign.id).toBeGreaterThan(0);
      expect(sign.steps.length, sign.id).toBeGreaterThan(0);
      expect(sign.gloss, sign.id).toBe(sign.gloss.toUpperCase());
    }
  });

  it("usa solo configuraciones de mano que existen", () => {
    for (const sign of everySign) {
      for (const name of shapeNames(sign))
        expect(HANDSHAPES, `${sign.id}: ${name}`).toHaveProperty(name);
    }
  });

  it("cada seña se resuelve a poses válidas y alcanzables por el esqueleto", () => {
    for (const sign of everySign) {
      const poses = resolveSteps(sign.steps);
      expect(poses).toHaveLength(sign.steps.length);
      for (const pose of poses) {
        const skeleton = solveSkeleton(pose);
        for (const limb of [skeleton.right, skeleton.left]) {
          expect(finite(limb.arm.elbow), sign.id).toBe(true);
          expect(finite(limb.arm.wrist), sign.id).toBe(true);
          expect(limb.hand.fingers).toHaveLength(5);
          for (const chain of limb.hand.fingers) {
            expect(chain).toHaveLength(4);
            for (const point of chain) expect(finite(point), sign.id).toBe(true);
          }
        }
      }
      expect(signDuration(sign), sign.id).toBeGreaterThan(0.2);
      expect(signDuration(sign), sign.id).toBeLessThan(4);
    }
  });

  it("las palabras del vocabulario no se pisan entre señas", () => {
    const seen = new Map<string, string>();
    for (const sign of LEXICON) {
      for (const word of sign.words) {
        expect(seen.get(word), `«${word}» en ${sign.id}`).toBeUndefined();
        seen.set(word, sign.id);
      }
    }
  });
});
