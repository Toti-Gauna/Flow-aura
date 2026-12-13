import { HAND_CONNECTIONS, LANDMARK, palmCenter, type HandLandmarks } from "@/lib/gestures";

const TEAL = "#00ddb3";

/**
 * Dibuja las manos en el panel (en coordenadas de la imagen de la cámara; el canvas se
 * espeja por CSS): el esqueleto de cada mano y, con dos manos, el "marco" entre pulgares e
 * índices relleno con el degradé de marca, que gira. La imagen de la cámara no se dibuja.
 */
export function drawHands(
  ctx: CanvasRenderingContext2D,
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
    // El degradé gira alrededor del centro del marco.
    const angle = t / 900;
    const reach = Math.max(width, height) / 2;
    const glow = ctx.createLinearGradient(
      cx - Math.cos(angle) * reach,
      cy - Math.sin(angle) * reach,
      cx + Math.cos(angle) * reach,
      cy + Math.sin(angle) * reach,
    );
    glow.addColorStop(0, "rgb(0 221 179 / 0.55)");
    glow.addColorStop(0.5, "rgb(123 92 255 / 0.5)");
    glow.addColorStop(1, "rgb(224 64 251 / 0.5)");
    ctx.beginPath();
    frame.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgb(255 255 255 / 0.9)";
    ctx.stroke();
  }

  drawSkeleton(ctx, hands);
}

/** El esqueleto de cada mano (líneas teal con brillo y las articulaciones). */
function drawSkeleton(ctx: CanvasRenderingContext2D, hands: readonly HandLandmarks[]): void {
  const { width, height } = ctx.canvas;
  const scale = Math.max(1, width / 640);
  for (const hand of hands) {
    const px = (index: number) => {
      const point = hand[index] ?? { x: 0, y: 0 };
      return [point.x * width, point.y * height] as const;
    };
    ctx.lineWidth = 3 * scale;
    ctx.strokeStyle = TEAL;
    ctx.shadowColor = TEAL;
    ctx.shadowBlur = 8 * scale;
    ctx.beginPath();
    for (const [from, to] of HAND_CONNECTIONS) {
      const [x1, y1] = px(from);
      const [x2, y2] = px(to);
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    for (let i = 0; i < hand.length; i++) {
      const [x, y] = px(i);
      ctx.beginPath();
      ctx.arc(x, y, (i % 4 === 0 ? 5 : 3.5) * scale, 0, Math.PI * 2);
      ctx.fillStyle = i % 4 === 0 && i > 0 ? "#ff3b5c" : "#ffffff";
      ctx.fill();
    }
  }
}

/** Cuánto se amplía el movimiento de la mano al mostrarla: la cámara rara vez ve los bordes. */
const GHOST_GAIN = { x: 1.3, y: 1.2 };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Ubica la mano dibujada de quien usa la app ("Vos") donde la cámara ve cada palma, espejado
 * como en un espejo. Se llama en cada cuadro, sin pasar por React. Con dos manos, la de la
 * izquierda de la pantalla se dibuja como mano izquierda.
 */
export function placeGhosts(stage: HTMLElement, hands: readonly HandLandmarks[]): void {
  const palms = hands
    .slice(0, 2)
    .map(palmCenter)
    .map((palm) => ({
      x: clamp(0.5 + (0.5 - palm.x) * GHOST_GAIN.x, 0.12, 0.88),
      y: clamp(0.5 + (palm.y - 0.5) * GHOST_GAIN.y, 0.16, 0.84),
    }))
    .sort((a, b) => a.x - b.x);
  stage.querySelectorAll<HTMLElement>("[data-ghost]").forEach((ghost, i) => {
    const palm = palms[i];
    ghost.style.opacity = palm ? "1" : "0";
    if (!palm) return;
    ghost.style.left = `${palm.x * 100}%`;
    ghost.style.top = `${palm.y * 100}%`;
    ghost.dataset.mirrored = String(palms.length === 2 && i === 0);
  });
}
