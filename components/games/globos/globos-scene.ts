import type { MotionGame } from "@/components/games/motion/motion-stage";
import {
  BALLOON,
  createGlobos,
  GLOBOS,
  noteSemitones,
  resetGlobos,
  stepGlobos,
  type GlobosState,
} from "@/lib/games/globos/globos";

import { gameAudio, midiHz, playNoise, playTone, setGameAudioMuted } from "../sable/kit/audio";
import {
  Backdrop,
  dust,
  glowSprite,
  HudSync,
  Impact,
  makeCanvas,
  Particles,
  Ribbon,
  softBlob,
  stamp,
  TAU,
  type Scene,
  type Surface,
} from "../sable/kit/canvas";
import { createHandPoints, readHands } from "../sable/kit/hands";

export interface GlobosOptions {
  labels: { left: string; right: string; note: (count: number) => string };
  onEnd: (popped: number) => void;
}

/** Colores de los globos ("r,g,b"). */
const COLORS = [
  "56,189,248",
  "244,114,182",
  "250,204,21",
  "74,222,128",
  "167,139,250",
  "251,146,60",
  "45,212,191",
  "248,113,113",
];
const HAND_RGB = ["56,189,248", "244,114,182"] as const;
const HAND_FILL = ["rgb(186,230,253)", "rgb(251,207,232)"] as const;
const SPRITE_W = 160;
const SPRITE_H = 200;

/** Un globo: gota redonda con brillo, nudito y, si es estrella, una estrella clara. */
function paintBalloon(rgb: string, star: boolean): HTMLCanvasElement {
  const canvas = makeCanvas(SPRITE_W, SPRITE_H);
  const ctx = canvas.getContext("2d")!;
  const cx = SPRITE_W / 2;
  const cy = SPRITE_W / 2;
  const r = SPRITE_W / 2 - 4;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 1.22);
    ctx.bezierCurveTo(cx - r * 1.25, cy + r * 0.55, cx - r * 1.05, cy - r, cx, cy - r);
    ctx.bezierCurveTo(cx + r * 1.05, cy - r, cx + r * 1.25, cy + r * 0.55, cx, cy + r * 1.22);
    ctx.closePath();
  };
  shape();
  const body = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r * 1.3);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.18, `rgba(${rgb},1)`);
  body.addColorStop(0.7, `rgba(${rgb},0.96)`);
  body.addColorStop(1, `rgba(${rgb},0.82)`);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  shape();
  ctx.clip();
  // Luz que atraviesa el globo por abajo y un borde claro.
  const through = ctx.createRadialGradient(
    cx + r * 0.3,
    cy + r * 0.6,
    0,
    cx + r * 0.3,
    cy + r * 0.6,
    r,
  );
  through.addColorStop(0, "rgba(255,255,255,0.3)");
  through.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = through;
  ctx.fillRect(0, 0, SPRITE_W, SPRITE_H);
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 6;
  shape();
  ctx.stroke();
  // Brillo.
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.42, cy - r * 0.42, r * 0.16, r * 0.3, -0.6, 0, TAU);
  ctx.fill();
  if (star) {
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU - Math.PI / 2;
      const d = r * (i % 2 === 0 ? 0.5 : 0.22);
      ctx.lineTo(cx + Math.cos(a) * d, cy + r * 0.08 + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Nudo.
  ctx.fillStyle = `rgba(${rgb},1)`;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 1.18);
  ctx.lineTo(cx - r * 0.13, cy + r * 1.36);
  ctx.lineTo(cx + r * 0.13, cy + r * 1.36);
  ctx.closePath();
  ctx.fill();
  return canvas;
}

/** Papel picado: un cuadradito redondeado de color. */
function paintConfetti(rgb: string): HTMLCanvasElement {
  const canvas = makeCanvas(24, 24);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = `rgb(${rgb})`;
  ctx.beginPath();
  ctx.roundRect(3, 6, 18, 12, 4);
  ctx.fill();
  return canvas;
}

