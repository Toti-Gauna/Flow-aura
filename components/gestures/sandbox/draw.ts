import { HAND_CONNECTIONS } from "@/lib/gestures";
import {
  noteFor,
  noteName,
  PENTATONIC,
  type AuraField,
  type BubbleField,
  type PaintBoard,
  type Pop,
  type ScreenHand,
} from "@/lib/gestures/sandbox";
import type { Locale } from "@/lib/i18n/locales";

/**
 * Cómo se dibuja cada juego del sandbox en su canvas (en px de CSS: el contexto ya viene
 * escalado a la densidad de la pantalla).
 */

const TEAL = "#00ddb3";

/** Una explosión de burbuja en curso. */
export interface Burst extends Pop {
  t0: number;
}

/** Marca dónde está la pinza de cada mano (el "pincel" o el punto que atrae). */
function pinchMarks(ctx: CanvasRenderingContext2D, hands: readonly ScreenHand[], color: string) {
  for (const hand of hands) {
    const active = hand.pose === "pinch";
    ctx.beginPath();
    ctx.arc(hand.pinch.x, hand.pinch.y, active ? 9 : 14, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = color;
    ctx.fillStyle = active ? color : "rgb(255 255 255 / 0.08)";
    ctx.shadowColor = color;
    ctx.shadowBlur = active ? 18 : 6;
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

export function drawPaint(
  ctx: CanvasRenderingContext2D,
  board: PaintBoard,
  hands: readonly ScreenHand[],
  width: number,
  height: number,
  t: number,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of board.strokes) {
    const [first, ...rest] = stroke.points;
    if (!first) continue;
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    // Curvas por los puntos medios: la traza sale suave aunque la mano tiemble.
    rest.forEach((point, i) => {
      const next = rest[i + 1];
      if (next)
        ctx.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
      else ctx.lineTo(point.x, point.y);
    });
    if (rest.length === 0) ctx.lineTo(first.x + 0.1, first.y);
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.shadowColor = stroke.color;
    ctx.shadowBlur = 16;
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  const color =
    board.color === "rainbow" ? `hsl(${Math.round((t / 18) % 360)} 95% 62%)` : board.color;
  pinchMarks(ctx, hands, color);
}

export function drawBubbles(
  ctx: CanvasRenderingContext2D,
  field: BubbleField,
  bursts: readonly Burst[],
  hands: readonly ScreenHand[],
  width: number,
  height: number,
  t: number,
): void {
  ctx.clearRect(0, 0, width, height);
  for (const bubble of field.bubbles) {
    const gradient = ctx.createRadialGradient(
      bubble.x - bubble.r * 0.35,
      bubble.y - bubble.r * 0.4,
      bubble.r * 0.1,
      bubble.x,
      bubble.y,
      bubble.r,
    );
    gradient.addColorStop(0, "rgb(255 255 255 / 0.55)");
    gradient.addColorStop(0.35, `hsl(${bubble.hue} 90% 65% / 0.16)`);
    gradient.addColorStop(1, `hsl(${bubble.hue} 95% 60% / 0.5)`);
    ctx.beginPath();
    ctx.arc(bubble.x, bubble.y, bubble.r, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = `hsl(${bubble.hue} 95% 75% / 0.8)`;
    ctx.stroke();
  }
  for (const burst of bursts) {
    const k = Math.min(1, (t - burst.t0) / 420);
    ctx.globalAlpha = 1 - k;
    ctx.beginPath();
    ctx.arc(burst.x, burst.y, burst.r * (1 + k * 0.9), 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = `hsl(${burst.hue} 95% 70%)`;
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + burst.hue;
      const reach = burst.r * (0.6 + k * 1.4);
      ctx.beginPath();
      ctx.arc(
        burst.x + Math.cos(angle) * reach,
        burst.y + Math.sin(angle) * reach,
        3,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = `hsl(${burst.hue} 95% 75%)`;
      ctx.fill();
    }
    if (burst.combo > 1) {
      ctx.font = "700 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.fillText(`×${Math.min(burst.combo, 5)}`, burst.x, burst.y - burst.r - 10 - k * 24);
    }
    ctx.globalAlpha = 1;
  }
  // Las yemas: con ellas se revientan.
  for (const hand of hands) {
    for (const index of [4, 8, 12, 16, 20]) {
      const tip = hand.points[index];
      if (!tip) continue;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = TEAL;
      ctx.shadowColor = TEAL;
      ctx.shadowBlur = 12;
      ctx.fill();
    }
  }
  ctx.shadowBlur = 0;
}

export function drawAura(
  ctx: CanvasRenderingContext2D,
  field: AuraField,
  hands: readonly ScreenHand[],
  width: number,
  height: number,
): void {
  // Estela: se tapa de a poco lo del cuadro anterior.
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "rgb(0 0 0 / 0.16)";
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "lighter";
  for (const p of field.particles) {
    const speed = Math.min(1, Math.hypot(p.vx, p.vy) / 400);
    ctx.fillStyle = `hsl(${p.hue} 95% ${55 + speed * 25}% / ${0.45 + speed * 0.5})`;
    ctx.fillRect(p.x - 1.5, p.y - 1.5, 3 + speed * 2, 3 + speed * 2);
  }
  ctx.globalCompositeOperation = "source-over";
  pinchMarks(ctx, hands, "#e040fb");
}

/** Una voz del theremin, para dibujarla. */
export interface VoiceView {
  x: number;
  y: number;
  note: number;
  gain: number;
}

export function drawSound(
  ctx: CanvasRenderingContext2D,
  voices: readonly VoiceView[],
  width: number,
  height: number,
  t: number,
  locale: Locale,
): void {
  ctx.clearRect(0, 0, width, height);
  const lanes = PENTATONIC.length;
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  for (let i = 0; i < lanes; i++) {
    const note = PENTATONIC[lanes - 1 - i] ?? 0;
    const y = ((i + 0.5) / lanes) * height;
    const lit = voices.some((voice) => voice.note === note && voice.gain > 0);
    ctx.fillStyle = lit ? "rgb(0 221 179 / 0.14)" : "rgb(255 255 255 / 0.03)";
    ctx.fillRect(0, (i / lanes) * height + 1, width, height / lanes - 2);
    ctx.fillStyle = lit ? TEAL : "rgb(255 255 255 / 0.35)";
    ctx.fillText(noteName(note, locale), 16, y + 4);
  }
  for (const voice of voices) {
    if (voice.gain <= 0) continue;
    // Onda que sale de la mano, más rápida cuanto más aguda.
    ctx.beginPath();
    const cycles = 2 + (voice.note / 24) * 6;
    for (let x = 0; x <= width; x += 6) {
      const wave = Math.sin((x / width) * cycles * Math.PI * 2 - t / 120) * 26 * voice.gain;
      const fade = Math.exp(-Math.abs(x - voice.x) / (width * 0.35));
      if (x === 0) ctx.moveTo(x, voice.y + wave * fade);
      else ctx.lineTo(x, voice.y + wave * fade);
    }
    ctx.strokeStyle = `rgb(0 221 179 / ${0.35 + voice.gain * 0.5})`;
    ctx.lineWidth = 3;
    ctx.shadowColor = TEAL;
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(voice.x, voice.y, 18 + voice.gain * 10, 0, Math.PI * 2);
    ctx.fillStyle = "rgb(0 221 179 / 0.25)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = TEAL;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff";
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(noteName(voice.note, locale), voice.x, voice.y - 34);
  }
}

/** El esqueleto de las manos, finito (sobre "Solo la mano" ya lo dibuja la vista de cámara). */
export function drawSkeleton(ctx: CanvasRenderingContext2D, hands: readonly ScreenHand[]): void {
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgb(0 221 179 / 0.5)";
  for (const hand of hands) {
    ctx.beginPath();
    for (const [from, to] of HAND_CONNECTIONS) {
      const a = hand.points[from];
      const b = hand.points[to];
      if (!a || !b) continue;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }
}

/** Nota y posición de la voz de una mano. */
export function voiceOf(hand: ScreenHand, height: number, gain: number): VoiceView {
  return { x: hand.palm.x, y: hand.palm.y, note: noteFor(hand.palm.y / Math.max(1, height)), gain };
}
