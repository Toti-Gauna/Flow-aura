import type { MotionGame } from "@/components/games/motion/motion-stage";
import {
  createSable,
  ORB,
  resetSable,
  SABLE,
  SABLE_EVENT,
  sableAccuracy,
  stepSable,
  type SableEvent,
  type SableMode,
  type SableState,
} from "@/lib/games/sable/sable";

import { gameAudio, playNoise, playTone, setGameAudioMuted } from "./kit/audio";
import {
  Backdrop,
  dust,
  glowSprite,
  HudSync,
  makeCanvas,
  Particles,
  Popups,
  Ribbon,
  softBlob,
  stamp,
  TAU,
  vignette,
  type Scene,
  type Surface,
} from "./kit/canvas";
import { createHandPoints, readHands } from "./kit/hands";

export interface SableOptions {
  mode: SableMode;
  labels: {
    combo: (count: number, bonus: number) => string;
    comboNote: (count: number) => string;
    sliced: string;
    bestCombo: string;
    accuracy: string;
    bombs: string;
  };
}

/** Tonos de las auras ("r,g,b"): turquesa, cian, violeta, magenta, lima, coral. */
const HUES = ["0,221,179", "56,189,248", "167,139,250", "244,114,182", "163,230,53", "251,146,60"];
const GOLD = "250,204,21";
const STATIC = "239,68,68";
const HAND_RGB = ["0,221,179", "250,204,21"] as const;
const HAND_FILL = ["rgb(120,255,225)", "rgb(255,230,140)"] as const;
const SPRITE = 192;
const MAX_HALVES = 32;
const MAX_SLASHES = 10;
/** Semitonos de una pentatónica: cada aura del tajo suena más aguda. */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19];

/** Un aura: esfera de luz con brillo arriba a la izquierda y un remolino adentro. */
function paintOrb(rgb: string, bomb: boolean): HTMLCanvasElement {
  const canvas = makeCanvas(SPRITE, SPRITE);
  const ctx = canvas.getContext("2d")!;
  const c = SPRITE / 2;
  const r = c - 4;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, TAU);
  ctx.clip();
  const body = ctx.createRadialGradient(c - r * 0.35, c - r * 0.4, r * 0.05, c, c, r);
  if (bomb) {
    body.addColorStop(0, "#4b4660");
    body.addColorStop(0.45, "#15131f");
    body.addColorStop(1, "#050409");
  } else {
    body.addColorStop(0, "#ffffff");
    body.addColorStop(0.22, `rgba(${rgb},1)`);
    body.addColorStop(0.75, `rgba(${rgb},0.72)`);
    body.addColorStop(1, `rgba(${rgb},0.95)`);
  }
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, SPRITE, SPRITE);
  // Profundidad: el lado de abajo más denso, como una gota de luz.
  const depth = ctx.createLinearGradient(0, c - r, 0, c + r);
  depth.addColorStop(0, "rgba(255,255,255,0.18)");
  depth.addColorStop(0.55, "rgba(0,0,0,0)");
  depth.addColorStop(1, bomb ? "rgba(0,0,0,0.5)" : "rgba(10,8,40,0.38)");
  ctx.fillStyle = depth;
  ctx.fillRect(0, 0, SPRITE, SPRITE);
  // Remolino interno.
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = bomb
      ? `rgba(${STATIC},${0.5 - i * 0.12})`
      : `rgba(255,255,255,${0.42 - i * 0.1})`;
    ctx.lineWidth = bomb ? 3 : 5 - i;
    ctx.beginPath();
    ctx.arc(c, c, r * (0.34 + i * 0.17), i * 2.1, i * 2.1 + 2.2 + i * 0.5);
    ctx.stroke();
  }
  // Borde de luz.
  const rim = ctx.createRadialGradient(c, c, r * 0.78, c, c, r);
  rim.addColorStop(0, "rgba(255,255,255,0)");
  rim.addColorStop(1, bomb ? `rgba(${STATIC},0.85)` : "rgba(255,255,255,0.55)");
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, SPRITE, SPRITE);
  return canvas;
}

