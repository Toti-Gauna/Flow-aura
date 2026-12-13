import type { MotionGame } from "@/components/games/motion/motion-stage";
import {
  ARQUERO,
  ARQUERO_EVENT,
  ballPosition,
  createArquero,
  resetArquero,
  savePercent,
  stepArquero,
  streakMultiplier,
  type ArqueroEvent,
  type ArqueroState,
  type Glove,
} from "@/lib/games/arquero/arquero";

import {
  Backdrop,
  dust,
  glowSprite,
  HudSync,
  Impact,
  makeCanvas,
  namedImage,
  paintRandom,
  Particles,
  Popups,
  softBlob,
  stamp,
  TAU,
  vignette,
  type NamedImage,
  type Scene,
  type Surface,
} from "../sable/kit/canvas";
import { createHandPoints, readHands } from "../sable/kit/hands";

export interface ArqueroOptions {
  labels: {
    save: string;
    goal: string;
    streak: (multiplier: number) => string;
    saves: string;
    bestStreak: string;
    percent: string;
    shots: string;
  };
}

const SPRITE = 192;
const HORIZON = 0.47;
const GREEN = "34,197,94";
const GOLD = "250,204,21";

/** Césped visto de arriba, que se repite sin costuras (`pitch-grass`). */
function paintGrass(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const random = paintRandom(31);
  ctx.fillStyle = "#1f7a3a";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) {
    const x = random() * w;
    const y = random() * h;
    const light = random();
    ctx.strokeStyle =
      light > 0.5
        ? `rgba(120,220,120,${0.1 + random() * 0.2})`
        : `rgba(6,50,22,${0.12 + random() * 0.22})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (random() - 0.5) * 3, y - 2 - random() * 5);
    ctx.stroke();
  }
}

/** Malla de la red: rombos claros sobre transparente (`goal-net`). */
function paintNet(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = Math.max(1.5, w / 56);
  ctx.lineCap = "round";
  const n = 4;
  const step = w / n;
  ctx.beginPath();
  for (let i = -n; i <= n * 2; i++) {
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step + w, h);
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step - w, h);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  for (let i = 0; i <= n * 2; i++) {
    for (let j = 0; j <= n * 2; j++) {
      if ((i + j) % 2) continue;
      ctx.beginPath();
      ctx.arc((i * step) / 2, (j * h) / n / 2, ctx.lineWidth * 0.9, 0, TAU);
      ctx.fill();
    }
  }
}

/** La pelota: esfera clara con gajos triangulares turquesa y luz desde arriba. */
function paintBall(): HTMLCanvasElement {
  const canvas = makeCanvas(SPRITE, SPRITE);
  const ctx = canvas.getContext("2d")!;
  const c = SPRITE / 2;
  const r = c - 3;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, TAU);
  ctx.clip();
  ctx.fillStyle = "#f4f7fb";
  ctx.fillRect(0, 0, SPRITE, SPRITE);
  // Gajos: un triángulo al medio y tres hojas hacia el borde.
  ctx.fillStyle = "#0e9f85";
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r * 0.2, c + Math.sin(a) * r * 0.2);
    ctx.quadraticCurveTo(
      c + Math.cos(a + 0.55) * r * 0.75,
      c + Math.sin(a + 0.55) * r * 0.75,
      c + Math.cos(a + 0.12) * r * 1.05,
      c + Math.sin(a + 0.12) * r * 1.05,
    );
    ctx.lineTo(c + Math.cos(a - 0.5) * r * 1.05, c + Math.sin(a - 0.5) * r * 1.05);
    ctx.quadraticCurveTo(
      c + Math.cos(a - 0.5) * r * 0.6,
      c + Math.sin(a - 0.5) * r * 0.6,
      c + Math.cos(a) * r * 0.2,
      c + Math.sin(a) * r * 0.2,
    );
    ctx.fill();
  }
  ctx.fillStyle = "#101828";
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI / 2;
    ctx.lineTo(c + Math.cos(a) * r * 0.2, c + Math.sin(a) * r * 0.2);
  }
  ctx.fill();
  // Volumen: luz arriba a la izquierda, lado de abajo más denso.
  const light = ctx.createRadialGradient(c - r * 0.4, c - r * 0.45, r * 0.05, c, c, r * 1.05);
  light.addColorStop(0, "rgba(255,255,255,0.85)");
  light.addColorStop(0.35, "rgba(255,255,255,0)");
  light.addColorStop(0.8, "rgba(8,20,40,0.28)");
  light.addColorStop(1, "rgba(8,20,40,0.62)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, SPRITE, SPRITE);
  return canvas;
}

/** Guante de arquero (mano izquierda en pantalla; el otro se dibuja espejado). */
function paintGlove(): HTMLCanvasElement {
  const canvas = makeCanvas(SPRITE, SPRITE);
  const ctx = canvas.getContext("2d")!;
  const s = SPRITE;
  const body = ctx.createLinearGradient(0, s * 0.05, 0, s);
  body.addColorStop(0, "#fde047");
  body.addColorStop(0.45, "#f5b90b");
  body.addColorStop(1, "#16a34a");
  const blob = (x: number, y: number, w: number, h: number, radius: number, angle = 0) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, radius);
    ctx.fill();
    ctx.restore();
  };
  ctx.fillStyle = body;
  // Dedos.
  blob(s * 0.3, s * 0.3, s * 0.15, s * 0.4, s * 0.075, -0.16);
  blob(s * 0.455, s * 0.25, s * 0.155, s * 0.46, s * 0.078, -0.04);
  blob(s * 0.615, s * 0.27, s * 0.155, s * 0.44, s * 0.078, 0.07);
  blob(s * 0.765, s * 0.36, s * 0.14, s * 0.36, s * 0.07, 0.2);
  // Pulgar y palma.
  blob(s * 0.16, s * 0.58, s * 0.16, s * 0.34, s * 0.08, -0.75);
  blob(s * 0.52, s * 0.62, s * 0.56, s * 0.48, s * 0.16);
  // Puño.
  ctx.fillStyle = "#0b3b24";
  blob(s * 0.52, s * 0.9, s * 0.46, s * 0.16, s * 0.06);
  ctx.fillStyle = "#f8fafc";
  blob(s * 0.52, s * 0.9, s * 0.46, s * 0.045, s * 0.02);
  // Almohadilla de la palma y costuras.
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  blob(s * 0.52, s * 0.64, s * 0.36, s * 0.28, s * 0.1);
  ctx.strokeStyle = "rgba(11,59,36,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const x of [0.385, 0.535, 0.69]) {
    ctx.moveTo(s * x, s * 0.42);
    ctx.lineTo(s * x, s * 0.5);
  }
  ctx.stroke();
  // Luz de borde.
  ctx.globalCompositeOperation = "source-atop";
  const rim = ctx.createLinearGradient(0, 0, s, s);
  rim.addColorStop(0, "rgba(255,255,255,0.3)");
  rim.addColorStop(0.4, "rgba(255,255,255,0)");
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, s, s);
  return canvas;
}

export class ArqueroScene implements Scene<ArqueroOptions> {
  private readonly state: ArqueroState = createArquero(1);
  private readonly hands = createHandPoints();
  private readonly gloves: [Glove, Glove] = [
    { x: 0, y: 0, r: 0.09, visible: false },
    { x: 0, y: 0, r: 0.09, visible: false },
  ];
  private readonly view = { x: 0, y: 0, r: 0 };
  private readonly particles = new Particles(320);
  private readonly popups = new Popups(8);
  private readonly backdrop = new Backdrop();
  private readonly hud = new HudSync();
  private readonly hudExtra: { lives?: number; maxLives?: number; note?: string } = {};
  private readonly ball = paintBall();
  private readonly glove = paintGlove();
  private readonly glows = [
    glowSprite("255,255,255", 0.3),
    glowSprite(GREEN),
    glowSprite(GOLD),
    glowSprite("239,68,68"),
  ];
  private readonly grass: NamedImage = namedImage("pitch-grass", 256, 256, paintGrass);
  private readonly net: NamedImage = namedImage("goal-net", 128, 128, paintNet);
  private netPattern: CanvasPattern | null = null;
  private baked = -1;
  private surface: Surface | null = null;
  private aspect = 16 / 9;
  private readonly impact = new Impact();
  private netFlash = 0;
  private kickFlash = 0;
  private gloveKick: [number, number] = [0, 0];
  private finished = false;
  private angle = 0;

  resize(s: Surface): void {
    this.surface = s;
    this.aspect = s.w / s.h;
    this.state.aspect = this.aspect;
    this.bake(s);
  }

  private bake(s: Surface): void {
    this.baked = this.grass.version + this.net.version;
    this.netPattern = s.ctx.createPattern(this.net.image, "repeat");
    const grass = this.grass.image;
    const net = this.net.image;
    this.backdrop.build(s, (ctx, w, h) => {
      const horizon = h * HORIZON;
      // Cielo de noche.
      const sky = ctx.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, "#03060f");
      sky.addColorStop(1, "#0d1a3a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, horizon + 1);
      dust(ctx, w, horizon * 0.5, Math.round(w / 14), 5, 0.5);
      // Tribunas: una franja oscura con el público como puntos de luz.
      const stands = ctx.createLinearGradient(0, h * 0.2, 0, horizon);
      stands.addColorStop(0, "#0a1024");
      stands.addColorStop(1, "#141d3d");
      ctx.fillStyle = stands;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.22);
      ctx.quadraticCurveTo(w / 2, h * 0.3, w, h * 0.22);
      ctx.lineTo(w, horizon);
      ctx.lineTo(0, horizon);
      ctx.closePath();
      ctx.fill();
      const random = paintRandom(77);
      const palette = ["255,255,255", "250,204,21", "56,189,248", "244,114,182", "34,197,94"];
      for (let i = 0; i < Math.round(w * 1.4); i++) {
        const x = random() * w;
        const edge = h * 0.22 + Math.sin((x / w) * Math.PI) * h * 0.04;
        const y = edge + random() * (horizon - edge - h * 0.012);
        ctx.fillStyle = `rgba(${palette[Math.floor(random() * palette.length)]},${0.12 + random() * 0.4})`;
        ctx.fillRect(x, y, 1.6 + random() * 1.6, 1.6 + random() * 1.2);
      }
      // Cartelería: una línea de luz al pie de la tribuna.
      const boards = ctx.createLinearGradient(0, 0, w, 0);
      boards.addColorStop(0, "rgba(34,197,94,0.75)");
      boards.addColorStop(0.5, "rgba(250,204,21,0.8)");
      boards.addColorStop(1, "rgba(34,197,94,0.75)");
      ctx.fillStyle = boards;
      ctx.fillRect(0, horizon - h * 0.014, w, h * 0.012);

      // Cancha: el césped en perspectiva, línea por línea.
      const rows = Math.ceil(h - horizon);
      const tw = (grass as HTMLCanvasElement).width;
      const th = (grass as HTMLCanvasElement).height;
      for (let row = 0; row < rows; row++) {
        const t = (row + 0.5) / rows;
        const z = 1 / (0.04 + t);
        const tile = (w * 0.34) / z;
        const v = (z * th * 0.9) % th;
        const y = horizon + row;
        const start = w / 2 - Math.ceil(w / 2 / tile) * tile;
        for (let x = start; x < w; x += tile) {
          ctx.drawImage(grass, 0, v, tw, 1, x, y, tile + 0.5, 1.5);
        }
        // Franjas del corte.
        if (Math.floor(z * 1.6) % 2 === 0) {
          ctx.fillStyle = "rgba(255,255,255,0.055)";
          ctx.fillRect(0, y, w, 1.5);
        }
      }
      // Neblina de luz en el fondo y brillo del centro.
      const haze = ctx.createLinearGradient(0, horizon, 0, h);
      haze.addColorStop(0, "rgba(180,235,200,0.5)");
      haze.addColorStop(0.18, "rgba(120,220,160,0.12)");
      haze.addColorStop(0.7, "rgba(0,0,0,0)");
      haze.addColorStop(1, "rgba(0,10,5,0.45)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, horizon, w, h - horizon);
      // Líneas de cal: el área, vista desde el arco.
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = Math.max(2, h * 0.006);
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, h * 0.93);
      ctx.lineTo(w * 0.2, h * 0.6);
      ctx.lineTo(w * 0.8, h * 0.6);
      ctx.lineTo(w * 1.2, h * 0.93);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.5, h * 0.004);
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.6, w * 0.13, h * 0.035, 0, Math.PI, TAU);
      ctx.stroke();
      // El punto del penal.
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.ellipse(w * ARQUERO.kickX, h * (ARQUERO.kickY + 0.012), w * 0.006, h * 0.004, 0, 0, TAU);
      ctx.fill();

      // Torres de luz: cuatro bancos con su resplandor y sus haces.
      for (const fx of [0.1, 0.36, 0.64, 0.9]) {
        const x = w * fx;
        const y = h * (0.1 + Math.abs(fx - 0.5) * 0.08);
        softBlob(ctx, x, y, w * 0.2, h * 0.3, "210,235,255", 0.42);
        softBlob(ctx, x, y, w * 0.05, h * 0.07, "255,255,255", 0.9);
        ctx.fillStyle = "#ffffff";
        for (let i = -2; i <= 2; i++) {
          for (let j = 0; j < 2; j++) {
            ctx.beginPath();
            ctx.arc(x + i * w * 0.011, y + j * h * 0.016, h * 0.005, 0, TAU);
            ctx.fill();
          }
        }
        ctx.globalCompositeOperation = "lighter";
        const beam = ctx.createLinearGradient(x, y, w / 2, h * 0.85);
        beam.addColorStop(0, "rgba(210,235,255,0.1)");
        beam.addColorStop(1, "rgba(210,235,255,0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(x - w * 0.02, y);
        ctx.lineTo(x + w * 0.02, y);
        ctx.lineTo(w / 2 + w * 0.3, h * 0.9);
        ctx.lineTo(w / 2 - w * 0.3, h * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.globalCompositeOperation = "source-over";
      }
      softBlob(ctx, w / 2, h * 0.74, w * 0.5, h * 0.24, "190,255,210", 0.16);
      vignette(ctx, w, h, 0.5);

      // El arco, visto desde adentro: red a los costados y arriba, palos y travesaño.
      const post = Math.max(8, h * 0.022);
      const left = w * 0.035;
      const right = w - left;
      const top = h * 0.06;
      const pattern = ctx.createPattern(net, "repeat");
      if (pattern) {
        const size = Math.max(26, h * 0.05) / (net as HTMLCanvasElement).width;
        pattern.setTransform(new DOMMatrix().scale(size));
        ctx.fillStyle = pattern;
        ctx.globalAlpha = 0.32;
        ctx.fillRect(0, 0, left, h);
        ctx.fillRect(right, 0, left, h);
        ctx.fillRect(left, 0, right - left, top);
        ctx.globalAlpha = 1;
      }
      const metal = (x0: number, y0: number, x1: number, y1: number) => {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, "#9fb2c8");
        g.addColorStop(0.35, "#ffffff");
        g.addColorStop(1, "#7b8ea6");
        return g;
      };
      ctx.fillStyle = metal(left - post / 2, 0, left + post / 2, 0);
      ctx.fillRect(left - post / 2, top, post, h - top);
      ctx.fillStyle = metal(right - post / 2, 0, right + post / 2, 0);
      ctx.fillRect(right - post / 2, top, post, h - top);
      ctx.fillStyle = metal(0, top - post / 2, 0, top + post / 2);
      ctx.beginPath();
      ctx.roundRect(left - post / 2, top - post / 2, right - left + post, post, post / 2);
      ctx.fill();
    });
  }

  reset(game: MotionGame): void {
    resetArquero(this.state, (Date.now() ^ (game.run * 6151)) >>> 0, this.aspect);
    this.particles.clear();
    this.popups.clear();
    this.impact.reset();
    this.netFlash = this.kickFlash = 0;
    this.finished = false;
    this.hud.reset();
    this.hands[0].visible = this.hands[1].visible = false;
    this.gloves[0].visible = this.gloves[1].visible = false;
    if (this.surface) delete this.surface.canvas.dataset.target;
  }

  private onEvent(
    event: ArqueroEvent,
    s: Surface,
    game: MotionGame,
    options: ArqueroOptions,
  ): void {
    const H = s.h;
    const x = event.x * H;
    const y = event.y * H;
    switch (event.type) {
      case ARQUERO_EVENT.kick:
        this.kickFlash = 1;
        s.canvas.dataset.target = `${(event.x / this.aspect).toFixed(3)},${event.y.toFixed(3)}`;
        game.sound("tick");
        break;
      case ARQUERO_EVENT.save: {
        const few = game.reducedMotion || game.lite;
        this.particles.burst(x, y, few ? 10 : 28, H * 0.8, 0.6, H * 0.03, 1, 2);
        this.particles.burst(x, y, few ? 4 : 10, H * 1.2, 0.35, H * 0.014, 0);
        this.impact.hit(0.5, "255,255,255");
        this.impact.ring(x, y, H * 0.22, "#fde68a");
        this.gloveKick[event.hand as 0 | 1] = 1;
        const multiplier = streakMultiplier(this.state.streak - 1);
        this.popups.spawn(
          multiplier > 1 ? `${options.labels.save}  +${event.value}` : `+${event.value}`,
          Math.min(s.w - H * 0.25, Math.max(H * 0.25, x)),
          Math.max(H * 0.16, y - H * 0.13),
          Math.max(26, H * 0.055),
          "#ffffff",
        );
        game.sound(this.state.streak % ARQUERO.streakStep === 0 ? "ring" : "hit");
        break;
      }
      case ARQUERO_EVENT.goal:
        this.netFlash = 1;
        this.impact.hit(0.8, "255,90,90");
        this.popups.spawn(options.labels.goal, s.w / 2, H * 0.4, Math.max(40, H * 0.11), "#fecaca");
        game.sound("crash");
        break;
      default:
        break;
    }
  }

  frame(
    s: Surface,
    elapsed: number,
    _now: number,
    game: MotionGame,
    options: ArqueroOptions,
  ): void {
    const dt = this.impact.step(elapsed, game.reducedMotion);
    const { ctx } = s;
    const H = s.h;
    const state = this.state;
    if (this.baked !== this.grass.version + this.net.version) this.bake(s);

    if (game.playing && dt > 0 && !this.finished) {
      const count = readHands(game.controls.current, this.aspect, dt, this.hands);
      for (let i = 0; i < 2; i++) {
        const hand = this.hands[i]!;
        const glove = this.gloves[i]!;
        glove.visible = hand.visible;
        glove.x = hand.x;
        glove.y = hand.y;
        // Con la cámara, acercar la mano agranda el guante; con una sola mano, es más grande.
        const reach = hand.virtual ? 0.105 : 0.078 + (hand.size - 0.08) * 0.42;
        glove.r =
          Math.min(0.13, Math.max(0.078, reach)) * (count === 1 && !hand.virtual ? 1.12 : 1);
      }
      const events = stepArquero(state, this.gloves, dt);
      for (let i = 0; i < events; i++) this.onEvent(state.events[i]!, s, game, options);
      const multiplier = streakMultiplier(state.streak);
      const extra = this.hudExtra;
      extra.lives = ARQUERO.goals - state.goals;
      extra.maxLives = ARQUERO.goals;
      extra.note = multiplier > 1 ? options.labels.streak(multiplier) : undefined;
      this.hud.push(game, state.score, extra);
      if (state.over) {
        this.finished = true;
        game.finish({
          score: state.score,
          stats: [
            { label: options.labels.saves, value: String(state.saves) },
            { label: options.labels.bestStreak, value: String(state.bestStreak) },
            { label: options.labels.percent, value: `${savePercent(state)} %` },
            { label: options.labels.shots, value: String(state.shots) },
          ],
        });
      }
    }
    if (dt > 0) {
      this.angle += dt;
      this.particles.step(dt, H * 0.6, 2);
      this.popups.step(dt);
      this.netFlash = Math.max(0, this.netFlash - dt * 1.1);
      this.kickFlash = Math.max(0, this.kickFlash - dt * 3);
      this.gloveKick[0] = Math.max(0, this.gloveKick[0] - dt * 4);
      this.gloveKick[1] = Math.max(0, this.gloveKick[1] - dt * 4);
    }

    // ── Dibujo ──
    this.impact.begin(s, game.reducedMotion);
    this.backdrop.draw(s);
    const k = s.dpr;

    // El destello de la patada, al fondo.
    if (this.kickFlash > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      stamp(
        ctx,
        this.glows[0]!,
        s.w * ARQUERO.kickX,
        H * ARQUERO.kickY,
        H * 0.07 * this.kickFlash,
        this.kickFlash,
      );
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    // Pelotas: dónde va a llegar (un aro que se cierra), la estela y la pelota.
    const view = this.view;
    for (const ball of state.balls) {
      if (!ball.active) continue;
      const p = ball.p;
      // Aro de llegada.
      ctx.strokeStyle = "rgba(250,204,21,1)";
      ctx.globalAlpha = 0.15 + 0.6 * p;
      ctx.lineWidth = Math.max(2, H * 0.005);
      ctx.beginPath();
      ctx.arc(ball.tx * H, ball.ty * H, H * ARQUERO.ballRadius * (2.2 - 1.2 * p), 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // Estela de luz.
      ctx.globalCompositeOperation = "lighter";
      for (let i = 5; i >= 1; i--) {
        ball.p = p - i * 0.022;
        if (ball.p <= 0) continue;
        ballPosition(ball, this.aspect, view);
        stamp(ctx, this.glows[0]!, view.x * H, view.y * H, view.r * H * 1.25, 0.2 - i * 0.03);
      }
      ball.p = p;
      ballPosition(ball, this.aspect, view);
      stamp(ctx, this.glows[0]!, view.x * H, view.y * H, view.r * H * 2.1, 0.45);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      const r = view.r * H;
      const angle = ball.spin * p * ball.flight;
      const cos = Math.cos(angle) * k;
      const sin = Math.sin(angle) * k;
      ctx.setTransform(cos, sin, -sin, cos, view.x * H * k, view.y * H * k);
      ctx.drawImage(this.ball, -r, -r, r * 2, r * 2);
      ctx.setTransform(k, 0, 0, k, 0, 0);
    }

    this.particles.draw(ctx, this.glows);

    // Guantes.
    for (let i = 0; i < 2; i++) {
      const glove = this.gloves[i]!;
      if (!glove.visible) continue;
      const x = glove.x * H;
      const y = glove.y * H;
      const size = glove.r * H * (1.2 + this.gloveKick[i as 0 | 1] * 0.25);
      ctx.globalCompositeOperation = "lighter";
      stamp(
        ctx,
        this.glows[i === 0 ? 1 : 2]!,
        x,
        y,
        size * 1.6,
        0.25 + this.gloveKick[i as 0 | 1] * 0.5,
      );
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      // La mano derecha (o la que esté a la derecha del centro, si hay una sola) va espejada.
      const mirror = i === 1 || (!this.gloves[1].visible && glove.x > this.aspect / 2) ? -1 : 1;
      ctx.setTransform(k * mirror, 0, 0, k, x * k, y * k);
      ctx.drawImage(this.glove, -size, -size, size * 2, size * 2);
      ctx.setTransform(k, 0, 0, k, 0, 0);
    }

    // Gol: la red se ilumina entera un momento.
    if (this.netFlash > 0.01 && this.netPattern) {
      const size = Math.max(40, H * 0.09) / 128;
      this.netPattern.setTransform(MATRIX.setMatrixValue(`scale(${size})`));
      ctx.globalAlpha = Math.min(0.5, this.netFlash * 0.6);
      ctx.fillStyle = this.netPattern;
      ctx.fillRect(0, 0, s.w, s.h);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = this.netFlash * (game.reducedMotion ? 0.08 : 0.22);
      ctx.fillStyle = "rgb(239,68,68)";
      ctx.fillRect(0, 0, s.w, s.h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    this.impact.rings(ctx);
    this.popups.draw(ctx, s.font, game.reducedMotion);
    this.impact.end(s, game.reducedMotion);
  }
}

const MATRIX = typeof DOMMatrix === "undefined" ? (null as unknown as DOMMatrix) : new DOMMatrix();
