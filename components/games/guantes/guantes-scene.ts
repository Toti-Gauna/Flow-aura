import type { MotionGame } from "@/components/games/motion/motion-stage";
import {
  BLOW,
  comboMultiplier,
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
  clamp01,
  glowSprite,
  HudSync,
  Impact,
  lerp,
  makeCanvas,
  paintRandom,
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

/** Mano izquierda roja, derecha violeta; el golpe que avisa el entrenador, ámbar. */
const HAND_RGB = ["239,68,68", "139,92,246"] as const;
const HAND_SOLID = ["rgb(248,113,113)", "rgb(167,139,250)"] as const;
const TONES = [
  { light: "254,205,211", base: "239,68,68", dark: "136,19,55" },
  { light: "221,214,254", base: "139,92,246", dark: "67,26,140" },
  { light: "254,243,199", base: "245,158,11", dark: "146,64,14" },
] as const;

const SPRITE = 320;

/** Un guante de boxeo visto de frente: mitón, pulgar del lado de adentro y puño con banda. */
function paintGlove(tone: (typeof TONES)[number], thumb: 1 | -1): HTMLCanvasElement {
  const canvas = makeCanvas(SPRITE, SPRITE);
  const ctx = canvas.getContext("2d")!;
  const c = SPRITE / 2;
  // Puño.
  ctx.fillStyle = `rgb(${tone.dark})`;
  ctx.beginPath();
  ctx.roundRect(c - 62, c + 36, 124, 110, 22);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.beginPath();
  ctx.roundRect(c - 62, c + 84, 124, 28, 8);
  ctx.fill();
  // Mitón y pulgar, con la luz arriba a la izquierda.
  const body = ctx.createRadialGradient(c - 38, c - 78, 8, c, c - 26, 150);
  body.addColorStop(0, `rgb(${tone.light})`);
  body.addColorStop(0.42, `rgb(${tone.base})`);
  body.addColorStop(1, `rgb(${tone.dark})`);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(c + thumb * 78, c + 2, 40, 58, thumb * -0.45, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(c, c - 34, 104, 94, 0, 0, TAU);
  ctx.fill();
  // Costura de los nudillos y brillo.
  ctx.strokeStyle = `rgba(${tone.dark},0.55)`;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(c, c + 74, 150, -Math.PI * 0.66, -Math.PI * 0.34);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.38)";
  ctx.beginPath();
  ctx.ellipse(c - 34, c - 84, 46, 20, -0.42, 0, TAU);
  ctx.fill();
  // Filo de luz.
  ctx.strokeStyle = `rgba(${tone.light},0.8)`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(c, c - 34, 102, 92, 0, 0, TAU);
  ctx.stroke();
  return canvas;
}

/** El blanco: una manopla acolchada del color de la mano que le tiene que pegar. */
function paintPad(tone: (typeof TONES)[number]): HTMLCanvasElement {
  const canvas = makeCanvas(SPRITE, SPRITE);
  const ctx = canvas.getContext("2d")!;
  const c = SPRITE / 2;
  const cushion = ctx.createRadialGradient(c - 30, c - 40, 10, c, c, 150);
  cushion.addColorStop(0, "rgb(58,46,84)");
  cushion.addColorStop(0.7, "rgb(26,20,44)");
  cushion.addColorStop(1, "rgb(14,10,26)");
  ctx.fillStyle = cushion;
  ctx.beginPath();
  ctx.arc(c, c, 148, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = `rgb(${tone.base})`;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(c, c, 142, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([10, 12]);
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 120, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(${tone.light},0.55)`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, 92, 0, TAU);
  ctx.stroke();
  const core = ctx.createRadialGradient(c - 16, c - 20, 4, c, c, 62);
  core.addColorStop(0, `rgb(${tone.light})`);
  core.addColorStop(0.5, `rgb(${tone.base})`);
  core.addColorStop(1, `rgb(${tone.dark})`);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(c, c, 60, 0, TAU);
  ctx.fill();
  return canvas;
}

const BOT_W = 440;
const BOT_H = 560;

/**
 * El entrenador: un robot de práctica que flota en el ring y sostiene las manoplas. Chapa
 * oscura con filo de luz roja de un lado y violeta del otro. Los ojos y el núcleo del pecho
 * se dibujan aparte (se mueven).
 */
function paintBot(): HTMLCanvasElement {
  const canvas = makeCanvas(BOT_W, BOT_H);
  const ctx = canvas.getContext("2d")!;
  const cx = BOT_W / 2;
  const steel = ctx.createLinearGradient(0, 0, 0, BOT_H);
  steel.addColorStop(0, "rgb(74,66,112)");
  steel.addColorStop(0.5, "rgb(40,34,68)");
  steel.addColorStop(1, "rgb(18,14,34)");
  const rim = ctx.createLinearGradient(0, 0, BOT_W, 0);
  rim.addColorStop(0, `rgba(${HAND_RGB[0]},0.95)`);
  rim.addColorStop(0.5, "rgba(255,255,255,0.28)");
  rim.addColorStop(1, `rgba(${HAND_RGB[1]},0.95)`);
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  const part = (draw: () => void) => {
    ctx.beginPath();
    draw();
    ctx.fillStyle = steel;
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.stroke();
  };
  // Antena.
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.beginPath();
  ctx.moveTo(cx, 46);
  ctx.lineTo(cx, 14);
  ctx.stroke();
  ctx.fillStyle = "rgb(253,224,71)";
  ctx.beginPath();
  ctx.arc(cx, 12, 9, 0, TAU);
  ctx.fill();
  // Torso (trapecio redondeado que se afina hacia la cintura) y base flotante.
  part(() => {
    ctx.moveTo(cx - 150, 236);
    ctx.quadraticCurveTo(cx - 168, 208, cx - 128, 200);
    ctx.lineTo(cx + 128, 200);
    ctx.quadraticCurveTo(cx + 168, 208, cx + 150, 236);
    ctx.lineTo(cx + 92, 476);
    ctx.quadraticCurveTo(cx, 520, cx - 92, 476);
    ctx.closePath();
  });
  // Hombros.
  part(() => ctx.arc(cx - 168, 232, 44, 0, TAU));
  part(() => ctx.arc(cx + 168, 232, 44, 0, TAU));
  // Cuello y cabeza.
  part(() => ctx.roundRect(cx - 34, 166, 68, 44, 10));
  part(() => ctx.roundRect(cx - 104, 44, 208, 136, 56));
  // Visor.
  ctx.fillStyle = "rgb(8,6,18)";
  ctx.beginPath();
  ctx.roundRect(cx - 80, 76, 160, 66, 30);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Placa del pecho (hueco del núcleo) y rejilla.
  ctx.fillStyle = "rgb(10,8,22)";
  ctx.beginPath();
  ctx.arc(cx, 300, 46, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - 44 + i * 6, 386 + i * 22);
    ctx.lineTo(cx + 44 - i * 6, 386 + i * 22);
    ctx.stroke();
  }
  return canvas;
}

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
  private readonly impact = new Impact();
  private readonly hud = new HudSync();
  private readonly hudExtra: { time?: number; meter?: number; meterLabel?: string; note?: string } =
    {};
  private readonly glows = [
    glowSprite(HAND_RGB[0]),
    glowSprite(HAND_RGB[1]),
    glowSprite("255,255,255", 0.3),
  ];
  private readonly amber = glowSprite("250,204,21");
  private readonly gloves = [paintGlove(TONES[0], 1), paintGlove(TONES[1], -1)];
  private readonly blowGloves = [paintGlove(TONES[2], -1), paintGlove(TONES[2], 1)];
  private readonly pads = [paintPad(TONES[0]), paintPad(TONES[1])];
  private readonly bot = paintBot();
  private aspect = 16 / 9;
  private hurt = 0;
  private punch: [number, number] = [0, 0];
  /** Retroceso del entrenador tras un golpe (0 a 1) y de qué lado vino (−1 a 1). */
  private recoil = 0;
  private recoilSide = 0;
  private clock = 0;
  private finished = false;
  private target = "";
  private note = "";
  private noteKey = -1;

  resize(s: Surface): void {
    this.aspect = s.w / s.h;
    this.state.aspect = this.aspect;
    this.backdrop.build(s, (ctx, w, h) => {
      const wall = ctx.createLinearGradient(0, 0, 0, h);
      wall.addColorStop(0, "#07050f");
      wall.addColorStop(0.55, "#170d2a");
      wall.addColorStop(1, "#0a0614");
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, w, h);

      // La tribuna: filas de puntitos de luz desenfocados, más apagados hacia arriba.
      const random = paintRandom(97);
      for (let row = 0; row < 7; row++) {
        const y = h * (0.2 + row * 0.055);
        const count = Math.round(w / 16);
        for (let i = 0; i < count; i++) {
          const x = (i + random()) * (w / count);
          const r = 1.2 + random() * 2.6 + row * 0.25;
          const warm = random();
          ctx.globalAlpha = (0.08 + random() * 0.22) * (0.5 + row * 0.09);
          ctx.fillStyle =
            warm < 0.3 ? "rgb(248,113,113)" : warm < 0.6 ? "rgb(167,139,250)" : "rgb(255,236,214)";
          ctx.beginPath();
          ctx.arc(x, y + random() * h * 0.03, r, 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Tres focos desde el techo, con su cono de luz.
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) {
        const x = w * (0.2 + i * 0.3);
        const cone = ctx.createLinearGradient(0, 0, 0, h * 0.85);
        cone.addColorStop(0, "rgba(255,240,220,0.13)");
        cone.addColorStop(1, "rgba(255,240,220,0)");
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(x - w * 0.012, 0);
        ctx.lineTo(x + w * 0.012, 0);
        ctx.lineTo(w * 0.5 + (x - w * 0.5) * 0.5 + w * 0.17, h * 0.85);
        ctx.lineTo(w * 0.5 + (x - w * 0.5) * 0.5 - w * 0.17, h * 0.85);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      for (let i = 0; i < 3; i++) {
        softBlob(ctx, w * (0.2 + i * 0.3), 0, h * 0.16, h * 0.09, "255,244,228", 0.95);
      }
      softBlob(ctx, w * 0.0, h * 0.6, w * 0.38, h * 0.6, HAND_RGB[0], 0.3);
      softBlob(ctx, w * 1.0, h * 0.6, w * 0.38, h * 0.6, HAND_RGB[1], 0.34);

      // La lona, en perspectiva: clara donde pegan los focos, con el círculo del centro.
      const top = h * 0.72;
      const farL = w * 0.14;
      const farR = w * 0.86;
      const mat = ctx.createLinearGradient(0, top, 0, h);
      mat.addColorStop(0, "#2a2350");
      mat.addColorStop(1, "#120d26");
      ctx.fillStyle = mat;
      ctx.beginPath();
      ctx.moveTo(farL, top);
      ctx.lineTo(farR, top);
      ctx.lineTo(w * 1.16, h);
      ctx.lineTo(-w * 0.16, h);
      ctx.closePath();
      ctx.fill();
      softBlob(ctx, w * 0.5, h * 0.86, w * 0.36, h * 0.12, "255,236,214", 0.3);
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.lineWidth = Math.max(2, h * 0.004);
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.87, w * 0.2, h * 0.07, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.3)";
      ctx.beginPath();
      ctx.moveTo(farL, top);
      ctx.lineTo(farR, top);
      ctx.stroke();

      // Cuerdas: tres al fondo, entre los postes, y tres por lado que vienen hacia acá.
      const ropeWidth = Math.max(2.5, h * 0.006);
      for (let i = 0; i < 3; i++) {
        const y = h * (0.46 + i * 0.085);
        const rope = ctx.createLinearGradient(farL, 0, farR, 0);
        rope.addColorStop(0, `rgba(${HAND_RGB[0]},0.85)`);
        rope.addColorStop(0.5, "rgba(255,255,255,0.4)");
        rope.addColorStop(1, `rgba(${HAND_RGB[1]},0.85)`);
        ctx.strokeStyle = rope;
        ctx.lineWidth = ropeWidth;
        ctx.beginPath();
        ctx.moveTo(farL, y);
        ctx.quadraticCurveTo(w / 2, y + h * 0.012, farR, y);
        ctx.stroke();
        const near = h * (0.36 + i * 0.2);
        ctx.lineWidth = ropeWidth * (1.3 + i * 0.25);
        ctx.strokeStyle = `rgba(${HAND_RGB[0]},0.7)`;
        ctx.beginPath();
        ctx.moveTo(farL, y);
        ctx.lineTo(-w * 0.02, near);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${HAND_RGB[1]},0.7)`;
        ctx.beginPath();
        ctx.moveTo(farR, y);
        ctx.lineTo(w * 1.02, near);
        ctx.stroke();
      }
      // Postes del fondo, con la punta encendida.
      for (let i = 0; i < 2; i++) {
        const x = i === 0 ? farL : farR;
        const post = ctx.createLinearGradient(x - h * 0.016, 0, x + h * 0.016, 0);
        post.addColorStop(0, "rgb(30,24,52)");
        post.addColorStop(0.5, "rgb(96,86,140)");
        post.addColorStop(1, "rgb(30,24,52)");
        ctx.fillStyle = post;
        ctx.beginPath();
        ctx.roundRect(x - h * 0.016, h * 0.41, h * 0.032, h * 0.32, h * 0.01);
        ctx.fill();
        softBlob(ctx, x, h * 0.41, h * 0.07, h * 0.07, HAND_RGB[i]!, 0.9);
      }
      vignette(ctx, w, h, 0.5);
    });
  }

  reset(game: MotionGame): void {
    resetGuantes(this.state, (Date.now() ^ (game.run * 3571)) >>> 0, this.aspect);
    this.head.calibrate();
    this.particles.clear();
    this.popups.clear();
    this.impact.reset();
    this.hurt = this.recoil = 0;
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
    const few = calm || game.lite;
    this.head.update(game.camera && (game.playing || game.phase === "countdown"), dt, now);
    const sim = this.impact.step(dt, calm);

    if (game.playing && sim > 0 && !this.finished) {
      const controls = game.controls.current;
      readHands(controls, this.aspect, sim, this.hands, false);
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
      const count = stepGuantes(state, this.fists, controls.lean, duck, sim);
      for (let i = 0; i < count; i++) {
        const event = state.events[i]!;
        const x = event.x * H;
        const y = event.y * H;
        switch (event.type) {
          case GUANTES_EVENT.hit: {
            const strong = event.value >= 100;
            this.particles.burst(x, y, few ? 8 : 26, H * 0.9, 0.5, H * 0.03, event.hand);
            this.particles.burst(x, y, few ? 3 : 10, H * 1.3, 0.3, H * 0.012, 2);
            this.popups.spawn(
              `+${event.value}`,
              x,
              y - H * 0.15,
              Math.max(26, H * (strong ? 0.07 : 0.055)),
              strong ? "#fde68a" : "#ffffff",
            );
            this.impact.hit(strong ? 0.55 : 0.28, HAND_RGB[event.hand as 0 | 1]);
            this.impact.ring(x, y, H * 0.2, HAND_SOLID[event.hand as 0 | 1]);
            this.punch[event.hand as 0 | 1] = 1;
            this.recoil = 1;
            this.recoilSide = clamp01(x / W) * 2 - 1;
            game.sound("hit");
            break;
          }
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
              H * 0.3,
              Math.max(30, H * 0.07),
              "#fde68a",
            );
            this.impact.light(0.12, "250,204,21");
            game.sound("ring");
            break;
          case GUANTES_EVENT.taken:
            this.hurt = 1;
            this.impact.hit(0.9, "255,70,70");
            this.popups.spawn(
              `${options.labels.taken}  −${event.value}`,
              W / 2,
              H * 0.3,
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
      this.clock += dt;
      this.particles.step(dt, 0, 2.4);
      this.popups.step(dt);
      this.hurt = Math.max(0, this.hurt - dt * 1.3);
      this.recoil = Math.max(0, this.recoil - dt * 4.5);
      this.punch[0] = Math.max(0, this.punch[0] - dt * 5);
      this.punch[1] = Math.max(0, this.punch[1] - dt * 5);
    }

    // ── Dibujo ──
    this.impact.begin(s, calm);
    this.backdrop.draw(s);
    const R = GUANTES.padRadius * H;
    const blowing = state.blow >= 0 && !state.resting;
    const blowT = blowing ? clamp01(1 - state.blowIn / GUANTES.warn) : 0;

    // El entrenador: flota en el medio, se hamaca y retrocede con cada golpe.
    const bob = calm ? 0 : Math.sin(this.clock * 2.1) * H * 0.008;
    const kick = this.recoil * this.recoil;
    const botH = H * 0.6;
    const botW = (botH * BOT_W) / BOT_H;
    const botX = W / 2 - this.recoilSide * kick * H * 0.012;
    const botTop = H * 0.2 + bob - kick * H * 0.012;
    const unit = botH / BOT_H;
    ctx.globalCompositeOperation = "lighter";
    stamp(ctx, this.glows[2]!, botX, H * 0.84, H * 0.16, 0.22);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(this.bot, botX - botW / 2, botTop, botW, botH);

    // Ojos: miran al blanco más viejo; se achinan con el golpe y se ponen ámbar al avisar.
    let lookX = 0;
    let lookY = 0;
    for (const pad of state.pads) {
      if (!pad.active) continue;
      lookX = clamp01((pad.x * H) / W) * 2 - 1;
      lookY = pad.y * 2 - 1;
      break;
    }
    const eyeY = botTop + (109 + lookY * 7) * unit;
    const squint = kick > 0.25;
    ctx.fillStyle = blowing ? "rgb(253,224,71)" : "rgb(165,243,252)";
    ctx.globalCompositeOperation = "lighter";
    for (let i = -1; i <= 1; i += 2) {
      const ex = botX + (i * 34 + lookX * 12) * unit;
      stamp(ctx, blowing ? this.amber : this.glows[2]!, ex, eyeY, 30 * unit, 0.5);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      if (squint) ctx.roundRect(ex - 15 * unit, eyeY - 3 * unit, 30 * unit, 6 * unit, 3 * unit);
      else ctx.roundRect(ex - 11 * unit, eyeY - 13 * unit, 22 * unit, 26 * unit, 10 * unit);
      ctx.fill();
    }
    // Núcleo del pecho: late con el combo y muestra el multiplicador.
    const multiplier = comboMultiplier(state.combo);
    const coreY = botTop + 300 * unit;
    const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(this.clock * (3 + multiplier * 2));
    stamp(
      ctx,
      multiplier > 1 ? this.amber : this.glows[2]!,
      botX,
      coreY,
      (52 + multiplier * 12 + pulse * 10) * unit,
      0.55 + kick * 0.4,
    );
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (multiplier > 1) {
      ctx.fillStyle = "#1c1206";
      ctx.font = `700 ${Math.round(40 * unit)}px ${s.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`×${multiplier}`, botX, coreY + 2 * unit);
    }

    // Brazos: del hombro a cada manopla encendida.
    ctx.lineCap = "round";
    for (const pad of state.pads) {
      if (!pad.active) continue;
      const x = pad.x * H;
      const y = pad.y * H;
      const side = x < W / 2 ? -1 : 1;
      const sx = botX + side * 168 * unit;
      const sy = botTop + 232 * unit;
      const reach = Math.min(1, pad.age * 7);
      const hx = lerp(sx, x, reach);
      const hy = lerp(sy, y, reach);
      const elbowX = (sx + hx) / 2 + side * H * 0.03;
      const elbowY = Math.max(sy, hy) + H * 0.07;
      ctx.strokeStyle = "rgb(44,38,74)";
      ctx.lineWidth = H * 0.034;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(elbowX, elbowY, hx, hy);
      ctx.stroke();
      ctx.strokeStyle = `rgba(${HAND_RGB[side < 0 ? 0 : 1]},0.75)`;
      ctx.lineWidth = Math.max(1.5, H * 0.005);
      ctx.beginPath();
      ctx.moveTo(sx, sy - H * 0.014);
      ctx.quadraticCurveTo(elbowX, elbowY - H * 0.016, hx, hy - H * 0.014);
      ctx.stroke();
    }

    // Blancos: la manopla del color de la mano, con un aro que se cierra mientras se apaga.
    for (const pad of state.pads) {
      if (!pad.active) continue;
      const x = pad.x * H;
      const y = pad.y * H;
      const left = 1 - pad.age / pad.life;
      const t = Math.min(1, pad.age * 7);
      // Entra con un salto: crece de más y se asienta.
      const pop = t < 1 ? 0.5 + 0.7 * Math.sin(t * Math.PI * 0.72) : 1;
      const hurry = left < 0.3 && !calm ? 0.04 * Math.sin(this.clock * 26) : 0;
      const r = R * (pop + hurry);
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, this.glows[pad.hand]!, x, y, r * 2.3, 0.75);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(this.pads[pad.hand]!, x - r, y - r, r * 2, r * 2);
      ctx.strokeStyle = left < 0.3 ? "#ffffff" : HAND_SOLID[pad.hand as 0 | 1];
      ctx.lineWidth = Math.max(4, H * 0.011);
      ctx.beginPath();
      ctx.arc(x, y, r * 1.16, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, left));
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.round(r * 0.5)}px ${s.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pad.hand === 0 ? options.labels.left : options.labels.right, x, y + r * 0.03);
    }

    this.impact.rings(ctx);
    this.particles.draw(ctx, this.glows);

    // Golpe anunciado: el guante ámbar del entrenador viene desde su lado y crece.
    if (blowing) {
      const eased = blowT * blowT;
      const high = state.blow === BLOW.high;
      const fromLeft = state.blow === BLOW.fromLeft;
      const gx = high
        ? W / 2
        : fromLeft
          ? lerp(-H * 0.2, W * 0.4, eased)
          : lerp(W + H * 0.2, W * 0.6, eased);
      const gy = high ? lerp(-H * 0.2, H * 0.3, eased) : H * 0.42;
      const gr = H * (0.09 + 0.17 * eased);
      ctx.globalCompositeOperation = "lighter";
      // Estela: de dónde viene.
      for (let i = 1; i <= 4; i++) {
        const back = i * gr * 0.55;
        stamp(
          ctx,
          this.amber,
          high ? gx : gx + (fromLeft ? -back : back),
          high ? gy - back : gy,
          gr * (1.5 - i * 0.2),
          0.32 - i * 0.06,
        );
      }
      stamp(ctx, this.amber, gx, gy, gr * 2.4, 0.5 + 0.3 * blowT);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(high ? Math.PI : fromLeft ? Math.PI / 2 : -Math.PI / 2);
      ctx.drawImage(this.blowGloves[fromLeft ? 0 : 1]!, -gr, -gr, gr * 2, gr * 2);
      ctx.restore();

      // Hacia dónde ir: tres flechas que corren, y el cartel.
      const dirX = high ? 0 : fromLeft ? 1 : -1;
      const dirY = high ? 1 : 0;
      const size = H * 0.045;
      const run = calm ? 0.5 : (this.clock * 2.4) % 1;
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = Math.max(4, H * 0.012);
      ctx.lineJoin = "round";
      for (let i = 0; i < 3; i++) {
        const offset = (i - 1 + run) * size * 1.5;
        const ax = W / 2 + dirX * offset;
        const ay = H * 0.76 + dirY * offset;
        ctx.globalAlpha = clamp01(1 - Math.abs(i - 1 + run - 0.5) * 0.6);
        ctx.beginPath();
        ctx.moveTo(ax - dirX * size * 0.5 - dirY * size, ay - dirY * size * 0.5 - dirX * size);
        ctx.lineTo(ax + dirX * size * 0.5, ay + dirY * size * 0.5);
        ctx.lineTo(ax - dirX * size * 0.5 + dirY * size, ay - dirY * size * 0.5 + dirX * size);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Descanso: placa oscura con la cuenta y el round que viene.
    if (state.resting) {
      ctx.fillStyle = "rgba(6,4,14,0.62)";
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.font = `600 ${Math.round(Math.max(22, H * 0.045))}px ${s.font}`;
      ctx.fillText(options.labels.rest, W / 2, H * 0.32);
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.round(Math.max(72, H * 0.26))}px ${s.font}`;
      ctx.fillText(String(Math.max(1, Math.ceil(state.left))), W / 2, H * 0.5);
      ctx.fillStyle = "#fde047";
      ctx.font = `600 ${Math.round(Math.max(22, H * 0.045))}px ${s.font}`;
      ctx.fillText(options.labels.round(state.round + 1, GUANTES.rounds), W / 2, H * 0.68);
    }

    // Tus guantes: antebrazo desde abajo y el guante, que crece un instante al pegar.
    for (let i = 0; i < 2; i++) {
      const fist = this.fists[i]!;
      if (!fist.visible) continue;
      const x = fist.x * H;
      const y = fist.y * H;
      const r = H * (0.1 + this.punch[i as 0 | 1] * 0.03);
      const rootX = W * (i === 0 ? 0.4 : 0.6);
      ctx.lineCap = "round";
      ctx.strokeStyle = `rgb(${TONES[i]!.dark})`;
      ctx.lineWidth = r * 0.56;
      ctx.beginPath();
      ctx.moveTo(rootX, H * 1.08);
      ctx.lineTo(x, y + r * 0.6);
      ctx.stroke();
      // Filo de luz del antebrazo, del lado de afuera.
      const out = i === 0 ? -1 : 1;
      ctx.strokeStyle = `rgba(${TONES[i]!.light},0.45)`;
      ctx.lineWidth = Math.max(1.5, r * 0.07);
      ctx.beginPath();
      ctx.moveTo(rootX + out * r * 0.2, H * 1.08);
      ctx.lineTo(x + out * r * 0.2, y + r * 0.7);
      ctx.stroke();
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, this.glows[i]!, x, y, r * 1.9, 0.45 + this.punch[i as 0 | 1] * 0.4);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(this.gloves[i]!, x - r, y - r, r * 2, r * 2);
    }

    // El cartel del aviso, encima de los guantes.
    if (blowing) {
      ctx.font = `700 ${Math.round(Math.max(32, H * 0.075))}px ${s.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(3, H * 0.01);
      ctx.strokeStyle = "rgba(6,8,16,0.6)";
      ctx.strokeText(options.labels.dodge[state.blow as 0 | 1 | 2], W / 2, H * 0.9);
      ctx.fillStyle = "#fde047";
      ctx.fillText(options.labels.dodge[state.blow as 0 | 1 | 2], W / 2, H * 0.9);
    }

    this.popups.draw(ctx, s.font, calm);

    if (this.hurt > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = this.hurt * (calm ? 0.1 : 0.26);
      ctx.fillStyle = "rgb(239,68,68)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    this.impact.end(s, calm);
  }
}