interface Half {
  life: number;
  sprite: number;
  side: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  cut: number;
  rot: number;
  spin: number;
}

interface Slash {
  life: number;
  x: number;
  y: number;
  angle: number;
  length: number;
  hand: number;
}

export class SableScene implements Scene<SableOptions> {
  private readonly state: SableState = createSable(1);
  private readonly hands = createHandPoints();
  private readonly ribbons = [new Ribbon(22), new Ribbon(22)] as const;
  private readonly particles = new Particles(520);
  private readonly popups = new Popups(10);
  private readonly backdrop = new Backdrop();
  private readonly hud = new HudSync();
  private readonly hudExtra: { lives?: number; maxLives?: number; time?: number; note?: string } =
    {};
  private readonly sprites: HTMLCanvasElement[] = [];
  private readonly glows: HTMLCanvasElement[] = [];
  private readonly halves: Half[] = Array.from({ length: MAX_HALVES }, () => ({
    life: 0,
    sprite: 0,
    side: 1,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: 0,
    cut: 0,
    rot: 0,
    spin: 0,
  }));
  private readonly slashes: Slash[] = Array.from({ length: MAX_SLASHES }, () => ({
    life: 0,
    x: 0,
    y: 0,
    angle: 0,
    length: 0,
    hand: 0,
  }));
  private nextHalf = 0;
  private nextSlash = 0;
  private flash = 0;
  private flashRgb = "255,255,255";
  private danger = 0;
  private clock = 0;
  private finished = false;
  private note: string | undefined;
  private noteLeft = 0;
  private muted: boolean | null = null;
  private aspect = 16 / 9;

  constructor() {
    for (const hue of HUES) {
      this.sprites.push(paintOrb(hue, false));
      this.glows.push(glowSprite(hue));
    }
    this.sprites.push(paintOrb(GOLD, false), paintOrb(STATIC, true));
    this.glows.push(glowSprite(GOLD), glowSprite(STATIC), glowSprite("255,255,255", 0.3));
  }

  resize(s: Surface): void {
    this.aspect = s.w / s.h;
    this.state.aspect = this.aspect;
    this.backdrop.build(s, (ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#050816");
      sky.addColorStop(0.55, "#0a1230");
      sky.addColorStop(1, "#06121c");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      // Auroras: turquesa arriba a la izquierda, violeta a la derecha.
      softBlob(ctx, w * 0.2, h * 0.18, w * 0.5, h * 0.42, "0,221,179", 0.2);
      softBlob(ctx, w * 0.85, h * 0.3, w * 0.45, h * 0.5, "124,58,237", 0.24);
      softBlob(ctx, w * 0.55, h * 0.05, w * 0.6, h * 0.25, "56,189,248", 0.12);
      // El resplandor de abajo, de donde saltan las auras.
      softBlob(ctx, w * 0.5, h * 1.08, w * 0.75, h * 0.42, "0,221,179", 0.5);
      softBlob(ctx, w * 0.5, h * 1.04, w * 0.4, h * 0.18, "250,204,21", 0.3);
      dust(ctx, w, h * 0.8, Math.round((w * h) / 9000), 11, 0.5);
      // Haces de luz que suben desde el piso.
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        const x = w * (0.08 + i * 0.14);
        const beam = ctx.createLinearGradient(0, h, 0, h * 0.25);
        beam.addColorStop(0, `rgba(${i % 2 ? "0,221,179" : "125,211,252"},0.1)`);
        beam.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(x - w * 0.012, h);
        ctx.lineTo(x + w * 0.012, h);
        ctx.lineTo(x + w * 0.05 + (i - 3) * w * 0.03, h * 0.25);
        ctx.lineTo(x - w * 0.05 + (i - 3) * w * 0.03, h * 0.25);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      vignette(ctx, w, h, 0.5);
    });
  }

