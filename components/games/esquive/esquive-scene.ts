import type { MotionGame } from "@/components/games/motion/motion-stage";
import {
  createEsquive,
  ESQUIVE,
  ESQUIVE_EVENT,
  nearestWall,
  resetEsquive,
  stepEsquive,
  streakMultiplier,
  WALL,
  type EsquiveState,
  type Wall,
} from "@/lib/games/esquive/esquive";

import { HeadTracker } from "./head";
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
  vignette,
  type Scene,
  type Surface,
} from "../sable/kit/canvas";

export interface EsquiveOptions {
  labels: {
    duck: string;
    streak: (multiplier: number) => string;
    passed: string;
    shards: string;
    bestStreak: string;
    time: string;
  };
}

/** Perspectiva: cuánto se achica lo que está al fondo. */
const DEPTH = 7;
/** Medio ancho y medio alto del túnel, en unidades del mundo. */
const HALF_W = 1.25;
const HALF_H = 0.62;
const RINGS = 12;
const STREAKS = 18;
const scaleAt = (z: number) => 1 / (1 + Math.max(0, z) * DEPTH);

export class EsquiveScene implements Scene<EsquiveOptions> {
  private readonly state: EsquiveState = createEsquive(1);
  private readonly head = new HeadTracker();
  private readonly particles = new Particles(240);
  private readonly popups = new Popups(8);
  private readonly backdrop = new Backdrop();
  private readonly hud = new HudSync();
  private readonly hudExtra: { lives?: number; maxLives?: number; note?: string } = {};
  private readonly glows = [
    glowSprite("0,221,179"),
    glowSprite("255,255,255", 0.3),
    glowSprite("56,189,248"),
  ];
  private readonly danger = glowSprite("244,63,94");
  private readonly order: Wall[] = [];
  private readonly impact = new Impact();
  private hurt = 0;
  private duckView = 0;
  /** Inclinación de la nave (rad), según hacia dónde se está moviendo. */
  private tilt = 0;
  private lastX = 0;
  private finished = false;
  private target = "";
  private cue = 0;

  resize(s: Surface): void {
    this.backdrop.build(s, (ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#050718");
      sky.addColorStop(0.5, "#0b0f2e");
      sky.addColorStop(1, "#03050d");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      softBlob(ctx, w / 2, h / 2, w * 0.3, h * 0.36, "99,102,241", 0.5);
      softBlob(ctx, w / 2, h / 2, w * 0.1, h * 0.12, "186,230,253", 0.55);
      dust(ctx, w, h, Math.round((w * h) / 16000), 41, 0.35);
      vignette(ctx, w, h, 0.4);
    });
  }

  reset(game: MotionGame): void {
    resetEsquive(this.state, (Date.now() ^ (game.run * 4409)) >>> 0);
    this.head.calibrate();
    this.particles.clear();
    this.popups.clear();
    this.impact.reset();
    this.hurt = this.duckView = 0;
    this.finished = false;
    this.hud.reset();
  }

  dispose(): void {
    this.head.release();
  }