export class GlobosScene implements Scene<GlobosOptions> {
  private readonly state: GlobosState = createGlobos(1);
  private readonly hands = createHandPoints();
  private readonly ribbons = [new Ribbon(18), new Ribbon(18)] as const;
  private readonly sparks = new Particles(260);
  private readonly confetti = new Particles(420);
  private readonly backdrop = new Backdrop();
  private readonly hud = new HudSync();
  private readonly hudExtra: { time?: number; note?: string } = {};
  private readonly round = COLORS.map((rgb) => paintBalloon(rgb, false));
  private readonly star = paintBalloon("250,204,21", true);
  private readonly papers = COLORS.map(paintConfetti);
  private readonly glows = [
    ...COLORS.map((rgb) => glowSprite(rgb)),
    glowSprite("255,255,255", 0.3),
  ];
  private readonly handGlows = HAND_RGB.map((rgb) => glowSprite(rgb));
  private aspect = 16 / 9;
  private clock = 0;
  private finished = false;
  private muted: boolean | null = null;

  resize(s: Surface): void {
    this.aspect = s.w / s.h;
    this.state.aspect = this.aspect;
    this.backdrop.build(s, (ctx, w, h) => {
      // Atardecer: índigo arriba, violeta, rosa y durazno en el horizonte.
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#1b1650");
      sky.addColorStop(0.42, "#5b2a86");
      sky.addColorStop(0.74, "#c2477f");
      sky.addColorStop(1, "#f59e5b");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      dust(ctx, w, h * 0.45, Math.round((w * h) / 9000), 3, 0.7);
      // El sol bajo y su resplandor.
      softBlob(ctx, w * 0.5, h * 1.02, w * 0.55, h * 0.5, "255,214,140", 0.55);
      softBlob(ctx, w * 0.5, h * 0.98, w * 0.16, h * 0.2, "255,244,214", 0.7);
      // Nubes de luz.
      const clouds: [number, number, number][] = [
        [0.16, 0.28, 0.2],
        [0.78, 0.2, 0.24],
        [0.6, 0.52, 0.18],
        [0.08, 0.66, 0.16],
        [0.92, 0.62, 0.2],
      ];
      for (const [fx, fy, size] of clouds) {
        for (let i = -2; i <= 2; i++) {
          softBlob(
            ctx,
            w * fx + i * w * size * 0.22,
            h * fy + Math.abs(i) * h * 0.012,
            w * size * (0.34 - Math.abs(i) * 0.05),
            h * size * (0.3 - Math.abs(i) * 0.04),
            "255,225,240",
            0.2,
          );
        }
      }
      // Lomas suaves abajo.
      ctx.fillStyle = "rgba(60,20,90,0.55)";
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.94);
      ctx.bezierCurveTo(w * 0.25, h * 0.86, w * 0.4, h * 0.97, w * 0.6, h * 0.93);
      ctx.bezierCurveTo(w * 0.8, h * 0.88, w * 0.9, h * 0.95, w, h * 0.91);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    });
  }

  reset(game: MotionGame): void {
    resetGlobos(this.state, (Date.now() ^ (game.run * 2749)) >>> 0, this.aspect);
    this.sparks.clear();
    this.confetti.clear();
    this.ribbons[0].clear();
    this.ribbons[1].clear();
    this.finished = false;
    this.hud.reset();
    this.hands[0].visible = this.hands[1].visible = false;
  }

  private note(index: number, star: boolean, game: MotionGame): void {
    if (game.muted) return;
    const a = gameAudio();
    if (!a) return;
    const t = a.ctx.currentTime;
    const hz = midiHz(60 + noteSemitones(index));
    playNoise(a, "bandpass", 1400, t, 0.05, 0.22);
    playTone(a, "triangle", hz, t, 0.5, 0.3);
    playTone(a, "sine", hz * 2, t, 0.3, 0.1);
    if (star) {
      // Un arpegio que sube.
      playTone(a, "triangle", hz * 1.5, t + 0.09, 0.45, 0.22);
      playTone(a, "triangle", hz * 2, t + 0.18, 0.6, 0.22);
    }
  }

  private readonly impact = new Impact();

  frame(s: Surface, dt: number, _now: number, game: MotionGame, options: GlobosOptions): void {
    const { ctx } = s;
    const H = s.h;
    const state = this.state;
    const calm = game.reducedMotion;
    const few = calm || game.lite;
    if (game.muted !== this.muted) {
      this.muted = game.muted;
      setGameAudioMuted(game.muted);
    }

    if (game.playing && dt > 0 && !this.finished) {
      this.clock += dt;
      readHands(game.controls.current, this.aspect, dt, this.hands);
      for (let i = 0; i < 2; i++) {
        const hand = this.hands[i]!;
        if (hand.visible) this.ribbons[i]!.push(hand.x * H, hand.y * H, this.clock);
        else this.ribbons[i]!.clear();
      }
      const count = stepGlobos(state, this.hands, dt);
      for (let i = 0; i < count; i++) {
        const event = state.events[i]!;
        const x = event.x * H;
        const y = event.y * H;
        const big = event.kind === BALLOON.star;
        this.confetti.burst(
          x,
          y,
          few ? 8 : big ? 40 : 18,
          H * (big ? 1 : 0.7),
          1.3,
          H * 0.014,
          0,
          COLORS.length,
        );
        this.sparks.burst(x, y, few ? 4 : 10, H * 0.5, 0.45, event.r * H * 0.5, event.color);
        this.sparks.spawn(x, y, 0, 0, 0.25, event.r * H * 2.2, COLORS.length);
        // Una onda por globo; la estrella, además, sacude apenas la pantalla (sin pausa).
        this.impact.ring(x, y, event.r * H * (big ? 3 : 1.9), big ? "#fde68a" : "#ffffff");
        if (big) this.impact.hit(0.4, "253,230,138");
        // Con varios a la vez (estrella), no todas las notas: solo las primeras.
        if (i < 3) this.note(event.note, big, game);
      }
      const extra = this.hudExtra;
      extra.time = state.left;
      extra.note =
        state.byHand[0] > 0 && state.byHand[1] > 0
          ? `${options.labels.left} ${state.byHand[0]} · ${options.labels.right} ${state.byHand[1]}`
          : options.labels.note(state.popped);
      this.hud.push(game, state.popped, extra);
      if (state.over) {
        this.finished = true;
        options.onEnd(state.popped);
        game.finish({
          score: state.popped,
          stats:
            state.byHand[0] > 0 && state.byHand[1] > 0
              ? [
                  { label: options.labels.left, value: String(state.byHand[0]) },
                  { label: options.labels.right, value: String(state.byHand[1]) },
                ]
              : [],
        });
      }
    }
    this.impact.step(dt, calm);
    if (dt > 0) {
      this.sparks.step(dt, 0, 2.5);
      this.confetti.step(dt, H * 0.55, 2.2);
    }

    // ── Dibujo ──
    this.impact.begin(s, calm);
    this.backdrop.draw(s);

    // Hilos.
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = Math.max(1.5, H * 0.0025);
    ctx.beginPath();
    for (const balloon of state.balloons) {
      if (!balloon.active) continue;
      const x = balloon.x * H;
      const y = (balloon.y + balloon.r * 1.36) * H;
      const wave = Math.sin(state.time * 2 + balloon.phase) * balloon.r * H * 0.25;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + wave,
        y + balloon.r * H * 0.6,
        x - wave * 0.5,
        y + balloon.r * H * 1.3,
      );
    }
    ctx.stroke();

    // Globos (el estrella, con halo).
    for (const balloon of state.balloons) {
      if (!balloon.active) continue;
      const r = balloon.r * H;
      const x = balloon.x * H;
      const y = balloon.y * H;
      if (balloon.kind === BALLOON.star) {
        ctx.globalCompositeOperation = "lighter";
        stamp(
          ctx,
          this.glows[2]!,
          x,
          y,
          r * (2.1 + (calm ? 0 : 0.15 * Math.sin(state.time * 5))),
          0.75,
        );
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
      const sprite = balloon.kind === BALLOON.star ? this.star : this.round[balloon.color]!;
      ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2 * (SPRITE_H / SPRITE_W));
    }

    this.sparks.draw(ctx, this.glows);
    // El papel picado va sin mezcla aditiva: tiene que verse sobre el cielo claro.
    this.confetti.drawPlain(ctx, this.papers);

    // Manos: una estela y un círculo grande y amable de cada color.
    for (let i = 0; i < 2; i++) {
      const hand = this.hands[i]!;
      if (!hand.visible) continue;
      const x = hand.x * H;
      const y = hand.y * H;
      this.ribbons[i]!.draw(ctx, this.clock, 0.35, H * 0.02, HAND_FILL[i as 0 | 1], null, 0.6);
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, this.handGlows[i]!, x, y, H * 0.13, 0.9);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = HAND_FILL[i as 0 | 1];
      ctx.beginPath();
      ctx.arc(x, y, H * 0.034, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(3, H * 0.007);
      ctx.beginPath();
      ctx.arc(x, y, H * GLOBOS.hand, 0, TAU);
      ctx.stroke();
    }
    this.impact.rings(ctx);
    this.impact.end(s, calm);
  }
}