  reset(game: MotionGame, options: SableOptions): void {
    resetSable(this.state, (Date.now() ^ (game.run * 7919)) >>> 0, options.mode, this.aspect);
    this.particles.clear();
    this.popups.clear();
    this.ribbons[0].clear();
    this.ribbons[1].clear();
    for (const half of this.halves) half.life = 0;
    for (const slash of this.slashes) slash.life = 0;
    this.flash = 0;
    this.danger = 0;
    this.finished = false;
    this.note = undefined;
    this.noteLeft = 0;
    this.hud.reset();
    this.hands[0].visible = this.hands[1].visible = false;
  }

  private onEvent(event: SableEvent, s: Surface, game: MotionGame, options: SableOptions): void {
    const H = s.h;
    const x = event.x * H;
    const y = event.y * H;
    const r = event.r * H;
    const calm = game.reducedMotion;
    switch (event.type) {
      case SABLE_EVENT.slice: {
        const sprite = event.kind === ORB.gold ? HUES.length : event.hue;
        // Dos mitades que se abren perpendiculares al tajo.
        const nx = -Math.sin(event.angle);
        const ny = Math.cos(event.angle);
        for (const side of [-1, 1]) {
          const half = this.halves[this.nextHalf]!;
          this.nextHalf = (this.nextHalf + 1) % MAX_HALVES;
          half.life = 0.9;
          half.sprite = sprite;
          half.side = side;
          half.x = x;
          half.y = y;
          half.r = r;
          half.cut = event.angle;
          half.rot = 0;
          half.spin = side * (2 + Math.random() * 4);
          half.vx = nx * side * H * 0.34 + Math.cos(event.angle) * H * 0.18;
          half.vy = ny * side * H * 0.34 + Math.sin(event.angle) * H * 0.18 - H * 0.2;
        }
        const slash = this.slashes[this.nextSlash]!;
        this.nextSlash = (this.nextSlash + 1) % MAX_SLASHES;
        slash.life = 0.22;
        slash.x = x;
        slash.y = y;
        slash.angle = event.angle;
        slash.length = r * 4.2;
        slash.hand = event.hand;
        this.particles.burst(x, y, calm ? 8 : 22, H * 0.7, 0.7, r * 0.55, sprite);
        this.particles.burst(x, y, calm ? 3 : 8, H * 1.1, 0.4, r * 0.22, this.glows.length - 1);
        this.flash = Math.max(this.flash, event.kind === ORB.gold ? 0.16 : 0.05);
        this.flashRgb = "255,255,255";
        this.popups.spawn(`+${event.value}`, x, y - r * 1.3, Math.max(22, H * 0.042), "#ffffff");
        if (event.chain >= 2) {
          this.note = options.labels.comboNote(event.chain);
          this.noteLeft = 1.2;
        }
        this.sliceSound(event.chain, event.kind === ORB.gold, game);
        break;
      }
      case SABLE_EVENT.bomb:
        this.particles.burst(x, y, calm ? 14 : 44, H * 1.2, 0.9, r * 0.7, HUES.length + 1);
        this.particles.burst(x, y, calm ? 6 : 16, H * 1.6, 0.5, r * 0.3, this.glows.length - 1);
        this.flash = 0.38;
        this.flashRgb = "255,80,80";
        this.danger = 1;
        game.sound("crash");
        break;
      case SABLE_EVENT.drop:
        this.danger = Math.max(this.danger, options.mode === "classic" ? 0.8 : 0.25);
        if (options.mode === "classic") game.sound("miss");
        break;
      case SABLE_EVENT.combo: {
        const hand = this.hands[event.hand]!;
        this.popups.spawn(
          options.labels.combo(event.chain, event.value),
          Math.min(s.w - H * 0.3, Math.max(H * 0.3, hand.x * H)),
          Math.max(H * 0.2, hand.y * H - H * 0.12),
          Math.max(30, H * 0.07),
          "#fde68a",
        );
        this.flash = Math.max(this.flash, 0.12);
        this.flashRgb = "250,204,21";
        game.sound("ring");
        break;
      }
      default:
        break;
    }
  }

