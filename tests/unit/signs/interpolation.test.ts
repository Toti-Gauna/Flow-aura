import { describe, expect, it } from "vitest";

import { letterSign } from "@/lib/signs/alphabet";
import { BODY } from "@/lib/signs/body";
import { handshape, mixHandshape } from "@/lib/signs/handshapes";
import { lexiconSign } from "@/lib/signs/lexicon";
import { easeInOut, quatFromAxisAngle, rotate, slerp, sub, type Vec3 } from "@/lib/signs/math";
import { REST_POSE, mixPose, resolveSteps } from "@/lib/signs/pose";
import { solveArm, solveSkeleton } from "@/lib/signs/skeleton";
import { type PoseKey, appendSettle, appendSign, samplePose } from "@/lib/signs/timeline";

const length = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const distance = (a: Vec3, b: Vec3) => length(sub(a, b));

describe("interpolación de poses", () => {
  it("la curva de entrada y salida va de 0 a 1 y es simétrica", () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 6);
    expect(easeInOut(0.25) + easeInOut(0.75)).toBeCloseTo(1, 6);
    expect(easeInOut(-1)).toBe(0);
    expect(easeInOut(2)).toBe(1);
  });

  it("slerp respeta los extremos y gira por el camino corto", () => {
    const a = quatFromAxisAngle([0, 1, 0], 0);
    const b = quatFromAxisAngle([0, 1, 0], Math.PI / 2);
    const half = rotate(slerp(a, b, 0.5), [1, 0, 0]);
    expect(half[0]).toBeCloseTo(Math.SQRT1_2, 5);
    expect(half[2]).toBeCloseTo(-Math.SQRT1_2, 5);
    expect(rotate(slerp(a, b, 0), [1, 0, 0])[0]).toBeCloseTo(1, 6);
    expect(rotate(slerp(a, b, 1), [1, 0, 0])[2]).toBeCloseTo(-1, 6);
    const flipped = b.map((value) => -value) as unknown as typeof b;
    const same = rotate(slerp(a, flipped, 0.5), [1, 0, 0]);
    expect(same[0]).toBeCloseTo(half[0], 5);
    expect(same[2]).toBeCloseTo(half[2], 5);
  });

  it("mezcla configuraciones de mano dedo por dedo", () => {
    const fist = handshape("fist");
    const flat = handshape("flat");
    expect(mixHandshape(fist, flat, 0)).toEqual(fist);
    expect(mixHandshape(fist, flat, 1)).toEqual(flat);
    const half = mixHandshape(fist, flat, 0.5);
    expect(half.index.curl[0]).toBeCloseTo((fist.index.curl[0] + flat.index.curl[0]) / 2, 6);
  });

  it("mixPose respeta los extremos y deja adelantar los dedos", () => {
    const [target] = resolveSteps(letterSign("a")!.steps);
    expect(mixPose(REST_POSE, target!, 0)).toEqual(REST_POSE);
    const end = mixPose(REST_POSE, target!, 1);
    expect(end.right.position).toEqual(target!.right.position);
    expect(end.right.shape).toEqual(target!.right.shape);
    const lead = mixPose(REST_POSE, target!, 0.5, 1);
    expect(lead.right.shape).toEqual(target!.right.shape);
    expect(lead.right.position).not.toEqual(target!.right.position);
  });

  it("samplePose interpola entre claves y se queda en los extremos", () => {
    const [target] = resolveSteps(letterSign("b")!.steps);
    const keys: PoseKey[] = [
      { time: 0, pose: REST_POSE },
      { time: 1, pose: target! },
    ];
    expect(samplePose(keys, -1)).toEqual(REST_POSE);
    expect(samplePose(keys, 5).right.position).toEqual(target!.right.position);
    const middle = samplePose(keys, 0.5).right.position;
    const total = distance(REST_POSE.right.position, target!.right.position);
    expect(distance(REST_POSE.right.position, middle)).toBeCloseTo(total / 2, 2);
    const early = samplePose(keys, 0.1).right.position;
    expect(distance(REST_POSE.right.position, early)).toBeLessThan(total * 0.1);
  });

  it("el movimiento es continuo: sin saltos entre cuadros", () => {
    const keys: PoseKey[] = [{ time: 0, pose: REST_POSE }];
    let time = appendSign(keys, 0, lexiconSign("hola")!);
    time = appendSign(keys, time, lexiconSign("casa")!);
    const end = appendSettle(keys, time);
    let previous = samplePose(keys, 0);
    for (let t = 1 / 60; t <= end; t += 1 / 60) {
      const pose = samplePose(keys, t);
      expect(distance(previous.right.position, pose.right.position)).toBeLessThan(0.12);
      previous = pose;
    }
    for (let index = 1; index < keys.length; index += 1) {
      expect(keys[index]!.time).toBeGreaterThanOrEqual(keys[index - 1]!.time);
    }
  });

  it("el brazo mantiene el largo de sus huesos y llega a la muñeca", () => {
    const skeleton = solveSkeleton(resolveSteps(lexiconSign("hola")!.steps)[0]!);
    for (const limb of [skeleton.right, skeleton.left]) {
      const upper = distance(limb.arm.shoulder, limb.arm.elbow);
      const fore = distance(limb.arm.elbow, limb.arm.wrist);
      expect(upper).toBeCloseTo(BODY.upperArm, 3);
      expect(fore).toBeCloseTo(BODY.forearm, 3);
    }
    const far = solveArm([-3, 1, 0], "right");
    expect(distance(far.shoulder, far.wrist)).toBeLessThanOrEqual(
      BODY.upperArm + BODY.forearm + 1e-6,
    );
  });

  it("los dedos no cambian de largo al cerrarse", () => {
    const open = solveSkeleton(resolveSteps(letterSign("b")!.steps)[0]!).right.hand;
    const closed = solveSkeleton(resolveSteps(letterSign("a")!.steps)[0]!).right.hand;
    for (let finger = 1; finger < 5; finger += 1) {
      for (let bone = 0; bone < 3; bone += 1) {
        const a = distance(open.fingers[finger]![bone]!, open.fingers[finger]![bone + 1]!);
        const b = distance(closed.fingers[finger]![bone]!, closed.fingers[finger]![bone + 1]!);
        expect(a).toBeCloseTo(b, 5);
      }
    }
    const tipOpen = distance(open.wrist, open.fingers[1]![3]!);
    const tipClosed = distance(closed.wrist, closed.fingers[1]![3]!);
    expect(tipClosed).toBeLessThan(tipOpen * 0.8);
  });
});