  frame(s: Surface, elapsed: number, now: number, game: MotionGame, options: EsquiveOptions): void {
    const { ctx } = s;
    const dt = this.impact.step(elapsed, game.reducedMotion);
    const state = this.state;
    const W = s.w;
    const H = s.h;
    this.head.update(game.camera && (game.playing || game.phase === "countdown"), dt, now);

    if (game.playing && dt > 0 && !this.finished) {
      const controls = game.controls.current;
      // Agacharse: la cabeza más baja que al empezar; sin cara, manos abajo o flecha abajo.
      const duck = Math.max(this.head.seen ? this.head.duck : 0, -controls.pitch);
      const count = stepEsquive(state, controls.lean, duck, dt);
      for (let i = 0; i < count; i++) {
        const type = state.events[i]!;
        if (type === ESQUIVE_EVENT.hit) {
          this.hurt = 1;
          this.impact.hit(1, "255,90,110");
          game.sound("crash");
        } else if (type === ESQUIVE_EVENT.shard) {
          this.particles.burst(
            W / 2,
            H * 0.62,
            game.reducedMotion || game.lite ? 8 : 22,
            H * 0.9,
            0.6,
            H * 0.03,
            0,
            2,
          );
          this.popups.spawn(
            `+${state.eventValues[i]!}`,
            W / 2,
            H * 0.5,
            Math.max(26, H * 0.06),
            "#99f6e4",
          );
          this.impact.hit(0.3, "153,246,228");
          this.impact.ring(W / 2, H * 0.62, H * 0.24, "#99f6e4");
          game.sound("coin");
        } else if (type === ESQUIVE_EVENT.pass) {
          this.impact.light(0.06, "190,220,255");
          if (state.streak % ESQUIVE.streakStep === 0) game.sound("ring");
          else game.sound("tick");
        }
      }
      const multiplier = streakMultiplier(state.streak);
      const extra = this.hudExtra;
      extra.lives = state.lives;
      extra.maxLives = ESQUIVE.lives;
      extra.note = multiplier > 1 ? options.labels.streak(multiplier) : undefined;
      this.hud.push(game, state.score, extra);

      // Para los tests y los lectores de estado: hacia dónde hay que ir.
      const next = nearestWall(state);
      const dir =
        !next || next.kind === WALL.beam
          ? 0
          : Math.abs(next.gapX - state.px) < 0.08
            ? 0
            : next.gapX > state.px
              ? 1
              : -1;
      const tag = dir * 2 + (next?.kind === WALL.beam ? 10 : 0);
      if (tag !== this.cue) {
        this.cue = tag;
        this.target = `${dir},${next?.kind === WALL.beam ? 1 : 0}`;
        s.canvas.dataset.target = this.target;
      }

      if (state.over) {
        this.finished = true;
        game.finish({
          score: state.score,
          stats: [
            { label: options.labels.passed, value: String(state.passed) },
            { label: options.labels.shards, value: String(state.shards) },
            { label: options.labels.bestStreak, value: String(state.bestStreak) },
            { label: options.labels.time, value: `${Math.round(state.time)} s` },
          ],
        });
      }
    }
    if (dt > 0) {
      this.particles.step(dt, 0, 2);
      this.popups.step(dt);
      this.hurt = Math.max(0, this.hurt - dt * 1.2);
      this.duckView += ((state.ducking ? 1 : 0) - this.duckView) * Math.min(1, dt * 12);
      const lean = Math.max(-0.22, Math.min(0.22, ((state.px - this.lastX) / dt) * 0.2));
      this.tilt += (lean - this.tilt) * Math.min(1, dt * 10);
      this.lastX = state.px;
    }

    // ── Dibujo: primera persona. El mundo se corre al revés que el cuerpo. ──
    this.impact.begin(s, game.reducedMotion);
    this.backdrop.draw(s);
    const unit = H * 0.8;
    const cx = W / 2;
    const cy = H * 0.5;
    const camX = state.px;
    const camY = this.duckView * 0.26;
    const calm = game.reducedMotion;

    // Marcos del túnel, del fondo hacia acá.
    ctx.globalCompositeOperation = "lighter";
    const scroll = (state.distance * 2.4) % 1;
    for (let i = RINGS; i >= 0; i--) {
      const z = (i - scroll) / RINGS;
      if (z <= 0.002) continue;
      const k = scaleAt(z * 1.25) * unit;
      const x0 = cx + (-HALF_W - camX) * k;
      const x1 = cx + (HALF_W - camX) * k;
      const y0 = cy + (-HALF_H - camY) * k;
      const y1 = cy + (HALF_H - camY) * k;
      const near = 1 - z;
      ctx.strokeStyle = i % 2 === 0 ? "rgb(99,102,241)" : "rgb(56,189,248)";
      ctx.globalAlpha = 0.12 + near * 0.5;
      ctx.lineWidth = 1 + near * near * H * 0.012;
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    }
    // Aristas y líneas del piso, hacia el punto de fuga.
    const kFar = scaleAt(1.25) * unit;
    const kNear = unit;
    ctx.strokeStyle = "rgb(129,140,248)";
    ctx.lineWidth = Math.max(1.5, H * 0.003);
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    for (let i = -4; i <= 4; i++) {
      const wx = (i / 4) * HALF_W;
      ctx.moveTo(cx + (wx - camX) * kFar, cy + (HALF_H - camY) * kFar);
      ctx.lineTo(cx + (wx - camX) * kNear, cy + (HALF_H - camY) * kNear);
      if (Math.abs(i) === 4) {
        ctx.moveTo(cx + (wx - camX) * kFar, cy + (-HALF_H - camY) * kFar);
        ctx.lineTo(cx + (wx - camX) * kNear, cy + (-HALF_H - camY) * kNear);
      }
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Paredes, de la más lejana a la más cercana.
    const order = this.order;
    order.length = 0;
    for (const wall of state.walls) {
      if (!wall.active) continue;
      let at = order.length;
      while (at > 0 && order[at - 1]!.z < wall.z) at--;
      order.splice(at, 0, wall);
    }
    for (let n = 0; n < order.length; n++) {
      const wall = order[n]!;
      const k = scaleAt(wall.z * 1.25) * unit;
      const near = 1 - wall.z;
      const x0 = cx + (-HALF_W - camX) * k;
      const x1 = cx + (HALF_W - camX) * k;
      const y0 = cy + (-HALF_H - camY) * k;
      const y1 = cy + (HALF_H - camY) * k;
      const alpha = 0.3 + near * near * 0.7;
      const line = Math.max(1, k * 0.012);
      if (wall.kind === WALL.beam) {
        // Viga: una reja de láser rosa de arriba hasta la altura del pecho; se pasa por abajo.
        const bottom = cy + (0.16 - camY) * k;
        ctx.fillStyle = "rgb(236,72,153)";
        ctx.globalAlpha = alpha * 0.22;
        ctx.fillRect(x0, y0, x1 - x0, bottom - y0);
        ctx.globalAlpha = alpha * 0.8;
        for (let i = 1; i <= 4; i++) {
          const y = y0 + ((bottom - y0) * i) / 5;
          ctx.fillRect(x0, y - line / 2, x1 - x0, line);
        }
        ctx.fillStyle = "rgb(253,224,71)";
        ctx.globalAlpha = Math.min(1, alpha * 1.4);
        ctx.fillRect(x0, bottom - Math.max(2, k * 0.035), x1 - x0, Math.max(2, k * 0.035));
        // Flechas hacia abajo.
        ctx.beginPath();
        for (let i = -2; i <= 2; i++) {
          const ax = cx + (i * 0.45 - camX) * k;
          const ay = bottom - k * 0.16;
          ctx.moveTo(ax - k * 0.07, ay - k * 0.07);
          ctx.lineTo(ax, ay);
          ctx.lineTo(ax + k * 0.07, ay - k * 0.07);
        }
        ctx.strokeStyle = "rgb(255,255,255)";
        ctx.lineWidth = Math.max(1.5, k * 0.02);
        ctx.stroke();
      } else {
        // Pared: dos rejas de láser con una puerta de luz en el medio (el hueco).
        const g0 = cx + (wall.gapX - wall.gapHalf - camX) * k;
        const g1 = cx + (wall.gapX + wall.gapHalf - camX) * k;
        ctx.fillStyle = n % 2 === 0 ? "rgb(99,102,241)" : "rgb(124,58,237)";
        ctx.globalAlpha = alpha * 0.2;
        ctx.fillRect(x0, y0, g0 - x0, y1 - y0);
        ctx.fillRect(g1, y0, x1 - g1, y1 - y0);
        ctx.globalAlpha = alpha * 0.75;
        const step = k * 0.14;
        for (let x = g0 - step; x > x0; x -= step) ctx.fillRect(x - line / 2, y0, line, y1 - y0);
        for (let x = g1 + step; x < x1; x += step) ctx.fillRect(x - line / 2, y0, line, y1 - y0);
        ctx.fillRect(x0, y0, g0 - x0, line * 1.5);
        ctx.fillRect(g1, y0, x1 - g1, line * 1.5);
        ctx.fillRect(x0, y1 - line * 1.5, g0 - x0, line * 1.5);
        ctx.fillRect(g1, y1 - line * 1.5, x1 - g1, line * 1.5);
        // El marco de la puerta, bien encendido, y su luz.
        const edge = Math.max(2, k * 0.03);
        ctx.fillStyle = "rgb(153,246,228)";
        ctx.globalAlpha = Math.min(1, alpha * 1.5);
        ctx.fillRect(g0 - edge, y0, edge, y1 - y0);
        ctx.fillRect(g1, y0, edge, y1 - y0);
        ctx.fillRect(g0, y0, g1 - g0, edge * 0.6);
        stamp(ctx, this.glows[0]!, (g0 + g1) / 2, y1, (g1 - g0) * 0.7, 0.2 + near * 0.3);
        if (wall.shard) {
          const sx = cx + (wall.shardX - camX) * k;
          const sy = cy + (0.12 - camY) * k;
          const r = k * 0.09;
          stamp(ctx, this.glows[0]!, sx, sy, r * 2.6, 0.5 + near * 0.5);
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = "rgb(153,246,228)";
          ctx.beginPath();
          ctx.moveTo(sx, sy - r);
          ctx.lineTo(sx + r * 0.6, sy);
          ctx.lineTo(sx, sy + r);
          ctx.lineTo(sx - r * 0.6, sy);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;

    // Líneas de velocidad desde el punto de fuga (no con movimiento reducido ni en `lite`).
    if (!calm && !game.lite) {
      const reach = Math.hypot(W, H) * 0.55;
      ctx.strokeStyle = "rgb(186,230,253)";
      ctx.lineWidth = Math.max(1, H * 0.002);
      for (let i = 0; i < STREAKS; i++) {
        const p = (state.distance * 1.7 + i * 0.381) % 1;
        const angle = i * 2.399;
        const r0 = reach * (0.18 + p * 0.82);
        const r1 = r0 + reach * 0.07 * p;
        ctx.globalAlpha = p * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
        ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Tu nave: del ancho de tu cuerpo, se ladea al moverte, se aplasta al agacharte y titila
    // con el escudo después de un choque.
    const bodyW = ESQUIVE.body * unit;
    const baseY = H * (0.89 + this.duckView * 0.03);
    const blink = state.shield > 0 && !calm ? 0.55 + 0.4 * Math.sin(now / 60) : 1;
    stamp(ctx, this.glows[2]!, cx, baseY + bodyW * 0.3, bodyW * 2.6, 0.75);
    stamp(ctx, this.glows[0]!, cx - bodyW * 0.5, baseY + bodyW * 0.42, bodyW * 0.7, blink);
    stamp(ctx, this.glows[0]!, cx + bodyW * 0.5, baseY + bodyW * 0.42, bodyW * 0.7, blink);
    ctx.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.rotate(calm ? 0 : this.tilt);
    ctx.scale(1, 1 - this.duckView * 0.4);
    ctx.globalAlpha = blink;
    ctx.fillStyle = state.shield > 0 ? "rgb(251,113,133)" : "rgb(56,189,248)";
    ctx.beginPath();
    ctx.moveTo(-bodyW, bodyW * 0.34);
    ctx.lineTo(0, -bodyW * 0.2);
    ctx.lineTo(bodyW, bodyW * 0.34);
    ctx.lineTo(0, bodyW * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = state.shield > 0 ? "rgb(255,228,230)" : "rgb(240,249,255)";
    ctx.beginPath();
    ctx.moveTo(0, -bodyW * 0.85);
    ctx.lineTo(bodyW * 0.26, bodyW * 0.16);
    ctx.lineTo(0, bodyW * 0.36);
    ctx.lineTo(-bodyW * 0.26, bodyW * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgb(12,74,110)";
    ctx.beginPath();
    ctx.moveTo(0, -bodyW * 0.42);
    ctx.lineTo(bodyW * 0.1, -bodyW * 0.02);
    ctx.lineTo(0, bodyW * 0.1);
    ctx.lineTo(-bodyW * 0.1, -bodyW * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;

    this.particles.draw(ctx, this.glows);

    // Aviso de viga: grande y legible desde lejos.
    const next = nearestWall(state);
    if (next && next.kind === WALL.beam && next.z < 0.75 && game.playing) {
      ctx.font = `600 ${Math.round(Math.max(30, H * 0.075))}px ${s.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fde047";
      ctx.globalAlpha = 0.95;
      ctx.fillText(options.labels.duck, cx, H * 0.74);
      ctx.globalAlpha = 1;
    }
    this.impact.rings(ctx);
    this.popups.draw(ctx, s.font, calm);

    if (this.hurt > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, this.danger, cx, H / 2, Math.max(W, H) * 0.8, this.hurt * (calm ? 0.25 : 0.6));
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    this.impact.end(s, calm);
  }
}
