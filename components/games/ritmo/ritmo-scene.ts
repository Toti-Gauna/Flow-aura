import type { MotionGame } from "@/components/games/motion/motion-stage";
import {
  accuracy,
  advance,
  comboMultiplier,
  createRitmo,
  grade,
  JUDGE,
  padAt,
  RITMO,
  RITMO_PADS,
  strike,
  type RitmoState,
} from "@/lib/games/ritmo/ritmo";
import { trackById, type RitmoTrack, type TrackId } from "@/lib/games/ritmo/tracks";

import { hitSpark, Sequencer } from "./synth";
import { setGameAudioMuted } from "../sable/kit/audio";
import {
  Backdrop,
  dust,
  glowSprite,
  HudSync,
  Impact,
  Particles,
  Popups,
  softBlob,
  stamp,
  TAU,
  vignette,
  type Scene,
  type Surface,
} from "../sable/kit/canvas";
import { createHandPoints, readHands } from "../sable/kit/hands";

export interface RitmoOptions {
  track: TrackId;
  labels: {
    perfect: string;
    good: string;
    miss: string;
    combo: (count: number, multiplier: number) => string;
    accuracy: string;
    grade: string;
    bestCombo: string;
    perfects: string;
  };
}

/** Color de cada carril ("r,g,b"), de izquierda a derecha. */
const LANE_RGB = ["217,70,239", "129,140,248", "56,189,248", "0,221,179"] as const;
const KEYS: Record<string, number> = { d: 0, f: 1, j: 2, k: 3 };
/** Punto de fuga de los carriles (fracción del ancho y del alto). */
const VX = 0.5;
const VY = 0.27;
/** Lo que tarda en llegar el movimiento de la mano por la cámara (s). */
const CAMERA_LATENCY = 0.07;
/** Golpe con la mano ya apoyada: velocidad mínima (altos/s) y pausa entre golpes (s). */
const RESTRIKE_SPEED = 1.3;
const RESTRIKE_GAP = 0.2;

export class RitmoScene implements Scene<RitmoOptions> {
  private track: RitmoTrack = trackById("brisa");
  private state: RitmoState = createRitmo(this.track);
  private sequencer = new Sequencer(this.track);
  private readonly hands = createHandPoints();
  private readonly handLane: [number, number] = [-1, -1];
  private readonly handAt: [number, number] = [0, 0];
  private readonly particles = new Particles(360);
  private readonly popups = new Popups(8);
  private readonly backdrop = new Backdrop();
  private readonly hud = new HudSync();
  private readonly hudExtra: { time?: number; note?: string } = {};
  private readonly glows = LANE_RGB.map((rgb) => glowSprite(rgb));
  private readonly white = glowSprite("255,255,255", 0.3);
  private readonly padHit = new Float32Array(4);
  private readonly padMiss = new Float32Array(4);
  private readonly queue: number[] = [];
  private aspect = 16 / 9;
  private finished = false;
  private live = false;
  private muted: boolean | null = null;
  private readonly onKey = (event: KeyboardEvent) => {
    if (!this.live || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const lane = KEYS[event.key.toLowerCase()];
    if (lane !== undefined && this.queue.length < 8) this.queue.push(lane);
  };

  constructor() {
    window.addEventListener("keydown", this.onKey);
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKey);
  }

  resize(s: Surface): void {
    this.aspect = s.w / s.h;
    this.backdrop.build(s, (ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#0b0420");
      sky.addColorStop(0.5, "#150a35");
      sky.addColorStop(1, "#04060f");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      softBlob(ctx, w * VX, h * VY, w * 0.42, h * 0.5, "217,70,239", 0.3);
      softBlob(ctx, w * VX, h * VY, w * 0.16, h * 0.2, "255,255,255", 0.22);
      softBlob(ctx, w * 0.08, h * 0.95, w * 0.4, h * 0.4, "0,221,179", 0.2);
      softBlob(ctx, w * 0.92, h * 0.95, w * 0.4, h * 0.4, "56,189,248", 0.2);
      dust(ctx, w, h * 0.6, Math.round((w * h) / 12000), 23, 0.45);
      // Carriles: haces que salen del punto de fuga y se abren hasta cada parche.
      ctx.globalCompositeOperation = "lighter";
      const vx = w * VX;
      const vy = h * VY;
      RITMO_PADS.forEach((pad, lane) => {
        const px = w * pad.fx;
        const py = h * pad.y;
        const length = Math.hypot(px - vx, py - vy);
        const nx = (-(py - vy) / length) * h * RITMO.padRadius * 0.82;
        const ny = ((px - vx) / length) * h * RITMO.padRadius * 0.82;
        const beam = ctx.createLinearGradient(vx, vy, px, py);
        beam.addColorStop(0, `rgba(${LANE_RGB[lane]},0)`);
        beam.addColorStop(0.25, `rgba(${LANE_RGB[lane]},0.07)`);
        beam.addColorStop(1, `rgba(${LANE_RGB[lane]},0.3)`);
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(vx + nx * 0.04, vy + ny * 0.04);
        ctx.lineTo(px + nx, py + ny);
        ctx.lineTo(px - nx, py - ny);
        ctx.lineTo(vx - nx * 0.04, vy - ny * 0.04);
        ctx.closePath();
        ctx.fill();
        // Bordes finos del carril.
        ctx.strokeStyle = `rgba(${LANE_RGB[lane]},0.35)`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.lineTo(px + nx, py + ny);
        ctx.moveTo(vx, vy);
        ctx.lineTo(px - nx, py - ny);
        ctx.stroke();
      });
      ctx.globalCompositeOperation = "source-over";
      vignette(ctx, w, h, 0.45);
    });
  }

