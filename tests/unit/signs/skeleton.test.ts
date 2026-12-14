import { describe, expect, it } from "vitest";

import { ALPHABET, DIGITS, letterSign } from "@/lib/signs/alphabet";
import { createPoseFollower, gazeAt } from "@/lib/signs/animate";
import { BODY, COLLIDERS } from "@/lib/signs/body";
import { LEXICON } from "@/lib/signs/lexicon";
import { dot, length, sub, type Vec3 } from "@/lib/signs/math";
import { REST_POSE, resolveSteps } from "@/lib/signs/pose";
import { exitVector, solveArm, solveSkeleton } from "@/lib/signs/skeleton";

const everySign = [...ALPHABET, ...DIGITS, ...LEXICON];
const torso = COLLIDERS[0]!;

/** Cuánto queda `point` adentro de algún volumen del cuerpo (0 si está afuera). */
const depthInside = (point: Vec3, margin = 0) =>
  Math.max(
    0,
    ...COLLIDERS.map((collider) => length(exitVector(point, collider, margin) ?? [0, 0, 0])),
  );

describe("esqueleto: choques con el cuerpo", () => {
  it("ninguna mano queda adentro del torso ni de la cabeza", () => {
    for (const sign of everySign) {
      for (const pose of resolveSteps(sign.steps)) {
        const skeleton = solveSkeleton(pose);
        for (const limb of [skeleton.right, skeleton.left]) {
          expect(depthInside(limb.hand.palmCenter), sign.id).toBeLessThan(0.002);
          for (const chain of limb.hand.fingers) {
            expect(depthInside(chain[3]), sign.id).toBeLessThan(0.002);
          }
        }
      }
    }
  });

  it("el antebrazo no atraviesa el pecho", () => {
    for (const sign of everySign) {
      for (const pose of resolveSteps(sign.steps)) {
        const skeleton = solveSkeleton(pose);
        for (const limb of [skeleton.right, skeleton.left]) {
          const { elbow, wrist } = limb.arm;
          const middle: Vec3 = [
            (elbow[0] + wrist[0]) / 2,
            (elbow[1] + wrist[1]) / 2,
            (elbow[2] + wrist[2]) / 2,
          ];
          expect(exitVector(middle, torso, 0), sign.id).toBeNull();
          expect(exitVector(elbow, torso, 0), sign.id).toBeNull();
        }
      }
    }
  });

  it("una mano que se metería en el pecho se corre hasta la superficie", () => {
    const [pose] = resolveSteps([
      { hand: { shape: "flat", at: "chest", offset: [0, 0, -0.25], palm: "back", fingers: "in" } },
    ]);
    const hand = solveSkeleton(pose!).right.hand;
    expect(depthInside(hand.palmCenter)).toBe(0);
    expect(hand.palmCenter[2]).toBeGreaterThan(pose!.right.position[2]);
  });

  it("el hombro sube un poco con las señas altas y los huesos no cambian de largo", () => {
    const low = solveArm([-0.3, 0.6, 0.3], "right");
    const high = solveArm([-0.3, 1.6, 0.3], "right");
    expect(high.shoulder[1]).toBeGreaterThan(low.shoulder[1]);
    expect(high.shoulder[1] - BODY.shoulder[1]).toBeLessThan(0.06);
    expect(length(sub(high.elbow, high.shoulder))).toBeCloseTo(BODY.upperArm, 4);
    expect(length(sub(high.wrist, high.elbow))).toBeCloseTo(BODY.forearm, 4);
  });
});

describe("esqueleto: yemas y uñas", () => {
  it("con la mano plana las yemas miran hacia donde mira la palma", () => {
    const hand = solveSkeleton(resolveSteps(letterSign("b")!.steps)[0]!).right.hand;
    for (let finger = 1; finger < 5; finger += 1) {
      for (const pad of hand.pads[finger]!) {
        expect(dot(pad, hand.palmNormal)).toBeGreaterThan(0.95);
        expect(length(pad)).toBeCloseTo(1, 5);
      }
    }
  });

  it("en el puño las uñas quedan a la vista de quien mira (palma al frente)", () => {
    const hand = solveSkeleton(resolveSteps(letterSign("a")!.steps)[0]!).right.hand;
    for (let finger = 1; finger < 5; finger += 1) {
      const nail = hand.pads[finger]![2]!;
      // La uña va del lado opuesto a la yema: mira hacia +z, hacia la cámara.
      expect(-nail[2], `dedo ${finger}`).toBeGreaterThan(0.3);
    }
  });
});

describe("seguimiento y mirada", () => {
  it("el resorte llega a la pose, se pasa apenas y se asienta", () => {
    const follower = createPoseFollower();
    const target = resolveSteps(letterSign("b")!.steps)[0]!;
    follower.step(REST_POSE, 1 / 60);
    const start = REST_POSE.right.position;
    const goal = target.right.position;
    const travel = sub(goal, start);
    const distance = length(travel);
    let furthest = 0;
    let last = start;
    for (let frame = 0; frame < 90; frame += 1) {
      last = follower.step(target, 1 / 60).right.position;
      furthest = Math.max(furthest, dot(sub(last, start), travel) / distance);
    }
    expect(length(sub(last, goal))).toBeLessThan(0.002);
    expect(furthest).toBeGreaterThan(distance);
    expect(furthest - distance).toBeLessThan(distance * 0.1);
  });

  it("un salto grande (un corte del video) no se anima", () => {
    const follower = createPoseFollower();
    follower.step(REST_POSE, 1 / 60);
    const far = {
      ...REST_POSE,
      right: { ...REST_POSE.right, position: [2, 2, 2] as Vec3 },
    };
    expect(follower.step(far, 1 / 60).right.position).toEqual([2, 2, 2]);
  });

  it("mira a la mano que deletrea y al frente en reposo", () => {
    expect(gazeAt(REST_POSE).weight).toBe(0);
    const spelling = gazeAt(resolveSteps(letterSign("l")!.steps)[0]!);
    expect(spelling.weight).toBeGreaterThan(0.5);
    // La mano dominante queda a la izquierda de la pantalla: la mirada va hacia −x y abajo.
    expect(spelling.yaw).toBeLessThan(0);
    expect(spelling.pitch).toBeGreaterThan(0);
  });
});
