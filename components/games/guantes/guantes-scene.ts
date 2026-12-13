import type { MotionGame } from "@/components/games/motion/motion-stage";
import {
  BLOW,
  createGuantes,
  energyMeter,
  GUANTES,
  GUANTES_EVENT,
  punchAccuracy,
  resetGuantes,
  stepGuantes,
  type Fist,
  type GuantesState,
} from "@/lib/games/guantes/guantes";

import { HeadTracker } from "../esquive/head";
import {
  Backdrop,
  dust,
  glowSprite,
  HudSync,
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

export interface GuantesOptions {
  labels: {
    left: string;
    right: string;
    dodge: [string, string, string];
    dodged: string;
    taken: string;
    rest: string;
    round: (round: number, total: number) => string;
    note: (round: number, total: number, combo: number) => string;
    energy: string;
    punches: string;
    accuracy: string;
    dodges: string;
    energyStat: string;
  };
}

/** Mano izquierda roja, derecha violeta. */
const HAND_RGB = ["239,68,68", "139,92,246"] as const;
const HAND_SOLID = ["rgb(248,113,113)", "rgb(167,139,250)"] as const;

export class GuantesScene implements Scene<GuantesOptions> {
  private readonly state: GuantesState = createGuantes(1);
  private readonly head = new HeadTracker();
  private readonly hands = createHandPoints();
  private readonly fists: [Fist, Fist] = [
    { x: 0, y: 0, speed: 0, thrust: 0, fist: false, visible: false },
    { x: 0, y: 0, speed: 0, thrust: 0, fist: false, visible: false },
  ];
  private readonly particles = new Particles(320);
  private readonly popups = new Popups(8);
  private readonly backdrop = new Backdrop();
  private readonly hud = new HudSync();
  private readonly hudExtra: { time?: number; meter?: number; meterLabel?: string; note?: string } =
    {};
  private readonly glows = [
    glowSprite(HAND_RGB[0]),
    glowSprite(HAND_RGB[1]),
    glowSprite("255,255,255", 0.3),
  ];
  private readonly amber = glowSprite("250,204,21");
  private aspect = 16 / 9;
  private flash = 0;
  private hurt = 0;
  private punch: [number, number] = [0, 0];
  private finished = false;
  private target = "";
  private note = "";
  private noteKey = -1;

  resize(s: Surface): void {
    this.aspect = s.w / s.h;
    this.state.aspect = this.aspect;
    this.backdrop.build(s, (ctx, w, h) => {
      const wall = ctx.createLinearGradient(0, 0, 0, h);
      wall.addColorStop(0, "#0d0714");
      wall.addColorStop(0.6, "#1a0b22");
      wall.addColorStop(1, "#07040c");
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, w, h);
      // Un foco arriba y dos luces de costado, una de cada color de guante.
      softBlob(ctx, w * 0.5, h * -0.05, w * 0.5, h * 0.75, "255,236,214", 0.5);
      softBlob(ctx, w * 0.02, h * 0.55, w * 0.4, h * 0.6, HAND_RGB[0], 0.3);
      softBlob(ctx, w * 0.98, h * 0.55, w * 0.4, h * 0.6, HAND_RGB[1], 0.34);
      dust(ctx, w, h * 0.7, Math.round((w * h) / 14000), 61, 0.3);
      // La lona: un piso en perspectiva con brillo, y las cuerdas del ring.
      const floor = ctx.createLinearGradient(0, h * 0.78, 0, h);
      floor.addColorStop(0, "rgba(255,255,255,0.12)");
      floor.addColorStop(1, "rgba(255,255,255,0.02)");
      ctx.fillStyle = floor;
      ctx.beginPath();
      ctx.moveTo(w * 0.12, h * 0.78);
      ctx.lineTo(w * 0.88, h * 0.78);
      ctx.lineTo(w * 1.1, h);
      ctx.lineTo(-w * 0.1, h);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const y = h * (0.42 + i * 0.12);
        const rope = ctx.createLinearGradient(0, 0, w, 0);
        rope.addColorStop(0, `rgba(${HAND_RGB[0]},0.5)`);
        rope.addColorStop(0.5, "rgba(255,255,255,0.16)");
        rope.addColorStop(1, `rgba(${HAND_RGB[1]},0.5)`);
        ctx.strokeStyle = rope;
        ctx.lineWidth = Math.max(2, h * 0.005);
        ctx.beginPath();
        ctx.moveTo(0, y - h * 0.02);
        ctx.quadraticCurveTo(w / 2, y + h * 0.025, w, y - h * 0.02);
        ctx.stroke();
      }
      vignette(ctx, w, h, 0.55);
    });
  }

  reset(game: MotionGame): void {
    resetGuantes(this.state, (Date.now() ^ (game.run * 3571)) >>> 0, this.aspect);
    this.head.calibrate();
    this.particles.clear();
    this.popups.clear();
    this.flash = this.hurt = 0;
    this.finished = false;
    this.hud.reset();
    this.noteKey = -1;
    this.hands[0].visible = this.hands[1].visible = false;
    this.fists[0].visible = this.fists[1].visible = false;
  }

  dispose(): void {
    this.head.release();
  }

  frame(s: Surface, dt: number, now: number, game: MotionGame, options: GuantesOptions): void {
    const { ctx } = s;
    const W = s.w;
    const H = s.h;
    const state = this.state;
    const calm = game.reducedMotion;
    this.head.update(game.camera && (game.playing || game.phase === "countdown"), dt, now);

    if (game.playing && dt > 0 && !this.finished) {
      const controls = game.controls.current;
      readHands(controls, this.aspect, dt, this.hands, false);
      for (let i = 0; i < 2; i++) {
        const hand = this.hands[i]!;
        const fist = this.fists[i]!;
        fist.visible = hand.visible;
        fist.x = hand.x;
        fist.y = hand.y;
        fist.speed = hand.speed;
        fist.thrust = hand.virtual ? 0 : hand.thrust;
        fist.fist = hand.fist;
      }
      // Con la cámara las manos están pegando: agacharse sale solo de la cabeza.
      const duck = game.camera ? (this.head.seen ? this.head.duck : 0) : -controls.pitch;
      const count = stepGuantes(state, this.fists, controls.lean, duck, dt);
      for (let i = 0; i < count; i++) {
        const event = state.events[i]!;
        const x = event.x * H;
        const y = event.y * H;
        switch (event.type) {
          case GUANTES_EVENT.hit:
            this.particles.burst(x, y, calm ? 8 : 24, H * 0.9, 0.5, H * 0.03, event.hand);
            this.particles.burst(x, y, calm ? 3 : 8, H * 1.3, 0.3, H * 0.012, 2);
            this.popups.spawn(`+${event.value}`, x, y - H * 0.13, Math.max(24, H * 0.05));
            this.punch[event.hand as 0 | 1] = 1;
            this.flash = Math.max(this.flash, 0.06);
            game.sound("hit");
            break;
          case GUANTES_EVENT.miss:
            game.sound("miss");
            break;
          case GUANTES_EVENT.warn:
            game.sound("boost");
            break;
          case GUANTES_EVENT.dodge:
            this.popups.spawn(
              `${options.labels.dodged}  +${event.value}`,
              W / 2,
              H * 0.36,
              Math.max(30, H * 0.07),
              "#fde68a",
            );
            game.sound("ring");
            break;
          case GUANTES_EVENT.taken:
            this.hurt = 1;
            this.popups.spawn(
              `${options.labels.taken}  −${event.value}`,
              W / 2,
              H * 0.36,
              Math.max(30, H * 0.07),
              "#fecaca",
            );
            game.sound("crash");
            break;
          case GUANTES_EVENT.round:
            game.sound("go");
            break;
          case GUANTES_EVENT.rest:
            game.sound("record");
            break;
          default:
            break;
        }
      }
      const key = state.round * 1000 + Math.min(999, state.combo);
      if (key !== this.noteKey) {
        this.noteKey = key;
        this.note = options.labels.note(state.round, GUANTES.rounds, state.combo);
      }
      const extra = this.hudExtra;
      extra.time = state.left;
      extra.meter = energyMeter(state);
      extra.meterLabel = options.labels.energy;
      extra.note = this.note;
      this.hud.push(game, state.score, extra);

      // Para los tests: dónde está el blanco más viejo.
      let oldest = -1;
      for (let i = 0; i < state.pads.length; i++) {
        const pad = state.pads[i]!;
        if (pad.active && (oldest < 0 || pad.age > state.pads[oldest]!.age)) oldest = i;
      }
      const pad = oldest >= 0 ? state.pads[oldest]! : null;
      const target = pad ? `${(pad.x / this.aspect).toFixed(3)},${pad.y.toFixed(3)}` : "";
      if (target !== this.target) {
        this.target = target;
        if (target) s.canvas.dataset.target = target;
        else delete s.canvas.dataset.target;
      }

      if (state.over) {
        this.finished = true;
        game.finish({
          score: state.score,
          stats: [
            { label: options.labels.punches, value: String(state.punches) },
            { label: options.labels.accuracy, value: `${punchAccuracy(state)} %` },
            {
              label: options.labels.dodges,
              value: `${state.dodged}/${state.dodged + state.taken}`,
            },
            { label: options.labels.energyStat, value: String(Math.round(state.energy)) },
          ],
        });
      }
    }
    if (dt > 0) {
      this.particles.step(dt, 0, 2.4);
      this.popups.step(dt);
      this.flash = Math.max(0, this.flash - dt * 1.6);
      this.hurt = Math.max(0, this.hurt - dt * 1.3);
      this.punch[0] = Math.max(0, this.punch[0] - dt * 5);
      this.punch[1] = Math.max(0, this.punch[1] - dt * 5);
    }

    // ── Dibujo ──
    this.backdrop.draw(s);
    const R = GUANTES.padRadius * H;

    // Blancos: disco del color de la mano, con un aro que se cierra mientras se apaga.
    for (const pad of state.pads) {
      if (!pad.active) continue;
      const x = pad.x * H;
      const y = pad.y * H;
      const left = 1 - pad.age / pad.life;
      const pop = Math.min(1, pad.age * 8);
      const r = R * (0.6 + 0.4 * pop);
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, this.glows[pad.hand]!, x, y, r * 2.2, 0.8);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(10,6,16,0.6)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = HAND_SOLID[pad.hand as 0 | 1];
      ctx.lineWidth = Math.max(4, H * 0.012);
      ctx.beginPath();
      ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, left));
      ctx.stroke();
      ctx.fillStyle = HAND_SOLID[pad.hand as 0 | 1];
      ctx.beginPath();
      ctx.arc(x, y, r * 0.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `600 ${Math.round(r * 0.5)}px ${s.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pad.hand === 0 ? options.labels.left : options.labels.right, x, y + r * 0.03);
    }

    this.particles.draw(ctx, this.glows);

    // Golpe anunciado: una barra de luz que avanza desde su lado, con el cartel.
    if (state.blow >= 0 && !state.resting) {
      const t = 1 - state.blowIn / GUANTES.warn;
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "rgb(250,204,21)";
      ctx.globalAlpha = 0.22 + 0.3 * t;
      if (state.blow === BLOW.high) {
        ctx.fillRect(0, 0, W, H * 0.42 * t);
        stamp(ctx, this.amber, W / 2, H * 0.42 * t, W * 0.6, 0.5);
      } else {
        const width = W * 0.5 * t;
        if (state.blow === BLOW.fromLeft) ctx.fillRect(0, 0, width, H);
        else ctx.fillRect(W - width, 0, width, H);
        stamp(
          ctx,
          this.amber,
          state.blow === BLOW.fromLeft ? width : W - width,
          H / 2,
          H * 0.7,
          0.5,
        );
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.font = `600 ${Math.round(Math.max(32, H * 0.085))}px ${s.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fde047";
      ctx.fillText(options.labels.dodge[state.blow as 0 | 1 | 2], W / 2, H * 0.86);
    }

    // Descanso.
    if (state.resting) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.font = `600 ${Math.round(Math.max(22, H * 0.045))}px ${s.font}`;
      ctx.fillText(options.labels.rest, W / 2, H * 0.34);
      ctx.fillStyle = "#ffffff";
      ctx.font = `600 ${Math.round(Math.max(72, H * 0.26))}px ${s.font}`;
      ctx.fillText(String(Math.max(1, Math.ceil(state.left))), W / 2, H * 0.52);
      ctx.fillStyle = "#fde047";
      ctx.font = `600 ${Math.round(Math.max(22, H * 0.045))}px ${s.font}`;
      ctx.fillText(options.labels.round(state.round + 1, GUANTES.rounds), W / 2, H * 0.7);
    }

    // Guantes: un puño de luz por mano.
    for (let i = 0; i < 2; i++) {
      const fist = this.fists[i]!;
      if (!fist.visible) continue;
      const x = fist.x * H;
      const y = fist.y * H;
      const r = H * (0.05 + this.punch[i as 0 | 1] * 0.02);
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, this.glows[i]!, x, y, r * 2.6, 0.85);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = HAND_SOLID[i as 0 | 1];
      ctx.beginPath();
      ctx.roundRect(x - r, y - r * 0.85, r * 2, r * 1.7, r * 0.6);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.beginPath();
      ctx.roundRect(x - r * 0.75, y - r * 0.65, r * 1.5, r * 0.45, r * 0.22);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(2, H * 0.004);
      ctx.beginPath();
      ctx.roundRect(x - r, y - r * 0.85, r * 2, r * 1.7, r * 0.6);
      ctx.stroke();
    }

    this.popups.draw(ctx, s.font, calm);

    if (this.hurt > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = this.hurt * (calm ? 0.1 : 0.3);
      ctx.fillStyle = "rgb(239,68,68)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    const flash = calm ? Math.min(0.04, this.flash) : this.flash;
    if (flash > 0.004) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = flash;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  }
}