  reset(_game: MotionGame, options: RitmoOptions): void {
    this.track = trackById(options.track);
    this.state = createRitmo(this.track);
    this.sequencer = new Sequencer(this.track);
    this.particles.clear();
    this.popups.clear();
    this.padHit.fill(0);
    this.padMiss.fill(0);
    this.queue.length = 0;
    this.handLane[0] = this.handLane[1] = -1;
    this.finished = false;
    this.hud.reset();
    this.hands[0].visible = this.hands[1].visible = false;
  }

  private readonly impact = new Impact();

  private hit(lane: number, t: number, s: Surface, game: MotionGame, options: RitmoOptions): void {
    const judge = strike(this.state, lane, t);
    const pad = RITMO_PADS[lane]!;
    const x = pad.fx * s.w;
    const y = pad.y * s.h;
    if (judge === JUDGE.pending) {
      this.padHit[lane] = Math.max(this.padHit[lane]!, 0.35);
      return;
    }
    const perfect = judge === JUDGE.perfect;
    this.padHit[lane] = 1;
    this.particles.burst(
      x,
      y,
      game.reducedMotion || game.lite ? 8 : perfect ? 26 : 14,
      s.h * 0.7,
      0.55,
      s.h * 0.03,
      lane,
    );
    if (perfect)
      this.particles.burst(x, y, game.reducedMotion ? 3 : 8, s.h * 1.1, 0.35, s.h * 0.012, 4);
    this.popups.spawn(
      perfect ? options.labels.perfect : options.labels.good,
      x,
      y - s.h * (RITMO.padRadius + 0.05),
      Math.max(24, s.h * 0.05),
      perfect ? "#ffffff" : "#c7d2fe",
    );
    // Sin temblor ni pausa: acá manda el compás. Solo luz y una onda en el parche.
    this.impact.ring(
      x,
      y,
      s.h * RITMO.padRadius * (perfect ? 2.1 : 1.6),
      perfect ? "#ffffff" : "#c7d2fe",
    );
    if (perfect) this.impact.light(0.07);
    if (!game.muted) hitSpark(this.track, perfect);
  }