  private sliceSound(chain: number, gold: boolean, game: MotionGame): void {
    if (game.muted) return;
    const a = gameAudio();
    if (!a) return;
    const t = a.ctx.currentTime;
    const semis = PENTA[Math.min(PENTA.length - 1, chain - 1)]!;
    const hz = 523.25 * Math.pow(2, semis / 12);
    playNoise(a, "bandpass", 3200, t, 0.1, 0.16);
    playTone(a, "triangle", hz, t, 0.22, 0.2);
    if (gold) playTone(a, "sine", hz * 2, t + 0.05, 0.4, 0.16);
  }

  frame(s: Surface, dt: number, _now: number, game: MotionGame, options: SableOptions): void {
    const { ctx } = s;
    const H = s.h;
    const state = this.state;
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
      const count = stepSable(state, this.hands, dt);
      for (let i = 0; i < count; i++) this.onEvent(state.events[i]!, s, game, options);

      if (this.noteLeft > 0) {
        this.noteLeft -= dt;
        if (this.noteLeft <= 0) this.note = undefined;
      }
      const extra = this.hudExtra;
      if (state.mode === "classic") {
        extra.lives = state.lives;
        extra.maxLives = SABLE.lives;
        extra.time = undefined;
      } else {
        extra.lives = undefined;
        extra.maxLives = undefined;
        extra.time = state.left;
      }
      extra.note = this.note;
      this.hud.push(game, state.score, extra);

      if (state.over) {
        this.finished = true;
        game.finish({
          score: state.score,
          stats: [
            { label: options.labels.sliced, value: String(state.sliced) },
            { label: options.labels.bestCombo, value: `×${state.bestCombo}` },
            { label: options.labels.accuracy, value: `${sableAccuracy(state)} %` },
            { label: options.labels.bombs, value: String(state.bombs) },
          ],
        });
      }
    }

    if (dt > 0) {
      this.particles.step(dt, H * 0.9, 1.8);
      this.popups.step(dt);
      this.flash = Math.max(0, this.flash - dt * 1.6);
      this.danger = Math.max(0, this.danger - dt * 1.4);
      for (const half of this.halves) {
        if (half.life <= 0) continue;
        half.life -= dt;
        half.vy += SABLE.gravity * H * dt;
        half.x += half.vx * dt;
        half.y += half.vy * dt;
        half.rot += half.spin * dt;
      }
      for (const slash of this.slashes) if (slash.life > 0) slash.life -= dt;
    }

    // ── Dibujo ──
    this.backdrop.draw(s);

