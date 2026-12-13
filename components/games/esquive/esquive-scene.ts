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
  private flash = 0;
  private hurt = 0;
  private duckView = 0;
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
    this.flash = this.hurt = this.duckView = 0;
    this.finished = false;
    this.hud.reset();
  }

  dispose(): void {
    this.head.release();
  }

  frame(s: Surface, dt: number, now: number, game: MotionGame, options: EsquiveOptions): void {
    const { ctx } = s;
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
          this.flash = 0.3;
          game.sound("crash");
        } else if (type === ESQUIVE_EVENT.shard) {
          this.particles.burst(
            W / 2,
            H * 0.62,
            game.reducedMotion ? 8 : 22,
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
          game.sound("coin");
        } else if (type === ESQUIVE_EVENT.pass) {
          this.flash = Math.max(this.flash, 0.05);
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
      this.flash = Math.max(0, this.flash - dt * 1.6);
      this.hurt = Math.max(0, this.hurt - dt * 1.2);
      this.duckView += ((state.ducking ? 1 : 0) - this.duckView) * Math.min(1, dt * 12);
    }

    // ── Dibujo: primera persona. El mundo se corre al revés que el cuerpo. ──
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
      const alpha = 0.16 + near * near * 0.5;
      if (wall.kind === WALL.beam) {
        // Viga: tapa de arriba hasta la altura del pecho; se pasa por abajo.
        const bottom = cy + (0.16 - camY) * k;
        ctx.fillStyle = "rgb(236,72,153)";
        ctx.globalAlpha = alpha;
        ctx.fillRect(x0, y0, x1 - x0, bottom - y0);
        ctx.fillStyle = "rgb(253,224,71)";
        ctx.globalAlpha = Math.min(1, alpha * 2.4);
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
        const g0 = cx + (wall.gapX - wall.gapHalf - camX) * k;
        const g1 = cx + (wall.gapX + wall.gapHalf - camX) * k;
        ctx.fillStyle = n % 2 === 0 ? "rgb(99,102,241)" : "rgb(79,70,229)";
        ctx.globalAlpha = alpha;
        ctx.fillRect(x0, y0, g0 - x0, y1 - y0);
        ctx.fillRect(g1, y0, x1 - g1, y1 - y0);
        // Bordes del hueco, bien encendidos.
        const edge = Math.max(2, k * 0.03);
        ctx.fillStyle = "rgb(125,211,252)";
        ctx.globalAlpha = Math.min(1, alpha * 2.6);
        ctx.fillRect(g0 - edge, y0, edge, y1 - y0);
        ctx.fillRect(g1, y0, edge, y1 - y0);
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

    // Tu aura: una base de luz en el piso, del ancho de tu cuerpo, y el escudo tras un choque.
    const bodyW = ESQUIVE.body * unit;
    const baseY = H * (0.9 + this.duckView * 0.03);
    stamp(ctx, this.glows[2]!, cx, baseY, bodyW * 2.4, 0.8);
    ctx.globalAlpha = state.shield > 0 && !calm ? 0.45 + 0.4 * Math.sin(now / 60) : 0.95;
    ctx.fillStyle = state.shield > 0 ? "rgb(253,164,175)" : "rgb(224,242,254)";
    ctx.beginPath();
    ctx.moveTo(cx - bodyW, baseY + H * 0.012);
    ctx.lineTo(cx, baseY - H * (0.05 - this.duckView * 0.03));
    ctx.lineTo(cx + bodyW, baseY + H * 0.012);
    ctx.lineTo(cx, baseY - H * 0.004);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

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
    this.popups.draw(ctx, s.font, calm);

    if (this.hurt > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, this.danger, cx, H / 2, Math.max(W, H) * 0.8, this.hurt * (calm ? 0.25 : 0.6));
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    const flash = calm ? Math.min(0.05, this.flash) : this.flash;
    if (flash > 0.004) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = flash;
      ctx.fillStyle = this.hurt > 0.3 ? "rgb(255,90,110)" : "rgb(190,220,255)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  }
}