  frame(s: Surface, dt: number, _now: number, game: MotionGame, options: RitmoOptions): void {
    const { ctx } = s;
    const H = s.h;
    const state = this.state;
    const sequencer = this.sequencer;
    if (game.muted !== this.muted) {
      this.muted = game.muted;
      setGameAudioMuted(game.muted);
    }
    this.live = game.playing && !this.finished;
    sequencer.tick(this.live);

    if (this.live && dt > 0) {
      const t = sequencer.position;
      // Teclado: D F J K.
      for (let i = 0; i < this.queue.length; i++) this.hit(this.queue[i]!, t, s, game, options);
      this.queue.length = 0;
      // Manos: golpea al entrar al parche, o al moverse rápido estando adentro.
      readHands(game.controls.current, this.aspect, dt, this.hands, false);
      const handTime = t - (game.camera ? CAMERA_LATENCY : 0);
      for (let i = 0; i < 2; i++) {
        const hand = this.hands[i]!;
        const lane = hand.visible ? padAt(hand.x, hand.y, this.aspect) : -1;
        const entered = lane >= 0 && lane !== this.handLane[i];
        const again =
          lane >= 0 &&
          !entered &&
          hand.speed > RESTRIKE_SPEED &&
          t - this.handAt[i]! > RESTRIKE_GAP;
        if (entered || again) {
          this.handAt[i] = t;
          this.hit(lane, handTime, s, game, options);
        }
        this.handLane[i] = lane;
      }
      const missed = advance(state, t);
      if (missed > 0) {
        for (let lane = 0; lane < 4; lane++) {
          // El último fallo marca su parche.
          const note = state.notes[state.cursor - 1];
          if (note && note.lane === lane) {
            this.padMiss[lane] = 1;
            const pad = RITMO_PADS[lane]!;
            this.popups.spawn(
              options.labels.miss,
              pad.fx * s.w,
              pad.y * H - H * (RITMO.padRadius + 0.05),
              Math.max(20, H * 0.04),
              "#fda4af",
            );
          }
        }
      }
      const extra = this.hudExtra;
      extra.time = Math.max(0, state.duration - t);
      extra.note =
        state.combo >= 3
          ? options.labels.combo(state.combo, comboMultiplier(state.combo))
          : undefined;
      this.hud.push(game, state.score, extra);
      if (state.over) {
        this.finished = true;
        const percent = accuracy(state);
        game.finish({
          score: state.score,
          stats: [
            { label: options.labels.grade, value: grade(percent) },
            { label: options.labels.accuracy, value: `${percent.toLocaleString("es-AR")} %` },
            { label: options.labels.bestCombo, value: `×${state.bestCombo}` },
            { label: options.labels.perfects, value: String(state.perfect) },
          ],
        });
      }
    }
    this.impact.step(dt, true);
    if (dt > 0) {
      this.particles.step(dt, 0, 2.2);
      this.popups.step(dt);
      for (let lane = 0; lane < 4; lane++) {
        this.padHit[lane] = Math.max(0, this.padHit[lane]! - dt * 3.5);
        this.padMiss[lane] = Math.max(0, this.padMiss[lane]! - dt * 2.5);
      }
    }

    // ── Dibujo ──
    this.backdrop.draw(s);
    const vx = s.w * VX;
    const vy = H * VY;
    const phase = sequencer.beatPhase();
    // Metrónomo visual: el pulso late en el punto de fuga y en los parches (también sin sonido).
    const beat = game.reducedMotion ? 0.3 : Math.pow(1 - phase, 3);
    ctx.globalCompositeOperation = "lighter";
    stamp(ctx, this.white, vx, vy, H * (0.07 + beat * 0.07), 0.35 + beat * 0.5);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = Math.max(1.5, H * 0.003);
    ctx.globalAlpha = 0.25 + (1 - phase) * 0.5;
    ctx.beginPath();
    ctx.arc(vx, vy, H * (0.03 + phase * 0.05), 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Parches.
    const padR = H * RITMO.padRadius;
    for (let lane = 0; lane < 4; lane++) {
      const pad = RITMO_PADS[lane]!;
      const x = pad.fx * s.w;
      const y = pad.y * H;
      const hit = this.padHit[lane]!;
      const held = this.handLane[0] === lane || this.handLane[1] === lane;
      ctx.globalCompositeOperation = "lighter";
      stamp(
        ctx,
        this.glows[lane]!,
        x,
        y,
        padR * (1.5 + hit * 0.9 + beat * 0.12),
        0.3 + hit * 0.7 + (held ? 0.2 : 0),
      );
      if (this.padMiss[lane]! > 0.01)
        stamp(ctx, glowSprite("244,63,94"), x, y, padR * 1.6, this.padMiss[lane]! * 0.6);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(8,6,24,0.55)";
      ctx.beginPath();
      ctx.arc(x, y, padR * 0.86, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgb(${LANE_RGB[lane]})`;
      ctx.lineWidth = Math.max(3, H * 0.008) * (1 + hit * 0.6);
      ctx.beginPath();
      ctx.arc(x, y, padR * 0.86, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = Math.max(1.5, H * 0.003);
      ctx.beginPath();
      ctx.arc(x, y, padR * 0.58, 0, TAU);
      ctx.stroke();
    }

    // Notas: discos de luz que crecen al acercarse; un aro se cierra sobre el parche.
    const t = sequencer.position;
    for (let i = state.cursor; i < state.notes.length; i++) {
      const note = state.notes[i]!;
      const ahead = note.t - t;
      if (ahead > RITMO.travel) break;
      if (note.judge !== JUDGE.pending) continue;
      const f = 1 - ahead / RITMO.travel;
      // Perspectiva: lejos avanza despacio en pantalla, cerca rápido.
      const e = f <= 0 ? 0 : f * f * (0.35 + 0.65 * f);
      const pad = RITMO_PADS[note.lane]!;
      const x = vx + (pad.fx * s.w - vx) * e;
      const y = vy + (pad.y * H - vy) * e;
      const r = padR * (0.1 + 0.48 * Math.min(1.15, e));
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, this.glows[note.lane]!, x, y, r * 2.4, 0.9);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgb(${LANE_RGB[note.lane]})`;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.72, 0, TAU);
      ctx.fill();
      if (f > 0.45 && f < 1.1) {
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.globalAlpha = Math.min(1, (f - 0.45) * 3);
        ctx.lineWidth = Math.max(2, H * 0.004);
        ctx.beginPath();
        ctx.arc(pad.fx * s.w, pad.y * H, padR * (0.86 + Math.max(0, 1 - f) * 1.6), 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    this.particles.draw(ctx, this.glowList);

    // Manos.
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 2; i++) {
      const hand = this.hands[i]!;
      if (!hand.visible) continue;
      stamp(ctx, this.white, hand.x * H, hand.y * H, H * 0.06, 0.9);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < 2; i++) {
      const hand = this.hands[i]!;
      if (!hand.visible) continue;
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = Math.max(2, H * 0.004);
      ctx.beginPath();
      ctx.arc(hand.x * H, hand.y * H, H * 0.022, 0, TAU);
      ctx.stroke();
    }
    this.impact.rings(ctx);
    this.popups.draw(ctx, s.font, game.reducedMotion);
    this.impact.end(s, game.reducedMotion);
  }

  private readonly glowList: readonly HTMLCanvasElement[] = [...this.glows, this.white];
}
