import { describe, expect, it } from "vitest";

import { mergeChunks, PhoneRelay } from "@/lib/games/aura-flow/engine/phone-relay";
import type { StrokeChunk } from "@/lib/games/aura-flow/protocol";
import { decodePoints, encodePoints } from "@/lib/games/aura-flow/stroke/codec";

import { ManualClock } from "./helpers";

const chunk = (seq: number, absolute: number[], strokeId = "s1"): StrokeChunk => ({
  strokeId,
  seq,
  tool: "pen",
  color: 1,
  size: 2,
  points: encodePoints(absolute),
});

describe("unión de lotes", () => {
  it("dos lotes consecutivos del mismo trazo dan los mismos puntos", () => {
    const merged = mergeChunks(chunk(0, [10, 10, 20, 25]), chunk(1, [30, 40, 50, 45]))!;
    expect(merged.seq).toBe(1);
    expect(decodePoints(merged.points)).toEqual([10, 10, 20, 25, 30, 40, 50, 45]);
  });

  it("no une trazos distintos, saltos de secuencia ni lotes demasiado grandes", () => {
    expect(mergeChunks(chunk(0, [1, 1]), chunk(1, [2, 2], "s2"))).toBeNull();
    expect(mergeChunks(chunk(0, [1, 1]), chunk(2, [2, 2]))).toBeNull();
    const big = Array.from({ length: 300 }, (_, i) => i);
    expect(mergeChunks(chunk(0, big), chunk(1, big))).toBeNull();
  });
});

describe("relay a celulares", () => {
  it("manda de a dos y suelta lo pendiente tras la espera o al vaciar", async () => {
    const clock = new ManualClock();
    const sent: StrokeChunk[] = [];
    const relay = new PhoneRelay((c) => sent.push(c), clock, 70);
    relay.push(chunk(0, [1, 1]));
    relay.push(chunk(1, [2, 2]));
    relay.push(chunk(2, [3, 3]));
    expect(sent.map((c) => c.seq)).toEqual([1]);
    await clock.advance(70);
    expect(sent.map((c) => c.seq)).toEqual([1, 2]);

    relay.push(chunk(0, [5, 5], "s2"));
    relay.flush();
    relay.push(chunk(0, [6, 6], "s3"));
    relay.push(chunk(0, [7, 7], "s4"));
    expect(sent.map((c) => c.strokeId)).toEqual(["s1", "s1", "s2", "s3"]);
    relay.dispose();
    await clock.advance(1_000);
    expect(sent).toHaveLength(4);
  });
});
