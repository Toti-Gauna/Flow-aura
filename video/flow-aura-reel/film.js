/*
 * flow-aura · reel vertical (1080 × 1920, 30 cps, 31 s, 120 BPM: un pulso cada 0,5 s).
 *
 * La película es una función pura del tiempo: renderFrame(t) dibuja el cuadro t en el canvas,
 * así el render (render.mjs) puede pedir cualquier cuadro en cualquier orden y siempre sale
 * igual. Todo el azar sale de un generador con semilla. Guion y tiempos: STORYBOARD.md.
 *
 * Lenguaje visual: punto de luz sobre un hilo, discos, anillo con flechas, píldoras unidas por
 * hilos (reel de referencia ámbar sobre negro, llevado a la paleta de flow-aura) y tres ideas
 * de D Tools: rieles de luz en abanico (Lightrails), letras hechas de líneas verticales
 * (MacBook Pro Type) y la grilla de construcción del logo (Logo Grid Motion).
 */
(() => {
  "use strict";

  const W = 1080;
  const H = 1920;
  const CX = W / 2;
  const CY = H / 2;
  const FPS = 30;
  const DURATION = 31;

  const C = {
    bg: "#07070b",
    navy: "#070a1f",
    ink: "#f5f5fa",
    ink2: "#a1a1b5",
    teal: "#00ddb3",
    cyan: "#22d3ee",
    violet: "#7b5cff",
    magenta: "#e040fb",
    paper: "#eef1fb",
  };

  const canvas = document.getElementById("stage");
  // `let`: el cierre dibuja el logo en una capa propia cambiando el contexto un momento.
  let ctx = canvas.getContext("2d");
  const LOGO_LAYER = document.createElement("canvas");
  LOGO_LAYER.width = 1080;
  LOGO_LAYER.height = 1920;

  // ---------------------------------------------------------------- utilidades
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const outCubic = (k) => 1 - Math.pow(1 - k, 3);
  const inCubic = (k) => k * k * k;
  const inOutCubic = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const outExpo = (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
  const inExpo = (k) => (k <= 0 ? 0 : Math.pow(2, 10 * k - 10));
  const outBack = (k, s = 1.4) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
  const outQuint = (k) => 1 - Math.pow(1 - k, 5);
  /** Sube en [a,b] y baja en [c,d]. */
  const window01 = (t, a, b, c, d) => Math.min(seg(t, a, b), 1 - seg(t, c, d));

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let r = Math.imul(s ^ (s >>> 15), 1 | s);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  }
  function mix(h1, h2, k) {
    const a = hexRgb(h1);
    const b = hexRgb(h2);
    const c = a.map((v, i) => Math.round(lerp(v, b[i], k)));
    return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  }

  const font = (weight, size, family = "Outfit") =>
    `${weight} ${size}px ${family === "Inter" ? '"Inter", system-ui' : '"Outfit"'}, sans-serif`;

  /** Punto de luz: halo grande, halo medio y núcleo blanco. */
  function glowDot(x, y, r, color, a = 1, halo = 7) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * halo);
    g.addColorStop(0, rgba(color, 0.55 * a));
    g.addColorStop(0.25, rgba(color, 0.18 * a));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * halo, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** Halo suave (sin núcleo) para iluminar zonas. */
  function bloom(x, y, r, color, a) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, a));
    g.addColorStop(0.45, rgba(color, a * 0.35));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  /**
   * Texto con aparición letra por letra (desenfoque → nítido, sube 24 px).
   * runs: [{ s, weight, size, fill, family }] en una misma línea, centrados en x.
   */
  function textRuns(runs, x, y, p, opts = {}) {
    const { align = "center", stagger = 0.06, rise = 24, blur = 10, alpha = 1, glow } = opts;
    if (alpha <= 0) return;
    const chars = [];
    let total = 0;
    for (const run of runs) {
      ctx.font = font(run.weight, run.size, run.family);
      ctx.letterSpacing = (run.ls || 0) + "px";
      for (let i = 0; i < run.s.length; i++) {
        // hasta esta letra inclusive, menos la letra: respeta el kerning con la anterior
        const before =
          ctx.measureText(run.s.slice(0, i + 1)).width - ctx.measureText(run.s[i]).width;
        chars.push({ ch: run.s[i], run, x: total + before });
      }
      total += ctx.measureText(run.s).width;
    }
    const x0 = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
    const base = ctx.globalAlpha;
    const n = chars.length;
    const span = 1 + stagger * (n - 1);
    ctx.save();
    ctx.textBaseline = "middle";
    for (let i = 0; i < n; i++) {
      const c = chars[i];
      if (c.ch === " ") continue;
      const k = clamp(p * span - i * stagger);
      if (k <= 0) continue;
      const e = outCubic(k);
      ctx.font = font(c.run.weight, c.run.size, c.run.family);
      ctx.letterSpacing = (c.run.ls || 0) + "px";
      ctx.globalAlpha = base * alpha * clamp(k * 1.6);
      ctx.filter = k < 1 ? `blur(${((1 - e) * blur).toFixed(2)}px)` : "none";
      let fill = c.run.fill;
      if (typeof fill === "function") fill = fill(x0 + c.x, y);
      ctx.fillStyle = fill;
      if (glow) {
        ctx.shadowColor = glow;
        ctx.shadowBlur = 28;
      }
      ctx.fillText(c.ch, x0 + c.x, y + (1 - e) * rise);
    }
    ctx.restore();
    return total;
  }

  function measureRuns(runs) {
    let total = 0;
    for (const run of runs) {
      ctx.font = font(run.weight, run.size, run.family);
      ctx.letterSpacing = (run.ls || 0) + "px";
      total += ctx.measureText(run.s).width;
    }
    ctx.letterSpacing = "0px";
    return total;
  }

  /** Degradé de marca horizontal entre x0 y x1 (teal → cian → violeta). */
  function auraGradient(x0, x1, y = 0) {
    const g = ctx.createLinearGradient(x0, y, x1, y);
    g.addColorStop(0, C.teal);
    g.addColorStop(0.52, C.cyan);
    g.addColorStop(1, C.violet);
    return g;
  }

  /** Destello de cuatro puntas (el «sparkle» de la referencia). */
  function sparkle(x, y, r, color, a = 1, rot = 0) {
    if (a <= 0 || r <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha *= a;
    ctx.fillStyle = color;
    ctx.beginPath();
    const k = 0.18;
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * k, -r * k, r, 0);
    ctx.quadraticCurveTo(r * k, r * k, 0, r);
    ctx.quadraticCurveTo(-r * k, r * k, -r, 0);
    ctx.quadraticCurveTo(-r * k, -r * k, 0, -r);
    ctx.fill();
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2));
  }

  // ---------------------------------------------------------------- precálculos
  const R = rng(20261214);

  // Grano: seis capas de ruido que se alternan por cuadro.
  const grain = [];
  for (let k = 0; k < 6; k++) {
    const c = document.createElement("canvas");
    c.width = 540;
    c.height = 960;
    const g = c.getContext("2d");
    const img = g.createImageData(540, 960);
    const rr = rng(1000 + k);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(rr() * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grain.push(c);
  }

  // Rieles de luz (Lightrails): 84 rieles en abanico.
  const RAILS = Array.from({ length: 84 }, (_, i) => {
    const u = (i / 83) * 2 - 1;
    return { u, phase: R(), speed: 0.55 + R() * 0.6, bright: 0.55 + R() * 0.45 };
  });
  const RAIL_LAYER = document.createElement("canvas");
  RAIL_LAYER.width = W;
  RAIL_LAYER.height = H;
  function railColor(u) {
    const a = Math.abs(u);
    if (a < 0.12) return mix("#ffffff", "#b9fff0", a / 0.12);
    if (a < 0.35) return mix("#b9fff0", C.teal, (a - 0.12) / 0.23);
    if (a < 0.6) return mix(C.teal, C.cyan, (a - 0.35) / 0.25);
    if (a < 0.85) return mix(C.cyan, C.violet, (a - 0.6) / 0.25);
    return mix(C.violet, "#3a2a9e", (a - 0.85) / 0.15);
  }

  // Letras de líneas (MacBook Pro Type): máscara de «AURA» y columnas.
  const TYPE = (() => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = 560;
    return { mask: c, cols: [], ready: false, top: 0, bottom: 0 };
  })();
  function buildType() {
    const g = TYPE.mask.getContext("2d");
    g.clearRect(0, 0, W, 560);
    g.fillStyle = "#fff";
    g.font = font(800, 360);
    g.letterSpacing = "6px";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("AURA", W / 2, 290);
    const data = g.getImageData(0, 0, W, 560).data;
    const rr = rng(77);
    let top = 560;
    let bottom = 0;
    for (let x = 0; x < W; x += 5) {
      let y0 = -1;
      let y1 = -1;
      for (let y = 0; y < 560; y++) {
        if (data[(y * W + x) * 4 + 3] > 40) {
          if (y0 < 0) y0 = y;
          y1 = y;
        }
      }
      if (y0 >= 0) {
        top = Math.min(top, y0);
        bottom = Math.max(bottom, y1);
        TYPE.cols.push({
          x,
          y0,
          y1,
          b: 0.72 + rr() * 0.28,
          delay: rr() * 0.45,
          streakUp: 40 + rr() * 220,
          streakDown: 20 + rr() * 120,
          hot: rr() < 0.12,
        });
      }
    }
    TYPE.top = top;
    TYPE.bottom = bottom;
    TYPE.layer = document.createElement("canvas");
    TYPE.layer.width = W;
    TYPE.layer.height = 560;
    TYPE.ready = true;
  }

  // Cintas suaves del tramo claro (se dibujan una sola vez, desenfocadas).
  const RIBBONS = (() => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H * 2;
    const g = c.getContext("2d");
    const rr = rng(5);
    g.filter = "blur(38px)";
    const colors = [C.teal, C.cyan, C.violet, C.magenta, C.teal, C.cyan];
    for (let i = 0; i < 9; i++) {
      const x = rr() * W;
      const y = rr() * H * 2;
      g.strokeStyle = rgba(colors[i % colors.length], 0.22 + rr() * 0.2);
      g.lineWidth = 40 + rr() * 70;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x - 500, y + 700);
      g.bezierCurveTo(x - 120, y + 200, x + 80, y - 100, x + 520, y - 760);
      g.stroke();
    }
    return c;
  })();

  // Logo: geometría de components/brand/aura-logo.tsx (AURA_LOGO).
  const LOGO = {
    flow: {
      stroke: 16,
      paths: [
        "M33 119 V47 A26 26 0 0 1 59 21",
        "M18 51 H55",
        "M85 21 V119",
        "M181 85 A34 34 0 1 0 113 85 A34 34 0 1 0 181 85",
        "M209 51 V93 A26 26 0 0 0 261 93 V51",
        "M261 93 A26 26 0 0 0 313 93 V51",
      ],
    },
    aura: {
      stroke: 22,
      paths: [
        "M427 85 A31 31 0 1 0 365 85 A31 31 0 1 0 427 85",
        "M427 54 V116",
        "M462 54 V84 C462 103 474 116 490 116 C506 116 518 103 518 84",
        "M518 54 V116",
        "M554 116 V54",
        "M554 84 C554 64 566 54 582 54 H588",
        "M681 85 A31 31 0 1 0 619 85 A31 31 0 1 0 681 85",
        "M681 54 V116",
      ],
    },
    play: "M391 75 L391 95 L408 85 Z",
    scale: 1.3,
  };
  LOGO.w = 702 * LOGO.scale;
  LOGO.x = (W - LOGO.w) / 2;
  LOGO.y = CY - 70 * LOGO.scale - 40;

  const strokeOrder = [
    ...LOGO.flow.paths.map((d) => ({ d, w: LOGO.flow.stroke, aura: false })),
    ...LOGO.aura.paths.map((d) => ({ d, w: LOGO.aura.stroke, aura: true })),
  ];
  function buildLogo() {
    const svg = document.getElementById("geom");
    for (const s of strokeOrder) {
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", s.d);
      svg.appendChild(p);
      s.el = p;
      s.len = p.getTotalLength();
      s.path = new Path2D(s.d);
    }
    // Cada trazo empieza cuando termina el anterior, con un leve solape.
    const total = strokeOrder.reduce((a, s) => a + s.len, 0);
    let acc = 0;
    for (const s of strokeOrder) {
      s.a = acc / total;
      acc += s.len;
      s.b = acc / total;
    }
  }

  // ---------------------------------------------------------------- escenas

  /** 0–3 s · «Arranquemos.»: el punto cae por el hilo y abre dos discos de luz. */
  function scene1(t) {
    const fall = inCubic(seg(t, 0.15, 1.0));
    const threadEnd = lerp(0, CY, outCubic(seg(t, 0.0, 0.95)));
    const fade = 1 - seg(t, 2.55, 3.0);
    // hilo
    ctx.save();
    ctx.strokeStyle = rgba("#ffffff", 0.32 * fade);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CX, 0);
    ctx.lineTo(CX, threadEnd);
    ctx.stroke();
    ctx.restore();

    if (t < 1.0) {
      glowDot(CX, lerp(-30, CY, fall), 9, C.cyan, 1);
      return;
    }
    // discos
    const open = outExpo(seg(t, 1.0, 1.9));
    const close = inCubic(seg(t, 2.45, 2.95));
    const d = lerp(0, 430, open) * (1 - close);
    const rx = lerp(30, 340, open) * (1 + close * 0.8);
    for (const [dir, color] of [
      [-1, C.violet],
      [1, C.teal],
    ]) {
      const y = CY + dir * d;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(CX, y);
      ctx.scale(1, 0.16);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 1.6);
      g.addColorStop(0, rgba("#ffffff", 0.95));
      g.addColorStop(0.18, rgba(C.cyan, 0.85));
      g.addColorStop(0.5, rgba(color, 0.45));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      bloom(CX, y, rx * 1.1, color, 0.22 * open);
      glowDot(CX, y + dir * 22, 6, C.cyan, open * (1 - close));
    }
    // hilo ondulado entre los discos
    const wave = outCubic(seg(t, 1.15, 2.1)) * (1 - close);
    if (wave > 0) {
      ctx.save();
      ctx.strokeStyle = rgba("#ffffff", 0.45 * wave);
      ctx.lineWidth = 2;
      ctx.beginPath();
      const steps = 80;
      for (let i = 0; i <= steps * wave; i++) {
        const k = i / steps;
        const y = CY - d + k * 2 * d;
        const x = CX + Math.sin(k * Math.PI * 2 + t * 3) * 46 * Math.sin(k * Math.PI);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }
    // texto
    textRuns(
      [{ s: "Arranquemos.", weight: 300, size: 64, fill: C.ink, ls: 1 }],
      CX,
      CY,
      seg(t, 1.2, 2.0),
      { alpha: 1 - seg(t, 2.35, 2.7) },
    );
    // destello de cierre
    const flash = window01(t, 2.8, 2.98, 3.0, 3.25);
    bloom(CX, CY, 900, C.cyan, 0.5 * flash);
  }

  /** 3–5 s · «Tu streaming,»: rieles de luz en abanico (Lightrails). */
  function scene2(t) {
    const lt = t - 3.0;
    const vpY = lerp(820, 700, outCubic(seg(t, 3.0, 5.0)));
    const collapse = inCubic(seg(t, 4.45, 5.0));
    const target = ctx;
    const lg = RAIL_LAYER.getContext("2d");
    lg.globalCompositeOperation = "source-over";
    lg.clearRect(0, 0, W, H);
    const ctxR = lg;
    ctxR.save();
    ctxR.globalCompositeOperation = "lighter";
    for (const r of RAILS) {
      const a = Math.abs(r.u);
      const grow = outExpo(seg(lt, a * 0.35, a * 0.35 + 0.75));
      if (grow <= 0) continue;
      const sway = Math.sin(lt * 1.8 + r.u * 4) * 26;
      const bx = CX + r.u * 1500 * (1 - collapse) + sway;
      const by = H + 80;
      const ex = lerp(CX, bx, grow);
      const ey = lerp(vpY, by, grow);
      const col = railColor(r.u);
      const alpha = r.bright * (1 - collapse) * (a > 0.9 ? 0.5 : 1);
      const g = ctxR.createLinearGradient(CX, vpY, ex, ey);
      g.addColorStop(0, rgba(col, 0));
      g.addColorStop(0.2, rgba(col, 0.5 * alpha));
      g.addColorStop(1, rgba(col, 1 * alpha));
      ctxR.strokeStyle = g;
      ctxR.lineWidth = 2 + 16 * Math.pow(1 - a, 2.2);
      ctxR.beginPath();
      ctxR.moveTo(CX, vpY);
      ctxR.lineTo(ex, ey);
      ctxR.stroke();
      // pulso que baja por el riel
      const s = (lt * r.speed + r.phase) % 1;
      if (s < grow) {
        const px = lerp(CX, bx, s);
        const py = lerp(vpY, by, s);
        const q = Math.max(0, s - 0.08);
        ctxR.strokeStyle = rgba("#ffffff", 0.7 * alpha * s);
        ctxR.lineWidth = 1 + 4 * (1 - a) * s;
        ctxR.beginPath();
        ctxR.moveTo(lerp(CX, bx, q), lerp(vpY, by, q));
        ctxR.lineTo(px, py);
        ctxR.stroke();
      }
    }
    ctxR.restore();
    target.save();
    target.globalCompositeOperation = "lighter";
    target.filter = "blur(22px)";
    target.globalAlpha = 0.9;
    target.drawImage(RAIL_LAYER, 0, 0);
    target.filter = "none";
    target.globalAlpha = 1;
    target.drawImage(RAIL_LAYER, 0, 0);
    target.restore();
    // brillo del punto de fuga
    bloom(CX, vpY, 520, C.cyan, 0.35 * (1 - collapse));
    glowDot(CX, vpY, 7 + 10 * collapse, C.cyan, 1);
    // texto
    textRuns(
      [{ s: "Tu streaming,", weight: 500, size: 84, fill: C.ink }],
      CX,
      470,
      seg(t, 3.25, 3.9),
      { alpha: 1 - seg(t, 4.5, 4.85) },
    );
  }

  /** Puntos del anillo → estrella de cuatro puntas (exponente 1 → 3). */
  function ringPoint(theta, R0, p) {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    return [
      Math.sign(c) * Math.pow(Math.abs(c), p) * R0,
      Math.sign(s) * Math.pow(Math.abs(s), p) * R0,
    ];
  }

  /** 5–9 s · «ahora» → «con aura»: anillo con flechas que se vuelve estrella. */
  function scene3(t) {
    const appear = outExpo(seg(t, 5.0, 5.7));
    const morph = outBack(seg(t, 6.95, 7.6), 1.2);
    const exitK = inExpo(seg(t, 8.45, 9.0));
    const p = lerp(1, 3.2, morph);
    const R0 = lerp(290, 420, morph) * (1 + exitK * 6);
    const rot = (t - 5) * 0.35 + morph * Math.PI * 0.25;
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(rot);
    const N = 360;
    const drawn = Math.floor(N * appear);
    const path = new Path2D();
    for (let i = 0; i <= drawn; i++) {
      const [x, y] = ringPoint((i / N) * Math.PI * 2 - Math.PI / 2, R0 * lerp(0.6, 1, appear), p);
      if (i === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    }
    const g = ctx.createConicGradient(t * 0.8, 0, 0);
    g.addColorStop(0, C.teal);
    g.addColorStop(0.33, C.cyan);
    g.addColorStop(0.66, C.violet);
    g.addColorStop(1, C.teal);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = g;
    ctx.globalAlpha = 0.35 * (1 - exitK);
    ctx.filter = "blur(18px)";
    ctx.lineWidth = 46;
    ctx.stroke(path);
    ctx.filter = "blur(4px)";
    ctx.lineWidth = 14;
    ctx.globalAlpha = 0.8 * (1 - exitK);
    ctx.stroke(path);
    ctx.filter = "none";
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba("#ffffff", 0.9 * (1 - exitK));
    ctx.stroke(path);
    ctx.globalAlpha = 1;
    // flechas: orbitan el anillo y se acomodan en las puntas de la estrella
    const orbit = (t - 5) * 1.6 * (1 - morph);
    for (let k = 0; k < 4; k++) {
      const theta = (k * Math.PI) / 2 + orbit + (Math.PI / 4) * (1 - morph);
      const R1 = R0 * lerp(0.6, 1, appear);
      const [x, y] = ringPoint(theta, R1, p);
      const [x2, y2] = ringPoint(theta + 0.02, R1, p);
      const tangent = Math.atan2(y2 - y, x2 - x);
      const out = Math.atan2(y, x);
      const ang = lerp(tangent, out, morph);
      const sz = 26 * appear * (1 - exitK);
      ctx.save();
      ctx.translate(x * (1 + 0.06 * morph), y * (1 + 0.06 * morph));
      ctx.rotate(ang);
      ctx.fillStyle = mix(C.cyan, "#ffffff", 0.3);
      ctx.shadowColor = C.cyan;
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.moveTo(sz, 0);
      ctx.lineTo(-sz * 0.7, -sz * 0.75);
      ctx.lineTo(-sz * 0.3, 0);
      ctx.lineTo(-sz * 0.7, sz * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    bloom(CX, CY, 700, C.violet, 0.18 * appear + 0.6 * exitK);

    const textA = 1 - seg(t, 6.75, 7.0);
    textRuns([{ s: "ahora", weight: 400, size: 88, fill: C.ink }], CX, CY, seg(t, 5.35, 5.9), {
      alpha: textA,
    });
    if (t > 6.95) {
      const w0 = measureRuns([{ s: "con ", weight: 300, size: 86 }]);
      const w1 = measureRuns([{ s: "aura", weight: 700, size: 96 }]);
      const x0 = CX - (w0 + w1) / 2;
      const grad = auraGradient(x0 + w0, x0 + w0 + w1);
      textRuns(
        [
          { s: "con ", weight: 300, size: 86, fill: C.ink },
          { s: "aura", weight: 700, size: 96, fill: grad },
        ],
        CX,
        CY,
        seg(t, 7.05, 7.7),
        { alpha: 1 - seg(t, 8.35, 8.6) },
      );
    }
  }

  /** 9–11 s · «AURA» hecha de líneas verticales (MacBook Pro Type). */
  function scene4a(t) {
    if (!TYPE.ready) buildType();
    const lt = t - 9.0;
    const out = seg(t, 10.7, 11.0);
    const layer = TYPE.layer;
    const g = layer.getContext("2d");
    g.clearRect(0, 0, W, 560);
    const shimmerX = lerp(-200, W + 200, inOutCubic(seg(t, 9.85, 10.6)));
    for (const c of TYPE.cols) {
      const k = outExpo(seg(lt, c.delay, c.delay + 0.55));
      if (k <= 0) continue;
      const yTop = lerp(TYPE.bottom, TYPE.top - c.streakUp, k);
      const grd = g.createLinearGradient(0, TYPE.bottom, 0, TYPE.top);
      grd.addColorStop(0, "#5a46ff");
      grd.addColorStop(0.35, mix(C.violet, C.cyan, 0.35));
      grd.addColorStop(0.7, C.cyan);
      grd.addColorStop(1, "#ffffff");
      g.strokeStyle = grd;
      const near = Math.max(0, 1 - Math.abs(c.x - shimmerX) / 120);
      g.globalAlpha = clamp(c.b + near * 0.6);
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(c.x + 1.5, TYPE.bottom + 2);
      g.lineTo(c.x + 1.5, yTop);
      g.stroke();
    }
    g.globalAlpha = 1;
    // recorte a la forma de las letras
    g.globalCompositeOperation = "destination-in";
    g.drawImage(TYPE.mask, 0, 0);
    g.globalCompositeOperation = "source-over";

    const oy = CY - 290 - 40;
    ctx.save();
    ctx.globalAlpha = 1 - out;
    const scale = lerp(1.06, 1, outCubic(seg(t, 9.0, 10.5)));
    ctx.translate(CX, oy + 290);
    ctx.scale(scale, scale);
    ctx.translate(-CX, -(oy + 290));
    // estelas fuera de las letras (Line streaks)
    ctx.globalCompositeOperation = "lighter";
    for (const c of TYPE.cols) {
      const k = outExpo(seg(lt, c.delay + 0.2, c.delay + 0.9));
      if (k <= 0) continue;
      const up = c.streakUp * k * (c.hot ? 1.8 : 1);
      const grd = ctx.createLinearGradient(0, oy + c.y0, 0, oy + c.y0 - up);
      grd.addColorStop(0, rgba(C.cyan, 0.45 * c.b));
      grd.addColorStop(1, rgba(C.violet, 0));
      ctx.strokeStyle = grd;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x + 1.5, oy + c.y0);
      ctx.lineTo(c.x + 1.5, oy + c.y0 - up);
      ctx.stroke();
      const dn = c.streakDown * k;
      const grd2 = ctx.createLinearGradient(0, oy + c.y1, 0, oy + c.y1 + dn);
      grd2.addColorStop(0, rgba(C.violet, 0.35 * c.b));
      grd2.addColorStop(1, rgba(C.violet, 0));
      ctx.strokeStyle = grd2;
      ctx.beginPath();
      ctx.moveTo(c.x + 1.5, oy + c.y1);
      ctx.lineTo(c.x + 1.5, oy + c.y1 + dn);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalCompositeOperation = "lighter";
    ctx.filter = "blur(18px)";
    ctx.globalAlpha = 0.85 * (1 - out);
    ctx.drawImage(layer, 0, oy);
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
    ctx.globalAlpha = 1 - out;
    ctx.drawImage(layer, 0, oy);
    ctx.restore();

    textRuns(
      [{ s: "STREAMING PREMIUM", weight: 500, size: 34, fill: C.ink2, ls: 14 }],
      CX,
      oy + TYPE.bottom + 140,
      seg(t, 9.7, 10.3),
      { alpha: 1 - out, stagger: 0.03 },
    );
  }

  /** 11–13 s · «Portadas reales» y la píldora que se abre en tarjeta. */
  function scene4b(t) {
    const enter = outCubic(seg(t, 10.85, 11.3));
    const exit = inCubic(seg(t, 12.6, 13.0));
    // fondo: malla de luz violeta y teal
    ctx.save();
    ctx.globalAlpha = enter * (1 - exit);
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#1a1050");
    bg.addColorStop(0.5, "#2a1a7a");
    bg.addColorStop(1, "#0b3b44");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    const drift = (t - 11) * 40;
    bloom(300 + drift, 600, 900, C.violet, 0.45 * enter * (1 - exit));
    bloom(850 - drift, 1350, 900, C.teal, 0.35 * enter * (1 - exit));
    bloom(500, 1900, 700, C.magenta, 0.18 * enter * (1 - exit));

    // sparkle + «Portadas reales»
    const sp = outBack(seg(t, 11.0, 11.35));
    const titleOut = seg(t, 11.85, 12.1);
    sparkle(CX, 800 - titleOut * 120, 38 * sp, "#ffffff", 1 - titleOut, (t - 11) * 0.8);
    bloom(CX, 800 - titleOut * 120, 160, C.cyan, 0.5 * sp * (1 - titleOut));
    textRuns(
      [
        { s: "Portadas ", weight: 400, size: 78, fill: C.ink },
        { s: "reales", weight: 300, size: 78, fill: "#c9fff3" },
      ],
      CX,
      930 - titleOut * 120,
      seg(t, 11.15, 11.65),
      { alpha: 1 - titleOut },
    );

    // píldora blanca → tarjeta
    const pill = seg(t, 11.95, 12.25);
    if (pill > 0) {
      const open = outQuint(seg(t, 12.2, 12.6));
      const w = lerp(260, 860, open);
      const h = lerp(96, 220, open);
      const x = CX - w / 2 - exit * 900;
      const y = CY - h / 2;
      ctx.save();
      ctx.filter = `blur(${((1 - pill) * 14 + exit * 10).toFixed(1)}px)`;
      ctx.shadowColor = rgba("#ffffff", 0.7);
      ctx.shadowBlur = 60 * (1 - open) + 20;
      const fill = ctx.createLinearGradient(x, y, x + w, y + h);
      fill.addColorStop(0, mix("#ffffff", C.teal, open * 0.9));
      fill.addColorStop(1, mix("#fffbe0", C.cyan, open * 0.85));
      ctx.fillStyle = fill;
      roundRect(x, y, w, h, lerp(48, 46, open));
      ctx.fill();
      ctx.restore();
      // contenido de la tarjeta
      const c = seg(t, 12.35, 12.75);
      if (c > 0) {
        sparkle(x + 104, y + h / 2, 44 * outBack(c), "#ffffff", 1 - exit, 0.2);
        ctx.save();
        ctx.globalAlpha = 1 - exit;
        textRuns(
          [{ s: "Hero de cine", weight: 600, size: 62, fill: "#ffffff" }],
          x + 200,
          y + h / 2 - 34,
          c,
          {
            align: "left",
            stagger: 0.04,
          },
        );
        textRuns(
          [{ s: "con el logo de cada título", weight: 400, size: 36, fill: rgba("#ffffff", 0.82) }],
          x + 200,
          y + h / 2 + 40,
          seg(t, 12.45, 12.85),
          { align: "left", stagger: 0.02 },
        );
        ctx.restore();
      }
    }
  }

  /** 13–17 s · los cinco puntos y el arco que salta («celu, compu y tele»). */
  function scene5(t) {
    const DOT_Y = 1000;
    const xs = [0, 1, 2, 3, 4].map((i) => CX + (i - 2) * 160);
    const lines = seg(t, 15.55, 16.2);
    const merge = inOutCubic(seg(t, 16.25, 16.75));
    const heights = [230, 330, 280, 360, 470];
    const colors = [C.teal, C.cyan, C.teal, C.violet, C.cyan];
    for (let i = 0; i < 5; i++) {
      const pop = outBack(seg(t, 13.0 + i * 0.08, 13.3 + i * 0.08));
      const landed =
        i === 0 ? seg(t, 13.35, 13.5) : seg(t, 13.5 + i * 0.5 - 0.05, 13.5 + i * 0.5 + 0.08);
      const x = lerp(xs[i], CX, merge);
      const lineH = outExpo(clamp(lines * 1.4 - i * 0.1)) * heights[i];
      const thisMerge = i === 2 ? 0 : merge;
      const top = DOT_Y - lineH * (1 - thisMerge);
      const a = pop * (i === 2 ? 1 : 1 - merge);
      if (lineH > 0 && a > 0) {
        ctx.save();
        const g = ctx.createLinearGradient(0, DOT_Y, 0, top);
        g.addColorStop(0, rgba("#ffffff", 0.6 * a));
        g.addColorStop(1, rgba("#ffffff", 0.15 * a));
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, DOT_Y);
        ctx.lineTo(x, top);
        ctx.stroke();
        ctx.restore();
        glowDot(x, top, 6, colors[i], a, 5);
      }
      if (lineH <= 0 || lines < 0.3)
        glowDot(
          x,
          DOT_Y,
          lerp(6, 9, landed),
          landed > 0 ? colors[i] : "#ffffff",
          a,
          lerp(2, 6, landed),
        );
    }
    // la línea central crece hasta arriba y el punto baja
    if (t > 16.25) {
      const up = outCubic(seg(t, 16.3, 16.75));
      const top = lerp(DOT_Y - heights[2], 120, up);
      const drop = inExpo(seg(t, 16.75, 17.0));
      ctx.save();
      ctx.strokeStyle = rgba("#ffffff", 0.45 * (1 - drop));
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(CX, DOT_Y);
      ctx.lineTo(CX, top);
      ctx.stroke();
      ctx.restore();
      glowDot(CX, lerp(top, DOT_Y, drop), 9 + drop * 20, C.cyan, 1, 7 + drop * 20);
      const open = inExpo(seg(t, 16.9, 17.12));
      if (open > 0) {
        ctx.save();
        ctx.fillStyle = mix("#bff7ec", C.paper, open);
        ctx.beginPath();
        ctx.arc(CX, DOT_Y, open * 2300, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    // arco que salta de punto en punto
    for (let i = 0; i < 4; i++) {
      const k = seg(t, 13.5 + i * 0.5, 14.0 + i * 0.5);
      if (k <= 0 || k >= 1) continue;
      const head = inOutCubic(k);
      const tail = inOutCubic(clamp(k * 1.25 - 0.25));
      const mx = (xs[i] + xs[i + 1]) / 2;
      const r = 80;
      const a0 = Math.PI + tail * Math.PI;
      const a1 = Math.PI + head * Math.PI;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.strokeStyle = rgba(colors[i + 1], 0.5);
      ctx.filter = "blur(8px)";
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(mx, DOT_Y, r, a0, a1);
      ctx.stroke();
      ctx.filter = "none";
      ctx.strokeStyle = mix(colors[i + 1], "#ffffff", 0.4);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(mx, DOT_Y, r, a0, a1);
      ctx.stroke();
      ctx.restore();
    }
    // texto
    textRuns(
      [
        { s: "En el ", weight: 300, size: 54, fill: C.ink2 },
        { s: "celu", weight: 500, size: 54, fill: C.ink },
        { s: ", la ", weight: 300, size: 54, fill: C.ink2 },
        { s: "compu", weight: 500, size: 54, fill: C.ink },
        { s: " y la ", weight: 300, size: 54, fill: C.ink2 },
        { s: "tele", weight: 500, size: 54, fill: C.ink },
      ],
      CX,
      DOT_Y + 130,
      seg(t, 13.55, 14.4),
      { alpha: 1 - seg(t, 15.7, 16.1), stagger: 0.025 },
    );
  }

  /** 17–24 s · tramo claro: píldoras unidas por hilos. */
  const PILLS = [
    { s: "Controlala con las manos", x: 540, y: 960, at: 17.25 },
    { s: "Jugá Aura Flow con tu celu", x: 560, y: 1580, at: 18.85 },
    { s: "Armá una Watch Party", x: 520, y: 2200, at: 20.45 },
    { s: "Sumá racha y niveles", x: 545, y: 2820, at: 22.05 },
  ];
  function pillSize(p) {
    const w = measureRuns([{ s: p.s, weight: 500, size: 52 }]) + 210;
    return [w, 148];
  }
  function camY(t) {
    let y = PILLS[0].y;
    for (let i = 1; i < PILLS.length; i++) {
      const k = inOutCubic(seg(t, PILLS[i].at - 0.55, PILLS[i].at + 0.05));
      y = lerp(y, PILLS[i].y, k);
    }
    // al final la cámara baja siguiendo el hilo que sale de la última píldora
    y += inCubic(seg(t, 23.35, 24.0)) * 520;
    return y - CY;
  }
  function threadPoints(a, b, side) {
    const [, ha] = pillSize(a);
    const x0 = a.x + side * 120;
    const y0 = a.y + ha / 2;
    const x1 = b.x - side * 60;
    const y1 = b.y - 74;
    return [x0, y0, x0 + side * 420, y0 + 260, x1 - side * 380, y1 - 300, x1, y1];
  }
  function bezier(p, k) {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = p;
    const u = 1 - k;
    return [
      u * u * u * x0 + 3 * u * u * k * x1 + 3 * u * k * k * x2 + k * k * k * x3,
      u * u * u * y0 + 3 * u * u * k * y1 + 3 * u * k * k * y2 + k * k * k * y3,
    ];
  }
  function scene6(t) {
    const enter = t >= 17.1 ? 1 : 0;
    const exit = seg(t, 23.6, 24.0);
    ctx.save();
    ctx.globalAlpha = enter * (1 - exit);
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, W, H);
    const cy = camY(t);
    ctx.drawImage(RIBBONS, 0, -cy * 0.35 - 200 + Math.sin(t * 0.6) * 30);
    ctx.restore();
    if (enter <= 0) return;
    const cy2 = camY(t);
    ctx.save();
    ctx.globalAlpha = 1 - exit;
    ctx.translate(0, -cy2);
    // hilos
    for (let i = 0; i < PILLS.length; i++) {
      const a = PILLS[i];
      const b = PILLS[i + 1];
      const side = i % 2 === 0 ? 1 : -1;
      let pts;
      let k;
      if (b) {
        pts = threadPoints(a, b, side);
        k = seg(t, b.at - 0.75, b.at);
      } else {
        const [, ha] = pillSize(a);
        pts = [
          a.x - 100,
          a.y + ha / 2,
          a.x - 300,
          a.y + 300,
          a.x + 260,
          a.y + 420,
          a.x - 240,
          a.y + 1100,
        ];
        k = seg(t, 23.25, 24.0);
      }
      if (k <= 0) continue;
      const head = outCubic(k);
      ctx.strokeStyle = "rgba(60,70,100,0.45)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let j = 0; j <= 60; j++) {
        const [x, y] = bezier(pts, (j / 60) * head);
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      const [sx, sy] = bezier(pts, 0);
      const [hx, hy] = bezier(pts, head);
      ctx.fillStyle = mix(C.violet, "#2a2a40", 0.2);
      ctx.beginPath();
      ctx.arc(sx, sy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.teal;
      ctx.beginPath();
      ctx.arc(hx, hy, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    // píldoras
    for (let i = 0; i < PILLS.length; i++) {
      const p = PILLS[i];
      const k = seg(t, p.at, p.at + 0.45);
      if (k <= 0) continue;
      const e = outBack(k, 1.6);
      const [w, h] = pillSize(p);
      const ww = lerp(h, w, outQuint(seg(t, p.at + 0.05, p.at + 0.5)));
      const x = p.x - ww / 2;
      const y = p.y - h / 2;
      const swing = Math.sin((t - p.at) * 3.2) * Math.exp(-(t - p.at) * 2.2) * 0.06;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(swing);
      ctx.scale(e, e);
      ctx.translate(-p.x, -p.y);
      ctx.shadowColor = rgba(C.teal, 0.55);
      ctx.shadowBlur = 50;
      ctx.shadowOffsetY = 16;
      const g = ctx.createLinearGradient(x, y, x + ww, y + h);
      g.addColorStop(0, C.teal);
      g.addColorStop(0.6, C.cyan);
      g.addColorStop(1, mix(C.cyan, C.violet, 0.55));
      ctx.fillStyle = g;
      roundRect(x, y, ww, h, h / 2);
      ctx.fill();
      ctx.shadowColor = "transparent";
      // filo de luz arriba
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 2;
      roundRect(x + 2, y + 2, ww - 4, h - 4, h / 2);
      ctx.stroke();
      ctx.save();
      roundRect(x, y, ww, h, h / 2);
      ctx.clip();
      sparkle(
        x + 78,
        p.y,
        30 * outBack(seg(t, p.at + 0.15, p.at + 0.45)),
        "#ffffff",
        1,
        (t - p.at) * 1.2,
      );
      textRuns(
        [{ s: p.s, weight: 500, size: 52, fill: "#ffffff" }],
        x + 134,
        p.y + 2,
        seg(t, p.at + 0.2, p.at + 0.75),
        {
          align: "left",
          stagger: 0.02,
          rise: 12,
          blur: 6,
        },
      );
      ctx.restore();
      ctx.restore();
    }
    ctx.restore();
  }

  /** 24–27 s · «Todo conectado.»: el punto traza una línea que se cierra en una píldora. */
  function scene7(t) {
    const w = 700;
    const h = 156;
    const exit = inCubic(seg(t, 26.35, 26.9));
    const x0 = CX - w / 2 + exit * 900;
    const y0 = CY - h / 2;
    const r = h / 2;
    // largo del contorno, empezando en el medio del lado izquierdo, en sentido horario por arriba
    const straight = w - h;
    const per = 2 * straight + 2 * Math.PI * r;
    const lead = outCubic(seg(t, 24.05, 24.5));
    const draw = inOutCubic(seg(t, 24.4, 25.3));
    // punto que entra desde la izquierda y deja una línea
    if (draw <= 0) {
      const sx = lerp(-40, x0, lead);
      ctx.save();
      ctx.strokeStyle = rgba("#ffffff", 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.max(0, sx - 300), CY);
      ctx.lineTo(sx, CY);
      ctx.stroke();
      ctx.restore();
      glowDot(sx, CY, 8, C.cyan, seg(t, 24.0, 24.15));
      return;
    }
    const path = new Path2D();
    path.moveTo(x0, CY);
    path.arc(x0 + r, CY, r, Math.PI, Math.PI * 1.5);
    path.lineTo(x0 + r + straight, y0);
    path.arc(x0 + r + straight, CY, r, -Math.PI / 2, Math.PI / 2);
    path.lineTo(x0 + r, y0 + h);
    path.arc(x0 + r, CY, r, Math.PI / 2, Math.PI);
    const len = per * draw;
    ctx.save();
    ctx.filter = exit > 0 ? `blur(${(exit * 16).toFixed(1)}px)` : "none";
    ctx.setLineDash([len, per]);
    ctx.lineCap = "round";
    // halo
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = rgba(C.teal, 0.5);
    ctx.lineWidth = 18;
    ctx.shadowColor = C.teal;
    ctx.shadowBlur = 40;
    ctx.stroke(path);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = mix(C.cyan, "#ffffff", 0.55);
    ctx.lineWidth = 4;
    ctx.stroke(path);
    ctx.restore();
    // luz que recorre el borde de arriba
    const done = seg(t, 25.3, 26.3);
    if (done > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const gx = lerp(x0 + r, x0 + w - r, inOutCubic(done));
      ctx.translate(gx, y0);
      ctx.scale(1, 0.28);
      const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, 150);
      gg.addColorStop(0, rgba("#ffffff", 0.8 * (1 - exit)));
      gg.addColorStop(0.3, rgba(C.cyan, 0.45 * (1 - exit)));
      gg.addColorStop(1, rgba(C.cyan, 0));
      ctx.fillStyle = gg;
      ctx.fillRect(-150, -150, 300, 300);
      ctx.restore();
    }
    textRuns(
      [{ s: "Todo conectado.", weight: 400, size: 60, fill: C.ink }],
      x0 + w / 2,
      CY + 2,
      seg(t, 25.0, 25.7),
      {
        alpha: 1 - exit,
      },
    );
    // el punto que queda es el centro desde donde se abre la grilla del cierre
    if (t > 26.75) glowDot(CX, CY, 7, C.cyan, seg(t, 26.75, 26.95));
  }

  /** 27–31 s · cierre: el logo se construye sobre su grilla (Logo Grid Motion). */
  function scene8(t) {
    if (!strokeOrder[0].path) buildLogo();
    const s = LOGO.scale;
    const ox = LOGO.x;
    const oy = LOGO.y;
    const X = (v) => ox + v * s;
    const Y = (v) => oy + v * s;
    const gridIn = seg(t, 27.0, 27.5);
    const guidesOut = seg(t, 29.5, 30.2);
    const fadeAll = seg(t, 30.7, 31.0);
    glowDot(CX, CY, 7, C.cyan, 1 - seg(t, 27.1, 27.45), lerp(7, 14, gridIn));

    // grilla de puntos
    ctx.save();
    ctx.globalAlpha = 0.24 * gridIn * (1 - guidesOut * 0.7) * (1 - fadeAll);
    ctx.fillStyle = "#ffffff";
    for (let y = 24; y < H; y += 40) {
      for (let x = 20; x < W; x += 40) {
        const d = Math.hypot(x - CX, y - CY);
        if (d > lerp(0, 1400, outCubic(gridIn))) continue;
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
    ctx.restore();

    // guías: horizontales (ascendente, altura de x, línea de base) y verticales de los fustes
    const guideA = 0.5 * (1 - guidesOut) * (1 - fadeAll);
    ctx.save();
    ctx.strokeStyle = rgba(C.cyan, guideA);
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 8]);
    const hk = outCubic(seg(t, 27.15, 27.75));
    for (const gy of [21, 54, 85, 116]) {
      ctx.beginPath();
      ctx.moveTo(CX - (W / 2) * hk, Y(gy));
      ctx.lineTo(CX + (W / 2) * hk, Y(gy));
      ctx.stroke();
    }
    const vk = outCubic(seg(t, 27.3, 27.9));
    for (const gx of [33, 85, 147, 261, 396, 427, 490, 554, 650, 681]) {
      ctx.beginPath();
      ctx.moveTo(X(gx), CY - 420 * vk);
      ctx.lineTo(X(gx), CY + 420 * vk);
      ctx.stroke();
    }
    // círculos de construcción
    ctx.setLineDash([]);
    const circles = [
      [147, 85, 34],
      [396, 85, 31],
      [650, 85, 31],
      [235, 93, 26],
      [287, 93, 26],
      [59, 47, 26],
      [490, 88, 28],
      [396, 85, 53],
      [147, 85, 62],
      [650, 85, 58],
    ];
    circles.forEach(([cx, cy, r], i) => {
      const k = outCubic(seg(t, 27.35 + i * 0.05, 27.95 + i * 0.05));
      if (k <= 0) return;
      ctx.strokeStyle = rgba(i >= 7 ? C.violet : "#ffffff", guideA * (i >= 7 ? 0.9 : 0.8));
      ctx.beginPath();
      ctx.arc(X(cx), Y(cy), r * s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      ctx.stroke();
    });
    ctx.restore();

    // lápiz: dibuja los trazos en orden, después engordan hasta su peso y toman color
    // el lápiz termina en el pulso de 29 s, donde entra el acorde final
    const pen = inOutCubic(seg(t, 27.75, 29.0));
    const weight = outCubic(seg(t, 29.0, 29.45));
    // En coordenadas del logo (el contexto ya está escalado), como en aura-logo.tsx.
    const aGrad = auraGradient(355, 692, 85);
    const main = ctx;
    const lctx = LOGO_LAYER.getContext("2d");
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalAlpha = 1;
    lctx.globalCompositeOperation = "source-over";
    lctx.clearRect(0, 0, W, H);
    ctx = lctx;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = 1 - fadeAll;
    let head = null;
    for (const st of strokeOrder) {
      const k = clamp((pen - st.a) / (st.b - st.a));
      if (k <= 0) continue;
      ctx.setLineDash([st.len * k, st.len + 1]);
      ctx.lineWidth = lerp(2.2 / s, st.w, weight);
      if (st.aura && weight > 0) {
        // de la línea blanca del lápiz al degradé de marca
        ctx.globalAlpha = (1 - fadeAll) * (1 - weight);
        ctx.strokeStyle = "#ffffff";
        ctx.stroke(st.path);
        ctx.globalAlpha = (1 - fadeAll) * weight;
        ctx.strokeStyle = aGrad;
        ctx.stroke(st.path);
        ctx.globalAlpha = 1 - fadeAll;
      } else {
        ctx.strokeStyle = st.aura ? "#ffffff" : C.ink;
        ctx.stroke(st.path);
      }
      if (k < 1) head = st.el.getPointAtLength(st.len * k);
    }
    ctx.setLineDash([]);
    // play
    const play = outBack(seg(t, 29.2, 29.55));
    if (play > 0) {
      ctx.save();
      ctx.translate(399, 85);
      ctx.scale(play, play);
      ctx.translate(-399, -85);
      ctx.fillStyle = aGrad;
      ctx.strokeStyle = aGrad;
      ctx.lineWidth = 5;
      ctx.fill(new Path2D(LOGO.play));
      ctx.stroke(new Path2D(LOGO.play));
      ctx.restore();
    }
    ctx.restore();

    // barrido de luz recortado a las letras
    const sweep = seg(t, 30.0, 30.6);
    if (sweep > 0 && sweep < 1) {
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      const sx = lerp(X(-60), X(760), inOutCubic(sweep));
      const g = ctx.createLinearGradient(sx - 90, 0, sx + 90, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(255,255,255,0.75)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(sx - 90, Y(0), 180, 140 * s);
      ctx.restore();
    }
    ctx = main;
    ctx.drawImage(LOGO_LAYER, 0, 0);
    if (head) glowDot(X(head.x), Y(head.y), 7, C.cyan, 1, 6);
    bloom(X(396), Y(85), 520, C.teal, 0.25 * weight * (1 - fadeAll));

    // bajada y aviso
    const tagY = Y(140) + 110;
    const w0 = measureRuns([{ s: "Streaming con ", weight: 400, size: 48 }]);
    const w1 = measureRuns([{ s: "aura", weight: 600, size: 48 }]);
    const tx0 = CX - (w0 + w1) / 2;
    textRuns(
      [
        { s: "Streaming con ", weight: 400, size: 48, fill: C.ink },
        { s: "aura", weight: 600, size: 48, fill: auraGradient(tx0 + w0, tx0 + w0 + w1) },
      ],
      CX,
      tagY,
      seg(t, 29.55, 30.15),
      { alpha: 1 - fadeAll, stagger: 0.03 },
    );
    textRuns(
      [{ s: "MOBILE · DESKTOP · TV", weight: 500, size: 28, fill: C.ink2, ls: 12 }],
      CX,
      tagY + 80,
      seg(t, 29.85, 30.35),
      { alpha: 1 - fadeAll, stagger: 0.02 },
    );
    textRuns(
      [
        {
          s: "Prototipo de diseño no oficial, sin relación con Flow ni con sus dueños.",
          weight: 400,
          size: 24,
          fill: rgba(C.ink2, 0.75),
          family: "Inter",
        },
      ],
      CX,
      H - 150,
      seg(t, 29.7, 30.1),
      { alpha: 1 - fadeAll, stagger: 0.004, blur: 4 },
    );
  }

  // ---------------------------------------------------------------- cuadro
  function renderFrame(t) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
    ctx.fillStyle = t >= 9.0 && t < 11.0 ? C.navy : C.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    if (t < 3.3) scene1(t);
    if (t >= 2.9 && t < 5.1) scene2(t);
    if (t >= 4.95 && t < 9.05) scene3(t);
    if (t >= 9.0 && t < 11.05) scene4a(t);
    if (t >= 10.85 && t < 13.05) scene4b(t);
    if (t >= 12.95 && t < 17.15) scene5(t);
    if (t >= 17.1 && t < 24.05) scene6(t);
    if (t >= 24.0 && t < 27.0) scene7(t);
    if (t >= 26.95) scene8(t);

    // viñeta + grano
    ctx.save();
    const v = ctx.createRadialGradient(CX, CY, 500, CX, CY, 1250);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, t >= 17.1 && t < 23.7 ? "rgba(40,40,80,0.12)" : "rgba(0,0,0,0.55)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.045;
    ctx.globalCompositeOperation = "overlay";
    ctx.drawImage(grain[Math.floor(t * FPS) % grain.length], 0, 0, W, H);
    ctx.restore();
  }

  // ---------------------------------------------------------------- arranque
  window.FILM = { W, H, FPS, DURATION };
  window.renderFrame = renderFrame;
  window.filmReady = (async () => {
    await Promise.all([
      document.fonts.load(font(300, 40)),
      document.fonts.load(font(400, 40)),
      document.fonts.load(font(500, 40)),
      document.fonts.load(font(600, 40)),
      document.fonts.load(font(700, 40)),
      document.fonts.load(font(800, 40)),
      document.fonts.load(font(400, 24, "Inter")),
    ]);
    await document.fonts.ready;
    buildType();
    buildLogo();
    return true;
  })();

  // Vista previa: index.html?play (con audio si existe) o ?t=12.5 para un cuadro.
  const q = new URLSearchParams(location.search);
  if (q.has("play") || q.has("t")) {
    document.body.classList.add("preview");
    window.filmReady.then(() => {
      if (q.has("t")) {
        renderFrame(parseFloat(q.get("t")));
        return;
      }
      const audio = new Audio("out/flow-aura-reel.wav");
      const bar = document.createElement("div");
      bar.id = "bar";
      bar.textContent = "espacio: reproducir / pausar";
      document.body.appendChild(bar);
      let start = null;
      let paused = true;
      let at = 0;
      const loop = (now) => {
        if (!paused) {
          at = (now - start) / 1000;
          if (at > DURATION) {
            at = 0;
            start = now;
            audio.currentTime = 0;
          }
        }
        renderFrame(at);
        requestAnimationFrame(loop);
      };
      addEventListener("keydown", (e) => {
        if (e.code !== "Space") return;
        paused = !paused;
        if (!paused) {
          start = performance.now() - at * 1000;
          audio.currentTime = at;
          audio.play().catch(() => {});
        } else audio.pause();
      });
      requestAnimationFrame(loop);
    });
  }
})();
