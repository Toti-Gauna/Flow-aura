import { HAND_CONNECTIONS, LANDMARK, type HandLandmarks } from "@/lib/gestures";

const TEAL = "#00ddb3";

/**
 * Dibuja sobre el video (en coordenadas de la imagen; el canvas se espeja por CSS igual que
 * el video): el esqueleto de cada mano y, con dos manos, el "marco" entre pulgares e
 * índices relleno con la propia imagen de la cámara invertida, en colores que giran.
 */
export function drawHands(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  hands: readonly HandLandmarks[],
  t: number,
): void {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const px = (hand: HandLandmarks, index: number) => {
    const point = hand[index] ?? { x: 0, y: 0 };
    return [point.x * width, point.y * height] as const;
  };

  const [a, b] = hands;
  if (a && b) {
    const corners = [
      px(a, LANDMARK.thumbTip),
      px(a, LANDMARK.indexTip),
      px(b, LANDMARK.indexTip),
      px(b, LANDMARK.thumbTip),
    ];
    // En orden alrededor del centro: el marco nunca se cruza (sin forma de moño).
    const cx = corners.reduce((sum, [x]) => sum + x, 0) / corners.length;
    const cy = corners.reduce((sum, [, y]) => sum + y, 0) / corners.length;
    const frame = [...corners].sort(
      ([x1, y1], [x2, y2]) => Math.atan2(y1 - cy, x1 - cx) - Math.atan2(y2 - cy, x2 - cx),
    );
    ctx.save();
    ctx.beginPath();
    frame.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.clip();
    // Colores invertidos y saturados que giran; el degradé de marca se suma con "screen",
    // así el marco se tiñe igual sobre fondos claros u oscuros.
    ctx.filter = `invert(1) hue-rotate(${Math.round(t / 6) % 360}deg) saturate(3.5) contrast(1.3)`;
    ctx.drawImage(video, 0, 0, width, height);
    ctx.filter = "none";
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createLinearGradient(0, 0, width, height);
    glow.addColorStop(0, "rgb(0 221 179 / 0.55)");
    glow.addColorStop(0.5, "rgb(123 92 255 / 0.45)");
    glow.addColorStop(1, "rgb(224 64 251 / 0.5)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    ctx.beginPath();
    frame.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgb(255 255 255 / 0.9)";
    ctx.stroke();
  }

  for (const hand of hands) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = TEAL;
    ctx.shadowColor = TEAL;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    for (const [from, to] of HAND_CONNECTIONS) {
      const [x1, y1] = px(hand, from);
      const [x2, y2] = px(hand, to);
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    for (let i = 0; i < hand.length; i++) {
      const [x, y] = px(hand, i);
      ctx.beginPath();
      ctx.arc(x, y, i % 4 === 0 ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = i % 4 === 0 && i > 0 ? "#ff3b5c" : "#ffffff";
      ctx.fill();
    }
  }
}
