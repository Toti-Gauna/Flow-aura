import { describe, expect, it } from "vitest";

import {
  assessFace,
  ENROLL_LIMITS,
  ENROLL_MAX_SPREAD,
  ENROLL_STEPS,
  enrollmentIsConsistent,
  poseMatchesStep,
  type FaceBox,
} from "@/lib/biometrics";

const GOOD: FaceBox = { x: 0.3, y: 0.25, width: 0.4, height: 0.5 };

describe("calidad del cuadro", () => {
  it("una cara centrada, grande y con luz sirve", () => {
    expect(assessFace({ box: GOOD, score: 0.9, brightness: 120 })).toBeNull();
    expect(
      assessFace({ box: GOOD, score: 0.9, brightness: 120, previous: GOOD }, ENROLL_LIMITS),
    ).toBeNull();
  });

  it("sin cara", () => {
    expect(assessFace({ box: null })).toBe("none");
  });

  it("más de una cara", () => {
    expect(assessFace({ box: GOOD, others: 1 })).toBe("many");
  });

  it("lejos y demasiado cerca", () => {
    expect(assessFace({ box: { ...GOOD, y: 0.45, height: 0.1 } })).toBe("far");
    expect(assessFace({ box: { x: 0, y: 0, width: 1, height: 0.99 } })).toBe("close");
  });

  it("contra un borde", () => {
    expect(assessFace({ box: { ...GOOD, x: 0, width: 0.2 } })).toBe("off-centre");
    expect(assessFace({ box: { ...GOOD, y: 0.65, height: 0.4 } }, ENROLL_LIMITS)).toBe(
      "off-centre",
    );
  });

  it("poca luz (aunque no se vea ninguna cara)", () => {
    expect(assessFace({ box: null, brightness: 10 })).toBe("dark");
    expect(assessFace({ box: GOOD, brightness: 10 })).toBe("dark");
  });

  it("detección dudosa", () => {
    expect(assessFace({ box: GOOD, score: 0.3 })).toBe("unclear");
  });

  it("al registrar, la cara tiene que estar quieta", () => {
    const moved = { ...GOOD, x: GOOD.x + 0.08 };
    expect(assessFace({ box: moved, previous: GOOD }, ENROLL_LIMITS)).toBe("moving");
    const grown = { ...GOOD, height: GOOD.height * 1.3, y: GOOD.y - 0.075 };
    expect(assessFace({ box: grown, previous: GOOD }, ENROLL_LIMITS)).toBe("moving");
    // Al desbloquear hay que girar: moverse no es un problema.
    expect(assessFace({ box: moved, previous: GOOD })).toBeNull();
  });
});

describe("registro", () => {
  it("pide de frente, apenas a la izquierda y apenas a la derecha", () => {
    expect(ENROLL_STEPS).toEqual(["front", "left", "right"]);
    expect(poseMatchesStep("front", 0.02)).toBe(true);
    expect(poseMatchesStep("front", 0.2)).toBe(false);
    expect(poseMatchesStep("left", 0.2)).toBe(true);
    expect(poseMatchesStep("left", -0.2)).toBe(false);
    expect(poseMatchesStep("left", 0.6)).toBe(false);
    expect(poseMatchesStep("right", -0.2)).toBe(true);
    expect(poseMatchesStep("right", 0.2)).toBe(false);
  });

  it("las capturas tienen que ser de la misma cara", () => {
    const base = new Array<number>(128).fill(0.1);
    const near = base.map((value, i) => (i === 0 ? value + 0.3 : value));
    const far = base.map((value, i) => (i === 0 ? value + ENROLL_MAX_SPREAD + 0.05 : value));
    expect(enrollmentIsConsistent([base, near])).toBe(true);
    expect(enrollmentIsConsistent([base, near, far])).toBe(false);
    expect(enrollmentIsConsistent([])).toBe(false);
  });
});