    // Halos (luz aditiva) detrás de las auras.
    ctx.globalCompositeOperation = "lighter";
    for (const orb of state.orbs) {
      if (!orb.active) continue;
      const glow =
        orb.kind === ORB.gold ? HUES.length : orb.kind === ORB.bomb ? HUES.length + 1 : orb.hue;
      stamp(
        ctx,
        this.glows[glow]!,
        orb.x * H,
        orb.y * H,
        orb.r * H * 2.5,
        orb.kind === ORB.bomb ? 0.55 : 0.75,
      );
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // Auras.
    const k = s.dpr;
    for (const orb of state.orbs) {
      if (!orb.active) continue;
      const sprite =
        orb.kind === ORB.gold ? HUES.length : orb.kind === ORB.bomb ? HUES.length + 1 : orb.hue;
      const r = orb.r * H;
      const cos = Math.cos(orb.angle) * k;
      const sin = Math.sin(orb.angle) * k;
      ctx.setTransform(cos, sin, -sin, cos, orb.x * H * k, orb.y * H * k);
      ctx.drawImage(this.sprites[sprite]!, -r, -r, r * 2, r * 2);
      if (orb.kind === ORB.bomb) {
        // Chispas de estática alrededor.
        ctx.strokeStyle = "rgba(255,150,150,0.9)";
        ctx.lineWidth = Math.max(1.5, r * 0.05);
        ctx.beginPath();
        for (let arc = 0; arc < 3; arc++) {
          let a = Math.random() * TAU;
          let d = r * 1.02;
          ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
          for (let step = 0; step < 4; step++) {
            a += (Math.random() - 0.5) * 0.7;
            d = r * (1.05 + Math.random() * 0.4);
            ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
          }
        }
        ctx.stroke();
      }
    }

    // Mitades cortadas.
    for (const half of this.halves) {
      if (half.life <= 0) continue;
      const angle = half.cut + half.rot;
      const cos = Math.cos(angle) * k;
      const sin = Math.sin(angle) * k;
      ctx.setTransform(cos, sin, -sin, cos, half.x * k, half.y * k);
      ctx.globalAlpha = Math.min(1, half.life * 2.2);
      const sprite = this.sprites[half.sprite]!;
      if (half.side < 0) {
        ctx.drawImage(sprite, 0, 0, SPRITE, SPRITE / 2, -half.r, -half.r, half.r * 2, half.r);
      } else {
        ctx.drawImage(sprite, 0, SPRITE / 2, SPRITE, SPRITE / 2, -half.r, 0, half.r * 2, half.r);
      }
    }
    ctx.globalAlpha = 1;

    // El destello del tajo.
    ctx.globalCompositeOperation = "lighter";
    for (const slash of this.slashes) {
      if (slash.life <= 0) continue;
      const t = slash.life / 0.22;
      const cos = Math.cos(slash.angle) * k;
      const sin = Math.sin(slash.angle) * k;
      ctx.setTransform(cos, sin, -sin, cos, slash.x * k, slash.y * k);
      ctx.globalAlpha = t;
      ctx.fillStyle = HAND_FILL[slash.hand as 0 | 1] ?? HAND_FILL[0];
      const length = slash.length * (1.4 - 0.4 * t);
      const width = Math.max(1.5, H * 0.006 * t);
      ctx.beginPath();
      ctx.moveTo(-length, 0);
      ctx.lineTo(0, -width);
      ctx.lineTo(length, 0);
      ctx.lineTo(0, width);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.setTransform(k, 0, 0, k, 0, 0);

    this.particles.draw(ctx, this.glows);

    // Manos: la cinta de luz y la punta.
    for (let i = 0; i < 2; i++) {
      const hand = this.hands[i]!;
      if (!hand.visible) continue;
      const sharp = hand.speed >= SABLE.bladeSpeed;
      const glow = glowSprite(HAND_RGB[i as 0 | 1]);
      this.ribbons[i]!.draw(
        ctx,
        this.clock,
        sharp ? 0.28 : 0.16,
        H * (sharp ? 0.016 : 0.007),
        HAND_FILL[i as 0 | 1],
        glow,
        sharp ? 1 : 0.5,
      );
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, glow, hand.x * H, hand.y * H, H * (sharp ? 0.085 : 0.05), 0.9);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = Math.max(2, H * 0.004);
      ctx.beginPath();
      ctx.arc(hand.x * H, hand.y * H, H * 0.018, 0, TAU);
      ctx.stroke();
    }

    this.popups.draw(ctx, s.font, game.reducedMotion);

    // Luz de pantalla (corta y suave; más suave todavía con movimiento reducido).
    const flash = game.reducedMotion ? Math.min(this.flash, 0.08) : this.flash;
    if (flash > 0.004) {
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(${this.flashRgb},1)`;
      ctx.globalAlpha = flash;
      ctx.fillRect(0, 0, s.w, s.h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    if (this.danger > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, this.glows[HUES.length + 1]!, s.w / 2, s.h * 1.05, s.w * 0.75, this.danger * 0.7);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  }
}
