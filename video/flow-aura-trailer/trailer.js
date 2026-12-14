/*
 * flow-aura · trailer (spot de ~49 s) en dos formatos del mismo film: vertical 9:16 (1080 × 1920)
 * y horizontal 16:9 (1920 × 1080, con ?fmt=h). 30 cuadros por segundo.
 *
 * Tres capas: #bg (canvas: luz y rieles), #world (celular, notebook y tele en CSS 3D, con capturas
 * reales de la app) y #fg (canvas: los elementos de la apertura, que se abren en pantallas, la mano
 * de los gestos, los textos y el logo del cierre). Cada equipo tiene su propia cámara (.cam): dos
 * equipos nunca se cruzan en 3D, el de adelante tapa al de atrás.
 *
 * renderFrame(t) deja el cuadro t listo, sin estado entre cuadros: render.mjs pide cualquier cuadro
 * en cualquier orden. Los tiempos están en compases (T(compás, pulso)); tempo.js dice en qué segundo
 * cae cada uno según la edición de la canción. Guion: STORYBOARD.md.
 */
(() => {
  "use strict";

  // ---------------------------------------------------------------- formato y tempo
  const { T, barAt, DURATION } = globalThis.FLOW_AURA_TEMPO;
  const FPS = 30;
  const FMT = new URLSearchParams(location.search).get("fmt") === "h" ? "h" : "v";
  const V = FMT === "v";
  /** El mismo valor en vertical o en horizontal. */
  const pick = (v, h) => (V ? v : h);
  const W = pick(1080, 1920);
  const H = pick(1920, 1080);
  const CX = W / 2;
  const CY = H / 2;
  /** Escala de los elementos 2D (textos, píldoras, mano) en horizontal. */
  const U = pick(1, 0.8);
  /** Encuadre de toda la escena 3D: las poses se escriben alrededor del centro del cuadro. */
  const FRAME = pick({ dy: -100, s: 1.14 }, { dy: 50, s: 0.92 });
  const PERSP = 2300;
  const C = {
    bg: "#07070b",
    ink: "#f5f5fa",
    ink2: "#a1a1b5",
    teal: "#00ddb3",
    cyan: "#22d3ee",
    violet: "#7b5cff",
    magenta: "#e040fb",
    amber: "#ffb547",
    paper: "#eef1fb",
  };

  // ---------------------------------------------------------------- utilidades
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const E = {
    linear: (k) => k,
    outCubic: (k) => 1 - Math.pow(1 - k, 3),
    inCubic: (k) => k * k * k,
    inOutCubic: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
    outExpo: (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k)),
    inExpo: (k) => (k <= 0 ? 0 : Math.pow(2, 10 * k - 10)),
    inOutExpo: (k) =>
      k <= 0
        ? 0
        : k >= 1
          ? 1
          : k < 0.5
            ? Math.pow(2, 20 * k - 10) / 2
            : (2 - Math.pow(2, -20 * k + 10)) / 2,
    outBack: (k) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2),
    outQuint: (k) => 1 - Math.pow(1 - k, 5),
    inOutSine: (k) => -(Math.cos(Math.PI * k) - 1) / 2,
  };
  const { outCubic, inCubic, inOutCubic, outExpo, outBack, outQuint } = E;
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
  const rgba = (hex, a) => {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  };
  function mix(h1, h2, k) {
    const a = hexRgb(h1);
    const b = hexRgb(h2);
    return (
      "#" +
      a
        .map((v, i) =>
          Math.round(lerp(v, b[i], k))
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
    );
  }
  const font = (weight, size, family = "Outfit") =>
    `${weight} ${size}px ${family === "Inter" ? '"Inter", system-ui' : '"Outfit"'}, sans-serif`;

  const stage = document.getElementById("stage");
  stage.classList.toggle("h", !V);
  const bgCanvas = document.getElementById("bg");
  const fgCanvas = document.getElementById("fg");
  for (const c of [bgCanvas, fgCanvas]) {
    c.width = W;
    c.height = H;
  }
  const bgx = bgCanvas.getContext("2d");
  const fgx = fgCanvas.getContext("2d");
  /** Contexto activo de las funciones de dibujo (bg, fg o la pantalla de un equipo). */
  let ctx = fgx;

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
  function auraGradient(x0, x1, y = 0) {
    const g = ctx.createLinearGradient(x0, y, x1, y);
    g.addColorStop(0, C.teal);
    g.addColorStop(0.52, C.cyan);
    g.addColorStop(1, C.violet);
    return g;
  }
  /** Destello de cuatro puntas. */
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
    ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, h / 2, w / 2)));
  }

  /** Texto letra por letra (desenfoque → nítido). runs: [{ s, weight, size, fill, ls }]. */
  function textRuns(runs, x, y, p, opts = {}) {
    const { align = "center", stagger = 0.05, rise = 26, blur = 10, alpha = 1 } = opts;
    if (alpha <= 0 || p <= 0) return 0;
    const chars = [];
    let total = 0;
    for (const run of runs) {
      ctx.font = font(run.weight, run.size, run.family);
      ctx.letterSpacing = (run.ls || 0) + "px";
      for (let i = 0; i < run.s.length; i++) {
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
      const fill = typeof c.run.fill === "function" ? c.run.fill(x0, x0 + total) : c.run.fill;
      ctx.fillStyle = fill;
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
  /** «con *aura propia*.»: lo que va entre asteriscos lleva el degradé de marca. */
  function parseRich(str, weight, size) {
    return str
      .split("*")
      .map((s, i) => ({
        s,
        weight,
        size,
        fill: i % 2 ? (x0, x1) => auraGradient(x0, x1) : C.ink,
      }))
      .filter((r) => r.s.length);
  }

  // ---------------------------------------------------------------- equipos (DOM 3D)
  const world = document.getElementById("world");
  const SHOTS = "shots/";
  const MARK_SVG = `<svg viewBox="334 23 124 124" class="mark"><defs><linearGradient id="mg" x1="346" y1="40" x2="446" y2="130" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#00ddb3"/><stop offset=".52" stop-color="#22d3ee"/><stop offset="1" stop-color="#7b5cff"/></linearGradient></defs><g fill="none" stroke="url(#mg)" stroke-linecap="round"><circle cx="396" cy="85" r="31" stroke-width="20"/><path d="M350.1 111.5 A53 53 0 0 1 414.1 35.2" stroke-width="5" stroke-opacity=".75"/><path d="M441.9 58.5 A53 53 0 0 1 422.5 130.9" stroke-width="5" stroke-opacity=".4"/></g><path d="M391 75 L391 95 L408 85 Z" fill="url(#mg)" stroke="url(#mg)" stroke-width="5" stroke-linejoin="round"/></svg>`;

  const SPEC = {
    phone: { w: 404, h: 868, screen: [380, 844], r: 53 },
    laptop: { w: 912, h: 590, screen: [880, 550], r: 10 },
    tv: { w: 1016, h: 579, screen: [1000, 563], r: 6 },
    panel: { w: 548, h: 656, screen: [520, 628], r: 24 },
  };
  /**
   * Clips: tomas reales de la app (clips/*.mp4, ver clips.mjs) que render.mjs pasa a cuadros JPG en
   * out/clips/<nombre>/. Una pantalla «clip:<nombre>» muestra el cuadro que dice su mapa de tiempo
   * ([segundo del film, segundo de la toma] …, en tiempos de la toma original).
   */
  const CLIPS = "out/clips/";
  let CLIP_INDEX = {};
  const pendingDecodes = [];

  function buildDevice(d) {
    const spec = SPEC[d.kind];
    const cam = document.createElement("div");
    cam.className = "cam";
    cam.style.display = "none";
    const el = document.createElement("div");
    el.className = `dev ${d.kind}`;
    const halo = '<div class="halo"></div>';
    const screen =
      '<div class="screen"><div class="imgs"></div><canvas></canvas><div class="sheen"></div></div>';
    if (d.kind === "phone") {
      el.innerHTML = `${halo}<div class="slab" style="transform:translateZ(-10px)"></div><div class="slab" style="transform:translateZ(-5px)"></div><div class="face">${screen}<div class="island"></div></div><div class="back" style="transform:rotateY(180deg) translateZ(12px)"><div class="bump"><i style="left:16px;top:16px"></i><i style="left:96px;top:16px"></i><i style="left:16px;top:96px"></i></div>${MARK_SVG}</div>`;
    } else if (d.kind === "laptop") {
      el.innerHTML = `${halo}<div class="lid"><div class="slab" style="transform:translateZ(-8px)"></div><div class="slab" style="transform:translateZ(-4px)"></div><div class="face">${screen}</div><div class="back" style="transform:rotateY(180deg) translateZ(10px)">${MARK_SVG}</div></div><div class="base"><div class="keys"></div><div class="pad"></div></div>`;
    } else if (d.kind === "panel") {
      el.innerHTML = `${halo}<div class="slab" style="transform:translateZ(-8px)"></div><div class="face">${screen}</div><div class="back" style="transform:rotateY(180deg) translateZ(10px)">${MARK_SVG}</div>`;
    } else {
      el.innerHTML = `${halo}<div class="neck"></div><div class="foot"></div><div class="slab" style="transform:translateZ(-12px)"></div><div class="slab" style="transform:translateZ(-6px)"></div><div class="face">${screen}</div><div class="back" style="transform:rotateY(180deg) translateZ(14px)">${MARK_SVG}</div>`;
    }
    Object.assign(el.style, {
      left: CX + "px",
      top: CY + "px",
      width: spec.w + "px",
      height: spec.h + "px",
      marginLeft: -spec.w / 2 + "px",
      marginTop: -spec.h / 2 + "px",
    });
    cam.appendChild(el);
    world.appendChild(cam);
    d.cam = cam;
    d.el = el;
    d.spec = spec;
    d.lid = el.querySelector(".lid");
    d.halo = el.querySelector(".halo");
    d.sheen = el.querySelector(".sheen");
    d.screenEl = el.querySelector(".screen");
    const imgs = el.querySelector(".imgs");
    d.layers = {};
    for (const [, name] of d.screens) {
      if (d.layers[name]) continue;
      const layer = document.createElement("div");
      layer.className = "layer";
      const img = document.createElement("img");
      if (name.startsWith("clip:")) img.className = "clip";
      else {
        img.src = SHOTS + name + ".jpg";
        img.style.width = spec.screen[0] + "px";
      }
      layer.appendChild(img);
      imgs.appendChild(layer);
      d.layers[name] = { layer, img };
    }
    const cv = el.querySelector(".screen canvas");
    if (d.overlay) {
      cv.width = spec.screen[0] * 2;
      cv.height = spec.screen[1] * 2;
      cv.style.width = spec.screen[0] + "px";
      cv.style.height = spec.screen[1] + "px";
      d.og = cv.getContext("2d");
    } else cv.remove();
  }

  const P = (o = {}) => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, o: 1, ...o });
  /** Una pose distinta para cada formato. */
  const at = (v, h) => P(pick(v, h));
  /** Pista con claves [tiempo, valor, curva]: interpola con la curva de la clave de llegada. */
  function track(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, ease = "inOutCubic"] = keys[i];
      if (t <= t1) {
        const [t0, v0] = keys[i - 1];
        const k = E[ease](seg(t, t0, t1));
        if (typeof v0 === "number") return lerp(v0, v1, k);
        const out = {};
        for (const key in v0) out[key] = lerp(v0[key], v1[key], k);
        return out;
      }
    }
    return keys[keys.length - 1][1];
  }

  /**
   * Cámara: se mueve de verdad (cambia el punto de fuga de cada equipo y gira apenas lo que mira),
   * una dirección por sección. x/y en unidades del mundo, zoom relativo. En cero donde algo 2D se
   * abre sobre una pantalla en un instante fijo (portal del anillo, puntos de los gestos, papel).
   */
  const Z0 = { x: 0, y: 0, zoom: 1 };
  const CAM_KEYS = [
    [T(3) - 0.2, Z0],
    // 3–6 · de izquierda a derecha sobre la tele y el celu
    [T(6) - 0.2, { x: 80, y: 0, zoom: 1.04 }, "inOutSine"],
    [T(6) + 0.5, Z0],
    [T(8), Z0],
    // 8–16 · gestos: se acerca despacio
    [T(16) - 0.3, { x: 0, y: -12, zoom: 1.07 }, "inOutSine"],
    // 16–20 · juegos: de derecha a izquierda
    [T(16) + 0.3, { x: 70, y: 0, zoom: 1 }, "inOutExpo"],
    [T(20) - 0.5, { x: -60, y: 0, zoom: 1.02 }, "inOutSine"],
    [T(20) + 0.15, Z0],
    [T(22) + 0.3, Z0],
    // 22–25 · sala y Sabelotodo: de izquierda a derecha, acercándose
    [T(25) - 0.2, { x: 75, y: 0, zoom: 1.06 }, "inOutSine"],
    // 25–27 · Garabato: baja la mirada despacio
    [T(25) + 0.3, { x: 0, y: -60, zoom: 1 }, "inOutExpo"],
    [T(27) - 0.1, { x: 0, y: 15, zoom: 1.03 }, "inOutSine"],
    // 27 · Watch Party: de derecha a izquierda
    [T(27) + 0.25, { x: 75, y: 0, zoom: 1 }, "inOutExpo"],
    [T(28) - 0.05, { x: -65, y: 0, zoom: 1.02 }, "linear"],
    // 28 · voz: entra
    [T(28) + 0.3, { x: 0, y: 0, zoom: 0.98 }, "inOutExpo"],
    [T(29) - 0.05, { x: 0, y: -10, zoom: 1.08 }, "inOutSine"],
    // 29 · todo conectado: se abre
    [T(29) + 0.3, { x: 0, y: 0, zoom: 1.1 }, "inOutExpo"],
    [T(30) - 0.1, { x: 0, y: 0, zoom: 0.96 }, "inOutSine"],
    // 30–32 · señas: se acerca y vuelve al centro para el punto del logo
    [T(30) + 0.3, Z0],
    [T(31, 2), { x: 0, y: -10, zoom: 1.04 }, "inOutSine"],
    [T(32) - 0.1, Z0],
  ];
  /** En vertical el cuadro es angosto: la cámara se mueve la mitad para no cortar los equipos. */
  const CAM_K = pick({ x: 0.5, zoom: 0.6 }, { x: 1, zoom: 1 });
  const camAt = (t) => {
    const c = track(CAM_KEYS, t);
    return { x: c.x * CAM_K.x, y: c.y, zoom: 1 + (c.zoom - 1) * CAM_K.zoom };
  };
  /** Giro aparente de cada equipo cuando la cámara se corre (lo sigue mirando). */
  const camYaw = (c) => -c.x * 0.06;

  /**
   * Rectángulo de la pantalla de un equipo en el cuadro, en el instante t: sirve para que un
   * elemento 2D (estrella, tarjeta, punto, píldora) se abra justo en la pantalla que presenta.
   */
  function screenRect(d, t) {
    const p = track(d.keys, t);
    const c = camAt(t);
    const S = FRAME.s * c.zoom;
    const spec = SPEC[d.kind];
    const f = PERSP / (PERSP - p.z);
    const k = p.s * f * S;
    const w = spec.screen[0] * k * Math.cos(((p.ry + camYaw(c)) * Math.PI) / 180);
    const h = spec.screen[1] * k * Math.cos((p.rx * Math.PI) / 180);
    const x = CX + (p.x - c.x) * f * S;
    const y = CY + (p.y - c.y) * f * S + FRAME.dy;
    return { x: x - w / 2, y: y - h / 2, w, h, r: spec.r * k };
  }

  const TRANS = { fade: 0.18, slide: 0.5, zoom: 0.6, unzoom: 0.6, reveal: 0.6 };
  /** Pantalla: captura activa, transición desde la anterior y scroll de cada captura. */
  function updateScreen(d, t) {
    const [sw, sh] = d.spec.screen;
    let ci = 0;
    for (let i = 0; i < d.screens.length; i++) if (t >= d.screens[i][0]) ci = i;
    const [ts, cur, how = "fade", opt = {}] = d.screens[ci];
    const prev = ci > 0 ? d.screens[ci - 1][1] : null;
    const k = clamp((t - ts) / TRANS[how]);
    const active = prev && prev !== cur && k < 1;
    for (const [name, { layer, img }] of Object.entries(d.layers)) {
      const show = name === cur || (active && name === prev);
      layer.style.opacity = show ? "1" : "0";
      layer.style.transform = "none";
      layer.style.clipPath = "none";
      layer.style.zIndex = name === cur ? "2" : "1";
      if (!show) continue;
      if (name.startsWith("clip:")) {
        showClip(img, name.slice(5), track(d.clips[name], t));
        continue;
      }
      const keys = d.scroll && d.scroll[name];
      const v = keys ? track(keys, t) : 0;
      const ih = img.naturalHeight * (sw / (img.naturalWidth || 1));
      img.style.transform = `translateY(${(-v * Math.max(0, ih - sh)).toFixed(1)}px)`;
    }
    if (!active) return;
    const c = d.layers[cur].layer;
    const p = d.layers[prev].layer;
    if (how === "fade") c.style.opacity = k.toFixed(3);
    else if (how === "slide") {
      const e = inOutCubic(k);
      const dir = opt.dir || 1;
      c.style.transform = `translateX(${((1 - e) * sw * dir).toFixed(1)}px)`;
      p.style.transform = `translateX(${(-e * sw * dir * 0.35).toFixed(1)}px)`;
      p.style.opacity = (1 - e * 0.6).toFixed(3);
    } else if (how === "zoom" || how === "unzoom") {
      // zoom: la captura nueva se abre desde el rectángulo (un póster) y la vieja se acerca a él
      const [rx, ry, rw, rh] = opt.rect;
      const e = inOutCubic(how === "zoom" ? k : 1 - k);
      const inset = `inset(${lerp(ry, 0, e).toFixed(1)}px ${lerp(sw - rx - rw, 0, e).toFixed(1)}px ${lerp(sh - ry - rh, 0, e).toFixed(1)}px ${lerp(rx, 0, e).toFixed(1)}px round ${lerp(8, 0, e).toFixed(1)}px)`;
      const origin = `${(rx + rw / 2).toFixed(1)}px ${(ry + rh / 2).toFixed(1)}px`;
      const big = how === "zoom" ? c : p;
      const small = how === "zoom" ? p : c;
      big.style.clipPath = inset;
      big.style.zIndex = "2";
      small.style.zIndex = "1";
      big.style.transformOrigin = origin;
      small.style.transformOrigin = origin;
      big.style.transform = `scale(${lerp(1.25, 1, e).toFixed(4)})`;
      small.style.transform = `scale(${lerp(1, 2.6, e).toFixed(4)})`;
      small.style.opacity = (1 - e * 0.4).toFixed(3);
    } else if (how === "reveal") {
      const [ax, ay] = opt.at || [sw / 2, sh / 2];
      const r = inOutCubic(k) * Math.hypot(sw, sh);
      c.style.clipPath = `circle(${r.toFixed(1)}px at ${ax}px ${ay}px)`;
    }
  }

  /** Pone en img el cuadro de la toma en el segundo ct (tiempo de la toma original). */
  function showClip(img, name, ct) {
    const c = CLIP_INDEX[name];
    if (!c) return;
    const i = clamp(Math.round((ct - c.from) * FPS), 0, c.n - 1) + 1;
    const src = `${CLIPS}${name}/f${String(i).padStart(4, "0")}.jpg`;
    if (img.dataset.src === src) return;
    img.dataset.src = src;
    img.src = src;
    pendingDecodes.push(img.decode().catch(() => {}));
  }

  function updateDevice(d, t) {
    const k0 = d.keys[0][0];
    const k1 = d.keys[d.keys.length - 1][0];
    const p = t >= k0 && t <= k1 ? track(d.keys, t) : null;
    if (!p || p.o <= 0.002) {
      d.cam.style.display = "none";
      return;
    }
    d.cam.style.display = "block";
    d.cam.style.opacity = p.o.toFixed(3);
    d.cam.style.zIndex = String(Math.round(5000 + p.z));
    const c = camAt(t);
    d.cam.style.perspectiveOrigin = `calc(50% + ${c.x.toFixed(1)}px) calc(50% + ${c.y.toFixed(1)}px)`;
    d.el.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,${p.z.toFixed(1)}px) rotateX(${p.rx.toFixed(2)}deg) rotateY(${(p.ry + camYaw(c)).toFixed(2)}deg) rotateZ(${p.rz.toFixed(2)}deg) scale(${p.s.toFixed(4)})`;
    if (d.lid)
      d.lid.style.transform = `rotateX(${(d.lidAngle ? track(d.lidAngle, t) : 0).toFixed(2)}deg)`;
    // brillo que cruza la pantalla según el giro
    d.sheen.style.backgroundPosition = `${(50 + p.ry * 1.4 + p.rx * 0.6).toFixed(1)}% 0`;
    d.sheen.style.opacity = (0.3 + Math.min(1, Math.abs(p.ry) / 45) * 0.5).toFixed(2);
    d.halo.style.opacity = String(d.haloA ?? 1);
    updateScreen(d, t);
    if (d.og) {
      const main = ctx;
      ctx = d.og;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      d.overlay(t, d);
      ctx = main;
    }
  }

  // Poses de salida
  const OUT_L = P({ x: -1500 * pick(1, 1.6), ry: -60, z: -400 });
  const OUT_R = P({ x: 1500 * pick(1, 1.6), ry: 60, z: -400 });
  const UP = P({ y: -2300 * pick(1, 0.7), rx: 50 });
  const GONE = (p) => ({ ...p, o: 0 });
  const SRC = {
    deep: (p) => ({ ...p, z: -3200, ry: p.ry - 40, rx: p.rx + 14, o: 0 }),
    left: (p) => ({ ...p, x: -1500 * pick(1, 1.6), ry: -70, z: -200 }),
    right: (p) => ({ ...p, x: 1500 * pick(1, 1.6), ry: 70, z: -200 }),
    up: (p) => ({ ...p, y: -2200 * pick(1, 0.7), rx: 40 }),
    down: (p) => ({ ...p, y: 2200 * pick(1, 0.7), rx: -40 }),
    /** Aparece en su lugar: la pantalla la abrió un elemento 2D. */
    portal: (p) => ({ ...p, s: p.s * 0.97, o: 0 }),
  };
  /** Entra en t0 desde `from`, se mueve de `a` a `b` hasta t1 y sale hacia `exit`. */
  function shotKeys(t0, t1, a, b, from, exit, inDur = 0.5) {
    return [
      [t0 - 0.01, SRC[from](a)],
      [t0 + inDur, a, from === "portal" ? "outCubic" : "outExpo"],
      [t1 - 0.2, b, "linear"],
      [t1 + 0.15, exit, "inExpo"],
    ];
  }

  // ---- posiciones de la pantalla de la tele de los gestos (d-home con scroll en el Top 10)
  const POSTERS = [50.7, 206.2, 361.8].map((x) => [x, 266, 109.7, 164.6]);
  const HOME_TOP10 = 0.282;
  const PAUSE_BTN = [86, 503];
  const VOZ_BTN = [969, 506];
  const GESTOS_BTN = [933, 526, 59, 22];

  // ---- los equipos
  const tvA = {
    kind: "tv",
    keys: [
      [T(2, 3) - 0.01, SRC.portal(at({ y: 110, s: 0.9 }, { y: 30, s: 1.25 }))],
      [T(3), at({ y: 110, s: 0.9 }, { y: 30, s: 1.25 }), "outCubic"],
      [T(4) - 0.05, at({ y: 100, s: 0.9, ry: -5 }, { y: 25, s: 1.29, ry: -5 }), "linear"],
      [
        T(4) + 0.45,
        at(
          { x: 0, y: -70, z: -200, rx: 3, ry: 6, s: 0.74 },
          { x: -330, y: 20, z: -300, ry: 18, s: 0.9 },
        ),
        "inOutExpo",
      ],
      [
        T(5) + 0.3,
        at(
          { x: -10, y: -70, z: -200, rx: 3, ry: 0, s: 0.74 },
          { x: -300, y: 10, z: -200, ry: 10, s: 0.92 },
        ),
      ],
      [
        T(6) - 0.2,
        at(
          { x: -20, y: -70, z: -180, rx: 3, ry: -6, s: 0.74 },
          { x: -290, y: 10, z: -180, ry: 5, s: 0.92 },
        ),
        "linear",
      ],
      [T(6) + 0.2, OUT_L, "inExpo"],
    ],
    screens: [
      [0, "t-home"],
      [T(4, 2), "t-title", "reveal", { at: [500, 282] }],
      [T(5), "t-live", "slide"],
    ],
  };
  const phoneA = {
    kind: "phone",
    keys: [
      [
        T(4, 2.8),
        SRC.portal(
          at(
            { x: 265, y: 380, z: 250, ry: -12, s: 0.6 },
            { x: 430, y: 20, z: 200, ry: -12, s: 0.66 },
          ),
        ),
      ],
      [
        T(4, 3.3),
        at(
          { x: 265, y: 380, z: 250, ry: -12, s: 0.6 },
          { x: 430, y: 20, z: 200, ry: -12, s: 0.66 },
        ),
        "outCubic",
      ],
      [
        T(6) - 0.2,
        at({ x: 255, y: 370, z: 290, ry: -4, s: 0.6 }, { x: 415, y: 15, z: 240, ry: -4, s: 0.66 }),
        "linear",
      ],
      [T(6) + 0.2, OUT_R, "inExpo"],
    ],
    screens: [
      [0, "m-title"],
      [T(5, 0.5), "m-live", "slide"],
    ],
  };
  // bar 7: los tres equipos salen de tres de los cinco puntos
  const TRI = {
    tv: at({ y: -40, s: 0.68 }, { y: 20, s: 0.68 }),
    laptop: at(
      { x: -230, y: 470, rx: -8, ry: 16, s: 0.46 },
      { x: 600, y: 30, rx: -8, ry: -16, s: 0.55 },
    ),
    phone: at({ x: 280, y: 430, ry: -12, s: 0.44 }, { x: -640, y: 40, ry: 14, s: 0.6 }),
  };
  const GEST = at({ y: 60, s: 0.9 }, { x: -190, y: 10, s: 1.2 });
  /** 16–20: los juegos con el cuerpo; la tele deja lugar abajo (o a la derecha) para la cámara. */
  const GAME = at({ y: -10, s: 0.92 }, { x: -200, y: 20, s: 1.18 });
  const GAME_PUSH = at({ y: 0, z: 900, s: 1.1 }, { x: 0, y: 0, z: 900, s: 1.3 });
  /** Segundo de cada toma de juego en el que arranca su compás (la acción, a velocidad real). */
  const GAME_AT = { vuelo: 3.8, autos: 3.6, guantes: 3.4, esquive: 4.8, sable: 3.5 };
  const gameMap = (t0, c0) => [
    [t0, c0],
    [t0 + 2, c0 + 2, "linear"],
  ];
  const tvB = {
    kind: "tv",
    keys: [
      [T(7, 1) - 0.01, SRC.portal(TRI.tv)],
      [T(7, 1.6), TRI.tv, "outCubic"],
      [T(7, 3), { ...TRI.tv, ry: -3 }, "linear"],
      [T(8), GEST, "inOutExpo"],
      [T(16) - 0.3, { ...GEST, ry: 2, y: GEST.y - 6 }, "linear"],
      [T(16) + 0.25, GAME, "inOutExpo"],
      [T(20) - 0.5, { ...GAME, ry: -2, y: GAME.y - 6 }, "linear"],
      // la tele viene hacia la cámara y su pantalla se vuelve la hoja clara
      [T(20) + 0.15, GAME_PUSH, "inCubic"],
      [T(20) + 0.3, GONE(GAME_PUSH), "linear"],
    ],
    screens: [
      [0, "t-home"],
      [T(8), "d-home", "fade"],
      [T(10, 1) + 0.05, "t-title", "zoom", { rect: POSTERS[2] }],
      [T(11, 3), "d-home", "unzoom", { rect: POSTERS[2] }],
      [T(12, 1.5), "t-live", "slide"],
      [T(13), "t-watch", "fade"],
      [T(14), "d-gestos", "slide"],
      [T(15), "t-home", "fade"],
      [T(16), "clip:vuelo", "fade"],
      [T(17), "clip:autos", "slide"],
      [T(18), "clip:guantes", "slide"],
      [T(19), "clip:esquive", "slide"],
      [T(19, 2), "clip:sable", "slide"],
    ],
    clips: Object.fromEntries(
      ["vuelo", "autos", "guantes", "esquive", "sable"].map((g, i) => {
        const t0 = T(16 + Math.min(i, 3), i === 4 ? 2 : 0);
        return [`clip:${g}`, gameMap(t0, GAME_AT[g])];
      }),
    ),
    scroll: {
      "d-home": [
        [T(8) + 0.15, 0],
        [T(8, 3.2), HOME_TOP10, "inOutCubic"],
      ],
    },
    overlay: (t) => gesturesScreen(t),
  };
  const laptopB = {
    kind: "laptop",
    keys: [
      [T(7, 1) - 0.01, SRC.portal(TRI.laptop)],
      [T(7, 1.6), TRI.laptop, "outCubic"],
      [T(7, 2.8), { ...TRI.laptop, ry: TRI.laptop.ry * 0.6 }, "linear"],
      [T(7, 3.6), TRI.laptop.x < 0 ? OUT_L : OUT_R, "inExpo"],
    ],
    screens: [[0, "d-home"]],
  };
  const phoneB = {
    kind: "phone",
    keys: [
      [T(7, 1) - 0.01, SRC.portal(TRI.phone)],
      [T(7, 1.6), TRI.phone, "outCubic"],
      [T(7, 2.8), { ...TRI.phone, ry: TRI.phone.ry * 0.6 }, "linear"],
      [T(7, 3.6), TRI.phone.x < 0 ? OUT_L : OUT_R, "inExpo"],
    ],
    screens: [[0, "m-home"]],
  };

  // ---- segundo drop: la sala de juegos (22), Sabelotodo (23–24) y Garabato (25–26)
  const SALA_TV = at({ y: 0, s: 0.86 }, { y: 0, s: 0.95 });
  const SALA_TV_BACK = at({ y: -60, z: -500, s: 0.86 }, { y: -20, z: -500, s: 0.95 });
  const SAB_P = at(
    { x: -270, y: 470, z: 200, ry: 16, s: 0.5 },
    { x: -720, y: 60, z: 100, ry: 18, s: 0.6 },
  );
  const SAB_PF = at(
    { x: -230, y: 380, z: 420, ry: 8, s: 0.58 },
    { x: -620, y: 40, z: 300, ry: 10, s: 0.66 },
  );
  const mirrorX = (p) => ({ ...p, x: -p.x, ry: -p.ry });
  /** Sabelotodo: el código y los jugadores entrando (23), la pregunta y las respuestas (24). */
  const SAB_MAP = [
    [T(23), 1.3],
    [T(24) - 0.05, 6.3, "linear"],
    [T(24), 9.9, "linear"],
    [T(24, 2), 12.95, "linear"],
    [T(24, 3), 14.2, "linear"],
    [T(25) + 0.2, 15.6, "linear"],
  ];
  const tvS = {
    kind: "tv",
    keys: [
      [T(22) - 0.05, SRC.portal(SALA_TV)],
      [T(22) + 0.25, SALA_TV, "outCubic"],
      [T(24) - 0.1, { ...SALA_TV, ry: -3 }, "linear"],
      [T(24) + 0.35, SALA_TV_BACK, "inOutExpo"],
      [T(25) - 0.2, { ...SALA_TV_BACK, ry: 4 }, "linear"],
      [T(25) + 0.15, UP, "inExpo"],
    ],
    screens: [
      [0, "clip:sala"],
      [T(23), "clip:sabelotodo-tv", "slide"],
    ],
    clips: {
      "clip:sala": [
        [T(22) + 0.1, 0.2],
        [T(23), 4.4, "linear"],
      ],
      "clip:sabelotodo-tv": SAB_MAP,
    },
  };
  const sabPhone = (n, delay, side) => {
    const a = side < 0 ? SAB_P : mirrorX(SAB_P);
    const f = side < 0 ? SAB_PF : mirrorX(SAB_PF);
    return {
      kind: "phone",
      keys: [
        [
          T(23, delay) - 0.01,
          { ...a, y: a.y + 1400 * pick(1, 0.8), ry: side * -120, rz: side * -20 },
        ],
        [T(23, delay) + 0.55, a, "outExpo"],
        [T(24) - 0.1, { ...a, ry: a.ry * 0.6 }, "linear"],
        [T(24) + 0.35, f, "inOutExpo"],
        [T(25) - 0.2, { ...f, ry: f.ry * 0.4 }, "linear"],
        [T(25) + 0.15, side < 0 ? OUT_L : OUT_R, "inExpo"],
      ],
      screens: [[0, `clip:sabelotodo-cel${n}`]],
      clips: { [`clip:sabelotodo-cel${n}`]: SAB_MAP },
    };
  };
  const phoneS1 = sabPhone(1, 0.6, -1);
  const phoneS2 = sabPhone(2, 1.6, 1);

  /** Garabato: dos celulares, uno dibuja y el otro adivina, cada uno con su pantalla. */
  const GARA_MAP = [
    [T(25) + 0.1, 2.5],
    [T(26, 1), 6.9, "linear"],
    [T(26, 3), 9.0, "linear"],
    [T(27) + 0.2, 10.6, "linear"],
  ];
  const GARA = [
    at({ x: -228, y: 170, ry: 12, s: 0.95 }, { x: -260, y: 40, ry: 14, s: 0.8 }),
    at({ x: -222, y: 160, ry: 5, s: 0.97 }, { x: -250, y: 35, ry: 7, s: 0.82 }),
  ];
  const garaPhone = (i) => {
    const [a, b] = i ? GARA.map(mirrorX) : GARA;
    const name = i ? "clip:garabato-cel-adivina" : "clip:garabato-cel-dibuja";
    return {
      kind: "phone",
      keys: shotKeys(T(25) + i * 0.12, T(27), a, b, i ? "right" : "left", i ? OUT_R : OUT_L),
      screens: [[0, name]],
      clips: { [name]: GARA_MAP },
    };
  };
  const phoneGA = garaPhone(0);
  const phoneGB = garaPhone(1);

  // ---- 27 · Watch Party
  const PARTY_L = [
    at({ y: 150, rx: -10, ry: 14, s: 0.8 }, { x: -200, y: 30, rx: -10, ry: 16, s: 0.92 }),
    at({ y: 140, rx: -8, ry: 4, s: 0.82 }, { x: -190, y: 30, rx: -8, ry: 6, s: 0.94 }),
  ];
  const PARTY_P = [
    at({ x: 290, y: 560, z: 260, ry: -14, s: 0.5 }, { x: 560, y: 80, z: 200, ry: -16, s: 0.6 }),
    at({ x: 280, y: 550, z: 290, ry: -6, s: 0.5 }, { x: 550, y: 75, z: 230, ry: -6, s: 0.6 }),
  ];
  const laptopD = {
    kind: "laptop",
    keys: shotKeys(T(27), T(28), ...PARTY_L, "left", OUT_L),
    lidAngle: [
      [T(27), -40],
      [T(27) + 0.6, 0, "outCubic"],
    ],
    screens: [[0, "d-party"]],
  };
  const phoneD = {
    kind: "phone",
    keys: shotKeys(T(27) + 0.12, T(28), ...PARTY_P, "right", OUT_R),
    screens: [[0, "m-party"]],
  };
  // ---- 28 · voz
  const VOICE_TV = [
    at({ y: 60, s: 0.88, ry: -8 }, { x: -230, y: 10, s: 0.95, ry: 10 }),
    at({ y: 50, s: 0.9, ry: 4 }, { x: -220, y: 10, s: 0.97, ry: -2 }),
  ];
  const tvF = {
    kind: "tv",
    keys: shotKeys(T(28), T(29), ...VOICE_TV, "deep", UP),
    screens: [
      [0, "t-home"],
      [T(28, 2.6), "t-title", "reveal", { at: VOZ_BTN }],
    ],
    overlay: (t) => voiceScreen(t),
  };
  // ---- 29 · «Todo conectado.»: los tres se van al fondo y de ahí salen las señas
  const ALL = {
    tv: at({ y: 150, s: 0.62 }, { y: 90, s: 0.66 }),
    laptop: at(
      { x: -230, y: 560, rx: -8, ry: 16, s: 0.44 },
      { x: 600, y: 120, rx: -8, ry: -16, s: 0.5 },
    ),
    phone: at({ x: 290, y: 520, ry: -12, s: 0.42 }, { x: -620, y: 110, ry: 14, s: 0.52 }),
  };
  /** Se juntan en el punto del centro, al fondo (en T(32) ese punto es el del logo). */
  const intoPoint = (tt, p, spin) => [
    [tt - 0.05, { ...p, ry: p.ry * 0.5 }, "linear"],
    [tt + 0.55, P({ z: -3600, s: 0.3, o: 0, ry: spin, y: -60 }), "inExpo"],
  ];
  const allKeys = (p, delay, spin) => [
    [T(29) - 0.25 + delay - 0.01, SRC.deep(p)],
    [T(29) + 0.25 + delay, p, "outExpo"],
    ...intoPoint(T(30), p, spin),
  ];
  const tvG = { kind: "tv", keys: allKeys(ALL.tv, 0, 0), screens: [[0, "t-home"]] };
  const laptopG = {
    kind: "laptop",
    keys: allKeys(ALL.laptop, 0.08, 40),
    screens: [[0, "d-home"]],
  };
  const phoneG = { kind: "phone", keys: allKeys(ALL.phone, 0.16, -40), screens: [[0, "m-home"]] };

  // ---- 30–32 · señas, con Mora y Chapita; en T(32) se juntan en el punto del logo
  const SENAS = [
    at({ x: -252, y: 160, ry: 8, s: 0.76 }, { x: -250, y: 30, ry: 8, s: 0.82 }),
    at({ x: 252, y: 160, ry: -8, s: 0.76 }, { x: 250, y: 30, ry: -8, s: 0.82 }),
  ];
  const senasPanel = (i, name) => {
    const p = SENAS[i];
    const t0 = T(30) + i * 0.25;
    return {
      kind: "panel",
      keys: [
        [t0 - 0.01, SRC.deep(p)],
        [t0 + 0.6, p, "outExpo"],
        [T(32) - 0.4, { ...p, ry: p.ry * 0.4 }, "linear"],
        ...intoPoint(T(32), p, i ? -30 : 30),
      ],
      screens: [[0, `clip:senas-${name}`]],
      clips: {
        [`clip:senas-${name}`]: [
          [t0 + 0.2, 0.3],
          [T(32) + 0.5, 0.3 + (T(32) + 0.3 - t0), "linear"],
        ],
      },
    };
  };
  const panelMora = senasPanel(0, "mora");
  const panelChapita = senasPanel(1, "chapita");

  const DEVICES = [
    tvA,
    phoneA,
    tvB,
    laptopB,
    phoneB,
    tvS,
    phoneS1,
    phoneS2,
    phoneGA,
    phoneGB,
    laptopD,
    phoneD,
    tvF,
    tvG,
    laptopG,
    phoneG,
    panelMora,
    panelChapita,
  ];

  // ---------------------------------------------------------------- textos
  /** [compás inicio, compás fin, sobretítulo, titular (con *degradé*), titular 2] */
  const TITLES = [
    [3, 4, "", "Pelis y series,", "*como en el cine.*"],
    [4, 5, "", "Cada título,", "*con su ficha.*"],
    [5, 6, "", "Y TV en vivo,", "*con guía.*"],
    [7.3, 8, "", "En *todas tus pantallas.*"],
    [8, 9, "GESTOS", "Controlala", "*con las manos.*"],
    [9, 10, "GESTOS", "Deslizá *para moverte.*"],
    [10, 11, "GESTOS", "Pinza *para elegir.*"],
    [11, 12, "GESTOS", "Puño *para volver.*"],
    [12, 13, "GESTOS", "Dos manos:", "*otra sección.*"],
    [13, 14, "PUNTERO", "O usala *de puntero.*"],
    [14, 15, "PUNTERO", "Y dibujá *en el aire.*"],
    [15, 16, "", "Sin control remoto.", "*Todo corre en tu equipo.*"],
    [16, 17, "JUEGOS CON EL CUERPO", "Abrí los brazos *y volá.*"],
    [17, 18, "JUEGOS CON EL CUERPO", "Un volante *en el aire.*"],
    [18, 19, "JUEGOS CON EL CUERPO", "Pegá *con los puños.*"],
    [19, 20, "JUEGOS CON EL CUERPO", "Tu cuerpo *es el control.*"],
    [22, 23, "JUEGOS", "La sala de juegos", "*de la familia.*"],
    [23, 24, "SABELOTODO", "La tele es *el tablero.*"],
    [24, 25, "SABELOTODO", "Los celus, *el control.*"],
    [25, 27, "GARABATO", "Dibujá y adiviná,", "*cada uno en su pantalla.*"],
    [27, 28, "WATCH PARTY", "Mirá con amigos,", "*a la vez.*"],
    [28, 29, "VOZ", "O pedíselo *con la voz.*"],
    [30, 32, "SEÑAS", "Señas para chicas", "*y chicos sordos.*"],
  ];
  const TL = pick(
    { two: 400, one: 450, size: 86, eb: 30, ebDy: 90, maxW: 960 },
    { two: 112, one: 138, size: 62, eb: 24, ebDy: 64, maxW: 1500 },
  );
  function drawTitles(t) {
    for (const [b0, b1, eyebrow, l1, l2] of TITLES) {
      const t0 = T(b0);
      const t1 = T(b1);
      if (t < t0 - 0.05 || t > t1 + 0.05) continue;
      const len = t1 - t0;
      const inDur = Math.min(0.5, len * 0.3);
      const out = 1 - seg(t, t1 - 0.18, t1);
      const y0 = l2 ? TL.two : TL.one;
      if (eyebrow) {
        textRuns(
          [{ s: eyebrow, weight: 600, size: TL.eb, fill: C.teal, ls: 12 * U }],
          CX,
          y0 - TL.ebDy,
          seg(t, t0 + 0.03, t0 + inDur),
          { alpha: out, stagger: 0.03, rise: 12 },
        );
      }
      let size = TL.size;
      const fits = (s) =>
        measureRuns(parseRich(l1, 700, s)) <= TL.maxW &&
        (!l2 || measureRuns(parseRich(l2, 700, s)) <= TL.maxW);
      while (!fits(size) && size > 40) size -= 4;
      textRuns(parseRich(l1, 700, size), CX, y0, seg(t, t0 + 0.05, t0 + 0.05 + inDur), {
        alpha: out,
        stagger: 0.025,
      });
      if (l2) {
        textRuns(
          parseRich(l2, 700, size),
          CX,
          y0 + size * 1.12,
          seg(t, t0 + 0.2, t0 + 0.2 + inDur),
          { alpha: out, stagger: 0.025 },
        );
      }
    }
  }

  // ---------------------------------------------------------------- fondo
  const R = rng(20261214);
  const RAILS = Array.from({ length: 84 }, (_, i) => {
    const u = (i / 83) * 2 - 1;
    return { u, phase: R(), speed: 0.55 + R() * 0.6, bright: 0.55 + R() * 0.45 };
  });
  function railColor(u) {
    const a = Math.abs(u);
    if (a < 0.12) return mix("#ffffff", "#b9fff0", a / 0.12);
    if (a < 0.35) return mix("#b9fff0", C.teal, (a - 0.12) / 0.23);
    if (a < 0.6) return mix(C.teal, C.cyan, (a - 0.35) / 0.25);
    if (a < 0.85) return mix(C.cyan, C.violet, (a - 0.6) / 0.25);
    return mix(C.violet, "#3a2a9e", (a - 0.85) / 0.15);
  }
  const RAIL_LAYER = document.createElement("canvas");
  RAIL_LAYER.width = W;
  RAIL_LAYER.height = H;
  function rails(t, t0, vpY, amount, spread = 1) {
    if (amount <= 0) return;
    const railShift = camAt(t).x * FRAME.s * 2.2;
    const lt = t - t0;
    const lg = RAIL_LAYER.getContext("2d");
    lg.clearRect(0, 0, W, H);
    lg.save();
    lg.globalCompositeOperation = "lighter";
    for (const r of RAILS) {
      const a = Math.abs(r.u);
      const grow = outExpo(seg(lt, a * 0.35, a * 0.35 + 0.75));
      if (grow <= 0) continue;
      const sway = Math.sin(lt * 1.8 + r.u * 4) * 26;
      const bx = CX + r.u * 1500 * spread * pick(1, 1.5) + sway - railShift;
      const by = H + 80;
      const ex = lerp(CX, bx, grow);
      const ey = lerp(vpY, by, grow);
      const col = railColor(r.u);
      const alpha = r.bright * (a > 0.9 ? 0.5 : 1);
      const g = lg.createLinearGradient(CX, vpY, ex, ey);
      g.addColorStop(0, rgba(col, 0));
      g.addColorStop(0.2, rgba(col, 0.5 * alpha));
      g.addColorStop(1, rgba(col, alpha));
      lg.strokeStyle = g;
      lg.lineWidth = 2 + 16 * Math.pow(1 - a, 2.2);
      lg.beginPath();
      lg.moveTo(CX, vpY);
      lg.lineTo(ex, ey);
      lg.stroke();
      const s = (lt * r.speed + r.phase) % 1;
      if (s < grow) {
        const q = Math.max(0, s - 0.08);
        lg.strokeStyle = rgba("#ffffff", 0.7 * alpha * s);
        lg.lineWidth = 1 + 4 * (1 - a) * s;
        lg.beginPath();
        lg.moveTo(lerp(CX, bx, q), lerp(vpY, by, q));
        lg.lineTo(lerp(CX, bx, s), lerp(vpY, by, s));
        lg.stroke();
      }
    }
    lg.restore();
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = amount * 0.9;
    ctx.filter = "blur(22px)";
    ctx.drawImage(RAIL_LAYER, 0, 0);
    ctx.filter = "none";
    ctx.globalAlpha = amount;
    ctx.drawImage(RAIL_LAYER, 0, 0);
    ctx.restore();
  }

  const inDrop = (t) => (t >= T(8) && t < T(20)) || (t >= T(22) && t < T(30));
  /** Intensidad del pulso en los tramos con batería (decae en cada negra). */
  function pulse(t) {
    if (!inDrop(t)) return 0;
    return Math.exp(-((barAt(t) * 4) % 1) * 6);
  }

  function drawBg(t) {
    ctx = bgx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    const pu = pulse(t);
    const drift = t * 0.25;
    const big = Math.max(W, H);
    bloom(
      CX + Math.sin(drift) * W * 0.24,
      H * 0.27 + Math.cos(drift * 0.7) * H * 0.07,
      big * 0.47,
      C.teal,
      0.16 + pu * 0.08,
    );
    bloom(
      CX + Math.cos(drift * 0.8) * W * 0.28,
      H * 0.78 + Math.sin(drift) * H * 0.08,
      big * 0.5,
      C.violet,
      0.18 + pu * 0.08,
    );
    bloom(CX, H * 0.57, big * 0.31, C.cyan, 0.06 + pu * 0.06);
    drawPoles(t);
    if (t >= T(8) && t < T(20)) {
      rails(
        t,
        T(8) - 0.6,
        H * 0.62,
        0.2 * seg(t, T(8), T(8) + 0.3) * (1 - seg(t, T(19, 3), T(20))),
        1.2,
      );
    } else if (t >= T(22) && t < T(30)) {
      rails(
        t,
        T(22) - 0.6,
        H * 0.62,
        0.28 * seg(t, T(22), T(22) + 0.3) * (1 - seg(t, T(29, 3), T(30))),
        1.2,
      );
    } else if (t >= T(33)) {
      // el cierre: los rieles corren hacia el logo y quedan fluyendo debajo
      const ly = LOGO.y + 70 * LOGO.scale;
      rails(
        t,
        T(33) - 0.6,
        ly,
        (0.12 + 0.3 * Math.exp(-Math.max(0, t - T(34)) * 2.5) * seg(t, T(33), T(34))) *
          (1 - seg(t, DURATION - 1.0, DURATION - 0.1)),
        1.4,
      );
    }
  }

  // ---------------------------------------------------------------- 0–3 · apertura
  /** El punto cae, los discos se abren y «Tu streaming,» */
  /**
   * 0–3 · el fondo es un degradé con dos polos (aguamarina y violeta) que siguen a la forma que
   * viene: entran desde las esquinas, se abren con el golpe del punto, giran con el anillo, se
   * paran en dos puntas de la estrella y terminan en las esquinas de la tele.
   */
  function polesAt(t) {
    const hit = T(0, 1);
    const big = Math.max(W, H);
    // antes del golpe: lejos, en esquinas opuestas
    const far = [
      [-W * 0.25, -H * 0.1],
      [W * 1.25, H * 1.1],
    ];
    const open = outExpo(seg(t, hit, hit + 0.9));
    const g = ringGeom(Math.max(t, T(1)));
    const onRing = inOutCubic(seg(t, T(1) - 0.4, T(1) + 0.5));
    return [0, 1].map((i) => {
      const sgn = i ? 1 : -1;
      // abiertos sobre el eje vertical (como venía el punto) …
      const openP = [CX + sgn * W * 0.06, CY + sgn * H * 0.24];
      // … y después sobre el anillo, en dos puntas opuestas que giran con él
      const [lx, ly] = squirclePoint(i ? 0 : Math.PI, g.A * 1.2, g.B * 1.2, Math.max(1, g.p));
      const c = Math.cos(g.rot);
      const sn = Math.sin(g.rot);
      const ringP = [g.cx + lx * c - ly * sn, g.cy + lx * sn + ly * c];
      // en el portal: las esquinas de la tele
      const corner = [
        g.rect.x + (i ? g.rect.w : 0) + sgn * 80 * U,
        g.rect.y + (i ? g.rect.h : 0) + sgn * 60 * U,
      ];
      let x = lerp(far[i][0], openP[0], open);
      let y = lerp(far[i][1], openP[1], open);
      x = lerp(x, ringP[0], onRing);
      y = lerp(y, ringP[1], onRing);
      x = lerp(x, corner[0], g.port);
      y = lerp(y, corner[1], g.port);
      return { x, y, r: big * lerp(0.42, 0.34, g.port), color: i ? C.violet : C.teal };
    });
  }
  function drawPoles(t) {
    const end = T(3, 2);
    if (t > end) return;
    const hit = T(0, 1);
    const a =
      lerp(0.25, 1, seg(t, hit - 0.1, hit + 0.3)) *
      (1 - seg(t, T(3), end)) *
      (1 + 0.6 * Math.exp(-Math.max(0, t - hit) * 4) * (t > hit ? 1 : 0));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const pole of polesAt(t)) {
      const g = ctx.createRadialGradient(pole.x, pole.y, 0, pole.x, pole.y, pole.r);
      g.addColorStop(0, rgba(mix(pole.color, "#ffffff", 0.15), 0.5 * a));
      g.addColorStop(0.35, rgba(pole.color, 0.26 * a));
      g.addColorStop(1, rgba(pole.color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  function drawOpening(t) {
    if (t > T(1) + 0.6) return;
    const hit = T(0, 1);
    const fall = inCubic(seg(t, 0.05, hit));
    if (t < hit) {
      ctx.save();
      ctx.strokeStyle = rgba("#ffffff", 0.32);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(CX, 0);
      ctx.lineTo(CX, lerp(0, CY, outCubic(seg(t, 0, hit))));
      ctx.stroke();
      ctx.restore();
      glowDot(CX, lerp(-30, CY, fall), 9, C.cyan, 1);
    } else {
      // el punto se abre en una onda fina; el color lo ponen los dos polos del fondo
      const k = outCubic(seg(t, hit, hit + 0.9));
      if (k < 1) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = rgba(C.cyan, 0.5 * (1 - k));
        ctx.lineWidth = lerp(6, 1, k);
        ctx.beginPath();
        ctx.arc(CX, CY, lerp(10, Math.max(W, H) * 0.42, k), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        glowDot(CX, CY, 9, C.cyan, 1 - seg(t, hit, hit + 0.3));
      }
      textRuns(
        [{ s: "Tu streaming,", weight: 300, size: 92 * U, fill: C.ink }],
        CX,
        CY,
        seg(t, T(0, 1.3), T(0, 2.4)),
        { alpha: 1 - seg(t, T(1) - 0.2, T(1)) },
      );
    }
  }

  /** Superelipse: p = 1 círculo, p > 1 estrella de cuatro puntas, p < 1 rectángulo redondeado. */
  function squirclePoint(theta, a, b, p) {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    return [
      Math.sign(c) * Math.pow(Math.abs(c), p) * a,
      Math.sign(s) * Math.pow(Math.abs(s), p) * b,
    ];
  }

  /** Forma del anillo en t: círculo (1–2), estrella (2–2¾) y el marco de la tele (2¾–3). */
  function ringGeom(t) {
    const t0 = T(1);
    const tm = T(2);
    const tp0 = T(2, 1.8);
    const tp1 = T(2, 3.4);
    const appear = outExpo(seg(t, t0, t0 + 0.7));
    const morph = outBack(seg(t, tm, tm + 0.6));
    const port = inOutCubic(seg(t, tp0, tp1));
    const R0 = lerp(290, 400, morph) * U * lerp(0.6, 1, appear);
    const spin = (tt) => (tt - t0) * 0.35 + morph * (Math.PI / 4);
    // medio giro, no un cuarto: así el marco queda apaisado como la tele
    const rotP = Math.round(spin(tp0) / Math.PI) * Math.PI;
    const rot = lerp(spin(Math.min(t, tp0)), rotP, port);
    const rect = screenRect(tvA, T(3));
    return {
      t0,
      tm,
      tp0,
      tp1,
      appear,
      morph,
      port,
      R0,
      rot,
      rect,
      cx: lerp(CX, rect.x + rect.w / 2, port),
      cy: lerp(CY, rect.y + rect.h / 2, port),
      p: lerp(lerp(1, 3.2, morph), 0.08, port),
      A: lerp(R0, rect.w / 2, port),
      B: lerp(R0, rect.h / 2, port),
    };
  }

  /** 1–3 · «ahora» en un anillo con flechas → estrella «con aura» → la estrella abre la tele. */
  function drawRing(t) {
    const tEnd = T(3, 1.2);
    if (t < T(1) - 0.05 || t > tEnd) return;
    const { t0, tm, tp0, tp1, appear, morph, rot, cx, cy, p, A, B } = ringGeom(t);
    const fade = seg(t, T(3), tEnd);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const N = 480;
    const drawn = Math.floor(N * appear);
    const path = new Path2D();
    for (let i = 0; i <= drawn; i++) {
      const [x, y] = squirclePoint((i / N) * Math.PI * 2 - Math.PI / 2, A, B, p);
      if (i === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    }
    const g = ctx.createConicGradient(t * 0.8, 0, 0);
    g.addColorStop(0, C.teal);
    g.addColorStop(0.33, C.cyan);
    g.addColorStop(0.66, C.violet);
    g.addColorStop(1, C.teal);
    const a = 1 - fade;
    ctx.globalCompositeOperation = "lighter";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = g;
    ctx.globalAlpha = 0.35 * a;
    ctx.filter = "blur(18px)";
    ctx.lineWidth = 46 * U;
    ctx.stroke(path);
    ctx.filter = "blur(4px)";
    ctx.lineWidth = 14 * U;
    ctx.globalAlpha = 0.8 * a;
    ctx.stroke(path);
    ctx.filter = "none";
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba("#ffffff", 0.9 * a);
    ctx.stroke(path);
    ctx.globalAlpha = 1;
    // flechas: orbitan el anillo y se acomodan en las puntas de la estrella
    const orbit = (t - t0) * 1.6 * (1 - morph);
    const arrowsA = appear * (1 - seg(t, tp0, tp0 + 0.3));
    for (let k = 0; k < 4 && arrowsA > 0; k++) {
      const theta = (k * Math.PI) / 2 + orbit + (Math.PI / 4) * (1 - morph);
      const [x, y] = squirclePoint(theta, A, B, p);
      const [x2, y2] = squirclePoint(theta + 0.02, A, B, p);
      const ang = lerp(Math.atan2(y2 - y, x2 - x), Math.atan2(y, x), morph);
      const sz = 26 * U * arrowsA;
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
    bloom(cx, cy, 700 * U, C.violet, (0.18 * appear + 0.3 * window01(t, tp0, tp1, T(3), tEnd)) * a);

    textRuns(
      [{ s: "ahora", weight: 400, size: 88 * U, fill: C.ink }],
      CX,
      CY,
      seg(t, T(1, 0.6), T(1, 1.8)),
      {
        alpha: 1 - seg(t, tm - 0.2, tm),
      },
    );
    if (t > tm) {
      const w0 = measureRuns([{ s: "con ", weight: 300, size: 86 * U }]);
      const w1 = measureRuns([{ s: "aura", weight: 700, size: 96 * U }]);
      const x0 = CX - (w0 + w1) / 2;
      textRuns(
        [
          { s: "con ", weight: 300, size: 86 * U, fill: C.ink },
          { s: "aura", weight: 700, size: 96 * U, fill: () => auraGradient(x0 + w0, x0 + w0 + w1) },
        ],
        CX,
        CY,
        seg(t, tm + 0.05, tm + 0.6),
        { alpha: 1 - seg(t, tp0 + 0.1, tp0 + 0.5) },
      );
    }
  }

  const lerpRect = (a, b, k) => ({
    x: lerp(a.x, b.x, k),
    y: lerp(a.y, b.y, k),
    w: lerp(a.w, b.w, k),
    h: lerp(a.h, b.h, k),
    r: lerp(a.r, b.r, k),
  });
  /** Marco de luz de un portal: el contorno de la pantalla que se está abriendo. */
  function portalFrame(r, a, fill = 0) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    roundRect(r.x, r.y, r.w, r.h, r.r);
    if (fill > 0) {
      ctx.fillStyle = rgba("#dffcf6", fill * a);
      ctx.fill();
    }
    ctx.strokeStyle = rgba(C.teal, 0.6 * a);
    ctx.lineWidth = 18;
    ctx.filter = "blur(12px)";
    ctx.stroke();
    ctx.filter = "none";
    ctx.strokeStyle = rgba(mix(C.cyan, "#ffffff", 0.5), a);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------- 4 · la píldora → tarjeta → celular
  function drawCard(t) {
    const tA = T(4, 0.3);
    const tOpen = T(4, 1);
    const tPort = T(4, 2.1);
    const tEnd = T(4, 3.9);
    if (t < tA - 0.05 || t > tEnd) return;
    const cx = CX;
    const cy = pick(1250, 640);
    const pill = seg(t, tA, tA + 0.3);
    const open = outQuint(seg(t, tOpen, tOpen + 0.45));
    const w = lerp(260, 820, open) * U;
    const h = lerp(96, 210, open) * U;
    const card = { x: cx - w / 2, y: cy - h / 2, w, h, r: lerp(48, 46, open) * U };
    const port = inOutCubic(seg(t, tPort, tPort + 0.6));
    const r = lerpRect(card, screenRect(phoneA, T(4, 3.3)), port);
    const body = 1 - seg(t, tPort + 0.3, tPort + 0.65);
    // destello antes de la píldora
    const sp = outBack(seg(t, tA - 0.15, tA + 0.2));
    sparkle(cx, cy, 44 * U * sp, "#ffffff", 1 - pill, (t - tA) * 2);
    bloom(cx, cy, 180 * U, C.cyan, 0.5 * sp * (1 - pill * 0.6) * body);
    if (pill > 0 && body > 0) {
      ctx.save();
      ctx.globalAlpha = body;
      ctx.filter = `blur(${((1 - pill) * 14).toFixed(1)}px)`;
      ctx.shadowColor = rgba("#ffffff", 0.6);
      ctx.shadowBlur = 60 * (1 - open) + 20;
      const fill = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
      fill.addColorStop(0, mix("#ffffff", C.teal, open * 0.9));
      fill.addColorStop(1, mix("#fffbe0", C.violet, open * 0.6));
      ctx.fillStyle = fill;
      roundRect(r.x, r.y, r.w, r.h, r.r);
      ctx.fill();
      ctx.restore();
      const c = seg(t, tOpen + 0.15, tOpen + 0.55) * (1 - seg(t, tPort, tPort + 0.2));
      if (c > 0) {
        sparkle(card.x + 100 * U, cy, 42 * U * outBack(c), "#ffffff", c, 0.2);
        ctx.save();
        ctx.globalAlpha = c;
        textRuns(
          [{ s: "Fichas completas", weight: 600, size: 60 * U, fill: "#ffffff" }],
          card.x + 190 * U,
          cy - 32 * U,
          c,
          { align: "left", stagger: 0.03 },
        );
        textRuns(
          [
            {
              s: "sinopsis, elenco y tráiler",
              weight: 400,
              size: 36 * U,
              fill: rgba("#ffffff", 0.85),
            },
          ],
          card.x + 190 * U,
          cy + 38 * U,
          seg(t, tOpen + 0.25, tOpen + 0.7),
          { align: "left", stagger: 0.02 },
        );
        ctx.restore();
      }
    }
    portalFrame(r, port * (1 - seg(t, T(4, 3.3), tEnd)));
  }

  // ---------------------------------------------------------------- 6–7 · cinco puntos → tres pantallas
  function drawDots(t) {
    const t0 = T(6);
    const tP = T(7);
    const tEnd = T(7, 2.8);
    if (t < t0 - 0.05 || t > tEnd) return;
    const DOT_Y = CY + pick(20, 40);
    const xs = [0, 1, 2, 3, 4].map((i) => CX + (i - 2) * 160 * U);
    const colors = [C.teal, C.cyan, C.teal, C.violet, C.cyan];
    const hopT = (i) => T(6, 0.6 + i * 0.7);
    const targets = pick({ 0: laptopB, 2: tvB, 4: phoneB }, { 0: phoneB, 2: tvB, 4: laptopB });
    const port = inOutCubic(seg(t, tP, T(7, 1.4)));
    for (let i = 0; i < 5; i++) {
      const pop = outBack(seg(t, t0 + i * 0.06, t0 + 0.3 + i * 0.06));
      const landed =
        i === 0 ? seg(t, hopT(0) - 0.1, hopT(0)) : seg(t, hopT(i) - 0.05, hopT(i) + 0.08);
      const dev = targets[i];
      if (dev) {
        const dot = { x: xs[i] - 9, y: DOT_Y - 9, w: 18, h: 18, r: 9 };
        const r = lerpRect(dot, screenRect(dev, T(7, 1.6)), port);
        if (port > 0) {
          portalFrame(r, 1 - seg(t, T(7, 1.6), tEnd), 0.35 * (1 - seg(t, T(7, 0.8), T(7, 1.6))));
          continue;
        }
      } else if (port > 0) continue;
      glowDot(
        xs[i],
        DOT_Y,
        lerp(6, 9, landed),
        landed > 0 ? colors[i] : "#ffffff",
        pop,
        lerp(2, 6, landed),
      );
    }
    // arco que salta de punto en punto
    for (let i = 0; i < 4; i++) {
      const k = seg(t, hopT(i), hopT(i + 1));
      if (k <= 0 || k >= 1) continue;
      const head = inOutCubic(k);
      const tail = inOutCubic(clamp(k * 1.25 - 0.25));
      const mx = (xs[i] + xs[i + 1]) / 2;
      const rr = 80 * U;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.strokeStyle = rgba(colors[i + 1], 0.5);
      ctx.filter = "blur(8px)";
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(mx, DOT_Y, rr, Math.PI + tail * Math.PI, Math.PI + head * Math.PI);
      ctx.stroke();
      ctx.filter = "none";
      ctx.strokeStyle = mix(colors[i + 1], "#ffffff", 0.4);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(mx, DOT_Y, rr, Math.PI + tail * Math.PI, Math.PI + head * Math.PI);
      ctx.stroke();
      ctx.restore();
    }
    const sz = 56 * U;
    textRuns(
      [
        { s: "En el ", weight: 300, size: sz, fill: C.ink2 },
        { s: "celu", weight: 500, size: sz, fill: C.ink },
        { s: ", la ", weight: 300, size: sz, fill: C.ink2 },
        { s: "compu", weight: 500, size: sz, fill: C.ink },
        { s: " y la ", weight: 300, size: sz, fill: C.ink2 },
        { s: "tele", weight: 500, size: sz, fill: C.ink },
      ],
      CX,
      DOT_Y + 130 * U,
      seg(t, T(6, 0.7), T(6, 2.4)),
      { alpha: 1 - seg(t, tP - 0.25, tP), stagger: 0.025 },
    );
  }

  // ---------------------------------------------------------------- 8–16 · la mano
  // 21 puntos en el orden de MediaPipe (muñeca, pulgar, índice, medio, anular, meñique)
  const FIST_FINGERS = [
    [-40, -120],
    [-52, -162],
    [-34, -152],
    [-24, -128],
    [-5, -128],
    [-10, -172],
    [4, -160],
    [8, -132],
    [28, -122],
    [26, -162],
    [36, -150],
    [38, -126],
    [58, -105],
    [60, -140],
    [64, -128],
    [60, -110],
  ];
  const OPEN_TAIL = [
    [-5, -128],
    [-5, -190],
    [-5, -230],
    [-5, -265],
    [28, -122],
    [35, -178],
    [40, -213],
    [44, -243],
    [58, -105],
    [72, -150],
    [80, -178],
    [87, -205],
  ];
  const OPEN_INDEX = [
    [-40, -120],
    [-48, -175],
    [-52, -212],
    [-55, -245],
  ];
  const HP = {
    open: [[0, 0], [-40, -30], [-75, -60], [-100, -90], [-120, -115], ...OPEN_INDEX, ...OPEN_TAIL],
    pinch: [
      [0, 0],
      [-40, -30],
      [-70, -65],
      [-88, -102],
      [-96, -138],
      [-40, -120],
      [-62, -168],
      [-84, -176],
      [-97, -150],
      ...OPEN_TAIL,
    ],
    fist: [[0, 0], [-40, -30], [-62, -72], [-52, -108], [-28, -120], ...FIST_FINGERS],
    point: [
      [0, 0],
      [-40, -30],
      [-62, -72],
      [-50, -104],
      [-28, -114],
      ...OPEN_INDEX,
      ...FIST_FINGERS.slice(4),
    ],
  };
  const BONES = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [0, 5],
    [5, 6],
    [6, 7],
    [7, 8],
    [5, 9],
    [9, 10],
    [10, 11],
    [11, 12],
    [9, 13],
    [13, 14],
    [14, 15],
    [15, 16],
    [13, 17],
    [0, 17],
    [17, 18],
    [18, 19],
    [19, 20],
  ];
  const POSE_KEYS = [
    [T(8), "open", "mano abierta"],
    [T(10, 1) - 0.22, "pinch", "pinza"],
    [T(10, 2), "open", "mano abierta"],
    [T(11, 0.3), "fist", "puño"],
    [T(11, 3) + 0.1, "open", "mano abierta"],
    [T(12) - 0.1, "open", "dos manos"],
    [T(13) - 0.1, "point", "índice"],
    [T(13, 3) - 0.15, "pinch", "pinza"],
    [T(13, 3) + 0.35, "point", "índice"],
    [T(14) + 0.1, "pinch", "pinza"],
    [T(15), "open", "mano abierta"],
  ];
  function poseState(t) {
    let i = 0;
    for (let j = 0; j < POSE_KEYS.length; j++) if (t >= POSE_KEYS[j][0]) i = j;
    const [ts, name, label] = POSE_KEYS[i];
    const prev = i > 0 ? POSE_KEYS[i - 1][1] : name;
    const k = inOutCubic(clamp((t - ts) / 0.2));
    const pts = HP[name].map(([x, y], j) => [
      lerp(HP[prev][j][0], x, k),
      lerp(HP[prev][j][1], y, k),
    ]);
    return { pts, label, since: t - ts };
  }

  function drawHand(x, y, s, rot, pts, a, mirror = false, color = C.teal) {
    if (a <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(mirror ? -s : s, s);
    ctx.globalAlpha = a;
    ctx.fillStyle = rgba(color, 0.1);
    ctx.beginPath();
    [0, 1, 5, 9, 13, 17].forEach((i, n) => (n ? ctx.lineTo(...pts[i]) : ctx.moveTo(...pts[i])));
    ctx.closePath();
    ctx.fill();
    const path = new Path2D();
    for (const [i, j] of BONES) {
      path.moveTo(...pts[i]);
      path.lineTo(...pts[j]);
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = rgba(color, 0.5);
    ctx.lineWidth = 24;
    ctx.filter = "blur(10px)";
    ctx.stroke(path);
    ctx.filter = "none";
    ctx.strokeStyle = mix(color, "#ffffff", 0.35);
    ctx.lineWidth = 6;
    ctx.stroke(path);
    ctx.globalCompositeOperation = "source-over";
    pts.forEach(([px, py], i) => {
      const tip = i > 0 && i % 4 === 0;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, tip ? 9 : 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  const HAND = pick({ x: CX + 200, y: 1840, s: 1.5 }, { x: 1640, y: 1030, s: 1.0 });
  const HAND_L = pick({ x: CX - 260, y: 1840 }, { x: 1300, y: 1030 });
  const SWIPES = [T(9, 1), T(9, 3)];
  const swipeAt = (t) =>
    SWIPES.reduce(
      (o, b) => o + inOutCubic(seg(t, b - 0.16, b + 0.1)) - inOutCubic(seg(t, b + 0.25, b + 0.65)),
      0,
    );
  /** Puntero en la pantalla de la tele (coordenadas de la captura): va hasta la pausa. */
  function pointerAt(t) {
    const k = inOutCubic(seg(t, T(13) + 0.25, T(13, 2.7)));
    const p0 = [650, 230];
    const c = [380, 470];
    const p1 = PAUSE_BTN;
    const u = 1 - k;
    return [
      u * u * p0[0] + 2 * u * k * c[0] + k * k * p1[0],
      u * u * p0[1] + 2 * u * k * c[1] + k * k * p1[1],
    ];
  }
  const HEART = { x: 500, y: 300, s: 7.2 };
  function heartAt(k) {
    const th = k * Math.PI * 2;
    return [
      HEART.x + 16 * Math.pow(Math.sin(th), 3) * HEART.s,
      HEART.y -
        (13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) *
          HEART.s,
    ];
  }
  const heartK = (t) => inOutCubic(seg(t, T(14, 0.5), T(14, 3.5)));

  /** Dónde está la mano en el cuadro: entra, desliza, apunta, dibuja y sale. */
  function handState(t) {
    let x = HAND.x + Math.sin(t * 1.3) * 8 * U;
    let y = HAND.y + Math.cos(t * 1.1) * 6 * U;
    let s = HAND.s;
    let rot = 0;
    y += (1 - outCubic(seg(t, T(8) + 0.1, T(8) + 0.7))) * 700 * U;
    y += inCubic(seg(t, T(16) - 0.35, T(16) + 0.05)) * 700 * U;
    const sw = swipeAt(t);
    x += sw * 170 * U;
    rot += (swipeAt(t) - swipeAt(t - 0.05)) * 1.2;
    s *= 1 + 0.05 * window01(t, T(10, 1) - 0.25, T(10, 1), T(10, 1.6), T(10, 2.4));
    const two =
      inOutCubic(seg(t, T(12) - 0.1, T(12) + 0.4)) * (1 - inOutCubic(seg(t, T(13) - 0.4, T(13))));
    const spread =
      inOutCubic(seg(t, T(12, 1.1), T(12, 1.6))) - inOutCubic(seg(t, T(12, 2.6), T(12, 3.4)));
    x += two * 60 * U + spread * 130 * U;
    if (t > T(13) - 0.1 && t < T(14) + 0.3) {
      const [px, py] = pointerAt(t);
      const k = window01(t, T(13) - 0.1, T(13) + 0.2, T(14), T(14) + 0.3);
      x += (px - 650) * 0.5 * U * k;
      y += (py - 230) * 0.5 * U * k;
    }
    if (t > T(14) && t < T(15) + 0.3) {
      const [hx, hy] = heartAt(heartK(t));
      const [h0x, h0y] = heartAt(0);
      const k = window01(t, T(14), T(14, 0.4), T(15), T(15) + 0.3);
      x += (hx - h0x) * 0.95 * U * k;
      y += (hy - h0y) * 0.95 * U * k;
    }
    rot +=
      Math.sin((t - T(15)) * 9) * 0.2 * window01(t, T(15, 0.5), T(15, 1), T(15, 3), T(15, 3.6));
    const a = seg(t, T(8), T(8) + 0.25) * (1 - seg(t, T(16) - 0.1, T(16) + 0.1));
    return { x, y, s, rot, a, two, spread };
  }

  function drawHands(t) {
    if (t < T(8) - 0.05 || t > T(16) + 0.15) return;
    const st = handState(t);
    const { pts } = poseState(t);
    // estela del deslizamiento
    for (let i = 1; i <= 4; i++) {
      const tt = t - i * 0.04;
      const dx = (swipeAt(t) - swipeAt(tt)) * 170 * U;
      if (Math.abs(dx) < 6) continue;
      drawHand(st.x - dx, st.y, st.s, st.rot, pts, st.a * 0.16 * (1 - i / 5));
    }
    drawHand(st.x, st.y, st.s, st.rot, pts, st.a);
    if (st.two > 0) {
      drawHand(
        HAND_L.x - st.spread * 130 * U - (1 - st.two) * 500 * U,
        st.y,
        st.s,
        0,
        HP.open,
        st.two * st.a,
        true,
      );
    }
    // puño quieto: el anillo ámbar se llena en 1 s
    const fistA = window01(t, T(11, 0.3), T(11, 0.3) + 0.15, T(11, 3), T(11, 3) + 0.3);
    if (fistA > 0) {
      const k = seg(t, T(11, 0.3) + 0.1, T(11, 0.3) + 1.05);
      const cx = st.x - 30 * st.s;
      const cy = st.y - 110 * st.s;
      const rr = 175 * st.s;
      ctx.save();
      ctx.globalAlpha = fistA;
      ctx.lineCap = "round";
      ctx.strokeStyle = rgba(C.amber, 0.22);
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = C.amber;
      ctx.shadowColor = C.amber;
      ctx.shadowBlur = 30;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      ctx.stroke();
      ctx.restore();
      if (k >= 1) bloom(cx, cy, rr * 1.6, C.amber, 0.35 * (1 - seg(t, T(11, 3), T(11, 3) + 0.4)));
    }
  }

  /** La vista de la cámara («Te veo: …»), como en la app. */
  const PIP = pick({ x: 740, y: 1110, w: 300, h: 190 }, { x: 1390, y: 290, w: 360, h: 225 });
  /** 16–20: la misma cámara, más grande, ve el cuerpo entero. */
  const BODY_PIP = pick(
    { x: CX - 210, y: 1250, w: 420, h: 380 },
    { x: 1400, y: 300, w: 400, h: 400 },
  );
  /** [compás, pulso, juego, lo que ve la cámara] */
  const GAMES = [
    [16, 0, "vuelo", "brazos abiertos"],
    [17, 0, "autos", "volante"],
    [18, 0, "guantes", "puños"],
    [19, 0, "esquive", "esquivando"],
    [19, 2, "sable", "corte"],
  ];
  function gameAt(t) {
    let g = GAMES[0];
    for (const x of GAMES) if (t >= T(x[0], x[1]) - 0.05) g = x;
    return g;
  }
  /** Etiqueta redonda con un punto de color: «Te veo: …», «Dibuja Ana», «Mora». */
  function drawTag(text, cx, cy, a, dot = C.teal, fs = pick(28, 24)) {
    if (a <= 0) return;
    const tw = measureRuns([{ s: text, weight: 500, size: fs }]);
    const lw = tw + 70;
    const lx = cx - lw / 2;
    const ly = cy - fs * 0.95;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = "rgba(17,19,28,0.92)";
    roundRect(lx, ly, lw, fs * 1.9, fs);
    ctx.fill();
    ctx.strokeStyle = rgba(dot, 0.45);
    ctx.lineWidth = 2;
    ctx.stroke();
    glowDot(lx + 30, cy, 6, dot, 1, 3);
    ctx.fillStyle = C.ink;
    ctx.font = font(500, fs);
    ctx.textBaseline = "middle";
    ctx.fillText(text, lx + 50, cy);
    ctx.restore();
  }
  /** Esqueleto del cuerpo (como lo ve la cámara) para cada juego, en unidades de la tarjeta. */
  function bodyPose(name, tl, beat) {
    const b = {
      head: [0.5, 0.2],
      neck: [0.5, 0.33],
      shL: [0.39, 0.36],
      shR: [0.61, 0.36],
      hipL: [0.44, 0.7],
      hipR: [0.56, 0.7],
      knL: [0.43, 0.92],
      knR: [0.57, 0.92],
      elL: [0.33, 0.52],
      elR: [0.67, 0.52],
      wrL: [0.33, 0.66],
      wrR: [0.67, 0.66],
    };
    const rot = (pt, c, a) => {
      const dx = pt[0] - c[0];
      const dy = pt[1] - c[1];
      return [
        c[0] + dx * Math.cos(a) - dy * Math.sin(a),
        c[1] + dx * Math.sin(a) + dy * Math.cos(a),
      ];
    };
    const upper = ["head", "neck", "shL", "shR", "elL", "elR", "wrL", "wrR"];
    let extra = null;
    if (name === "vuelo") {
      Object.assign(b, {
        elL: [0.25, 0.37],
        wrL: [0.11, 0.38],
        elR: [0.75, 0.37],
        wrR: [0.89, 0.38],
      });
      const a = 0.32 * Math.sin(tl * 3.4);
      for (const k of upper) b[k] = rot(b[k], [0.5, 0.62], a);
    } else if (name === "autos") {
      const a = 0.55 * Math.sin(tl * 2.8);
      const c = [0.5, 0.5];
      b.wrL = rot([0.42, 0.5], c, a);
      b.wrR = rot([0.58, 0.5], c, a);
      b.elL = [0.34, 0.55];
      b.elR = [0.66, 0.55];
      extra = { wheel: c, a };
    } else if (name === "guantes") {
      // un puño por negra, alternando; el otro cuida la cara
      const left = Math.floor(beat) % 2 === 0;
      const k = Math.exp(-(beat % 1) * 4);
      const hit = [0.5 + (left ? -0.04 : 0.04), 0.3];
      const guardL = [0.43, 0.32];
      const guardR = [0.57, 0.32];
      b.wrL = left ? [lerp(guardL[0], hit[0], k), lerp(guardL[1], hit[1], k)] : guardL;
      b.wrR = left ? guardR : [lerp(guardR[0], hit[0], k), lerp(guardR[1], hit[1], k)];
      b.elL = [0.36, 0.48];
      b.elR = [0.64, 0.48];
      extra = { gloves: [left ? 1 + k * 0.8 : 1, left ? 1 : 1 + k * 0.8] };
    } else if (name === "esquive") {
      const a = 0.38 * Math.sin(tl * 4.2);
      for (const k of upper) b[k] = rot(b[k], [0.5, 0.72], a);
    } else if (name === "sable") {
      // la mano derecha corta en diagonal, una vez por media negra
      const k = inOutCubic((beat * 2) % 1);
      const dir = Math.floor(beat * 2) % 2 ? -1 : 1;
      const ang = lerp(-1.1, 1.2, dir > 0 ? k : 1 - k);
      b.elR = [b.shR[0] + Math.cos(ang) * 0.13, b.shR[1] + Math.sin(ang) * 0.13];
      b.wrR = [b.shR[0] + Math.cos(ang) * 0.27, b.shR[1] + Math.sin(ang) * 0.27];
      extra = { trail: { c: b.shR, ang, dir } };
    }
    return { b, extra };
  }
  const BODY_BONES = [
    ["neck", "shL"],
    ["neck", "shR"],
    ["shL", "elL"],
    ["elL", "wrL"],
    ["shR", "elR"],
    ["elR", "wrR"],
    ["shL", "hipL"],
    ["shR", "hipR"],
    ["hipL", "hipR"],
    ["hipL", "knL"],
    ["hipR", "knR"],
  ];
  function drawBody(x, y, w, h, t, a) {
    const g = gameAt(t);
    const tl = t - T(g[0], g[1]);
    const { b, extra } = bodyPose(g[2], tl, barAt(t) * 4);
    const sc = h * 0.92;
    const X = (u) => x + w / 2 + (u - 0.5) * sc;
    const Y = (v) => y + h * 0.06 + v * sc;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.lineCap = "round";
    if (extra && extra.trail) {
      const { c, ang, dir } = extra.trail;
      for (let i = 0; i < 10; i++) {
        const aa = ang - dir * i * 0.09;
        ctx.strokeStyle = rgba(mix(C.cyan, C.violet, i / 10), 0.5 * (1 - i / 10));
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(X(c[0] + Math.cos(aa) * 0.27), Y(c[1] + Math.sin(aa) * 0.27));
        ctx.lineTo(X(c[0] + Math.cos(aa) * 0.42), Y(c[1] + Math.sin(aa) * 0.42));
        ctx.stroke();
      }
    }
    if (extra && extra.wheel) {
      const [cx, cy] = extra.wheel;
      ctx.strokeStyle = rgba(C.cyan, 0.55);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(X(cx), Y(cy), 0.1 * sc, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(X(cx), Y(cy));
      ctx.lineTo(X(cx + Math.sin(extra.a) * 0.1), Y(cy - Math.cos(extra.a) * 0.1));
      ctx.stroke();
    }
    ctx.shadowColor = C.teal;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = rgba(C.teal, 0.95);
    ctx.lineWidth = 5;
    for (const [p, q] of BODY_BONES) {
      ctx.beginPath();
      ctx.moveTo(X(b[p][0]), Y(b[p][1]));
      ctx.lineTo(X(b[q][0]), Y(b[q][1]));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(X(b.neck[0]), Y(b.neck[1]));
    ctx.lineTo(X(b.head[0]), Y(b.head[1] + 0.08));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(X(b.head[0]), Y(b.head[1]), 0.075 * sc, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    for (const k of Object.keys(b)) {
      if (k === "head") continue;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(X(b[k][0]), Y(b[k][1]), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (extra && extra.gloves) {
      ["wrL", "wrR"].forEach((k, i) => {
        ctx.fillStyle = rgba(i ? C.violet : C.magenta, 0.85);
        ctx.beginPath();
        ctx.arc(X(b[k][0]), Y(b[k][1]), 0.035 * sc * extra.gloves[i], 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.restore();
  }
  function drawPip(t) {
    const a = seg(t, T(8) + 0.3, T(8) + 0.7) * (1 - seg(t, T(20) - 0.75, T(20) - 0.4));
    if (a <= 0) return;
    const grow = inOutCubic(seg(t, T(16) - 0.25, T(16) + 0.25));
    const x = lerp(PIP.x, BODY_PIP.x, grow);
    const y = lerp(PIP.y, BODY_PIP.y, grow);
    const w = lerp(PIP.w, BODY_PIP.w, grow);
    const h = lerp(PIP.h, BODY_PIP.h, grow);
    const enter = outBack(seg(t, T(8) + 0.3, T(8) + 0.8));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(lerp(0.8, 1, enter), lerp(0.8, 1, enter));
    ctx.translate(-(x + w / 2), -(y + h / 2));
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 40;
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, "#151a26");
    g.addColorStop(1, "#0b0d14");
    ctx.fillStyle = g;
    roundRect(x, y, w, h, 22);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    roundRect(x, y, w, h, 22);
    ctx.clip();
    bloom(x + w * 0.5, y + h * 0.9, h * 0.9, C.violet, 0.18);
    // la misma mano, en espejo como la ve la cámara
    const handA = 1 - seg(t, T(16) - 0.3, T(16) - 0.05);
    if (handA > 0) {
      const st = handState(t);
      const { pts } = poseState(t);
      // la mano entera adentro de la tarjeta: ~280 unidades de alto, de la muñeca a la punta
      const hs = ((h * 0.74) / 280) * lerp(1, 0.86, st.two);
      const drift = clamp((st.x - HAND.x) * 0.08, -w * 0.1, w * 0.1);
      const hx = x + w * lerp(0.5, 0.7, st.two) + 15 * hs - drift;
      const hy = y + h * 0.9;
      drawHand(hx, hy, hs, -st.rot * 0.6, pts, handA, true);
      if (st.two > 0) drawHand(x + w * 0.3 - 15 * hs, hy, hs, 0, HP.open, st.two * handA, false);
    }
    const bodyA = seg(t, T(16) + 0.05, T(16) + 0.3);
    if (bodyA > 0) drawBody(x, y, w, h, t, bodyA);
    ctx.restore();
    // esquinas del cuadro de detección
    ctx.strokeStyle = rgba(C.teal, 0.8);
    ctx.lineWidth = 3;
    const m = 14;
    const l = 22;
    for (const [cx, cy, dx, dy] of [
      [x + m, y + m, 1, 1],
      [x + w - m, y + m, -1, 1],
      [x + m, y + h - m, 1, -1],
      [x + w - m, y + h - m, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * l);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * l, cy);
      ctx.stroke();
    }
    ctx.restore();
    // «Te veo: …»
    const label = t < T(16) - 0.15 ? poseState(t).label : gameAt(t)[3];
    const fs = pick(28, 24);
    drawTag("Te veo: " + label, x + w / 2, y + h + 22 + fs * 0.95, a);
  }

  // ---------------------------------------------------------------- 25–27 · Garabato y 30–32 · señas
  function drawGarabato(t) {
    const a = window01(t, T(25) + 0.45, T(25) + 0.7, T(27) - 0.2, T(27));
    if (a <= 0) return;
    [
      [phoneGA, "Dibuja Ana", C.teal],
      [phoneGB, "Adivina Beto", C.violet],
    ].forEach(([d, text, dot], i) => {
      const sr = screenRect(d, t);
      const y = sr.y + sr.h + pick(44, 36);
      drawTag(
        text,
        sr.x + sr.w / 2,
        y,
        a * seg(t, T(25) + 0.45 + i * 0.12, T(25) + 0.75 + i * 0.12),
        dot,
      );
    });
  }
  function drawSenas(t) {
    const a = window01(t, T(30) + 0.5, T(30) + 0.8, T(32) - 0.25, T(32));
    if (a <= 0) return;
    [
      [panelMora, "Mora", C.violet],
      [panelChapita, "Chapita", C.teal],
    ].forEach(([d, text, dot], i) => {
      const sr = screenRect(d, t);
      drawTag(
        text,
        sr.x + sr.w / 2,
        sr.y + sr.h + pick(44, 36),
        a * seg(t, T(30) + 0.6 + i * 0.25, T(30) + 0.9 + i * 0.25),
        dot,
      );
    });
    const fs = pick(28, 24);
    const y = pick(1530, 990);
    const k = seg(t, T(30, 2), T(31));
    for (const [j, line] of ["No es LSA certificada ni reemplaza a un intérprete."].entries()) {
      textRuns([{ s: line, weight: 400, size: fs, fill: C.ink2 }], CX, y + j * fs * 1.45, k, {
        alpha: a,
        stagger: 0.01,
      });
    }
  }

  /** Lo que la app dibuja sobre la pantalla en los gestos: foco, puntero y el trazo en el aire. */
  function gesturesScreen(t) {
    // foco que se mueve por el Top 10
    const fa = seg(t, T(8, 3), T(8, 3) + 0.25) * (1 - seg(t, T(10, 1) + 0.05, T(10, 1) + 0.2));
    if (fa > 0) {
      const fi =
        outCubic(seg(t, SWIPES[0] - 0.05, SWIPES[0] + 0.3)) +
        outCubic(seg(t, SWIPES[1] - 0.05, SWIPES[1] + 0.3));
      const i0 = Math.min(1, Math.floor(fi));
      const k = fi - i0;
      const [x, y, w, h] = POSTERS[i0].map((v, j) => lerp(v, POSTERS[i0 + 1][j], k));
      const pad = 5;
      ctx.save();
      ctx.globalAlpha = fa;
      ctx.shadowColor = C.teal;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = C.teal;
      ctx.lineWidth = 3.5;
      roundRect(x - pad, y - pad, w + pad * 2, h + pad * 2, 12);
      ctx.stroke();
      ctx.restore();
    }
    // pinza: onda sobre Duna
    const rk = seg(t, T(10, 1) - 0.05, T(10, 1) + 0.5);
    if (rk > 0 && rk < 1) {
      const [x, y, w, h] = POSTERS[2];
      for (let i = 0; i < 2; i++) {
        const k = clamp(rk * 1.4 - i * 0.3);
        if (k <= 0) continue;
        ctx.strokeStyle = rgba("#ffffff", 0.8 * (1 - k));
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, 10 + k * 110, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // puntero
    const pa = window01(t, T(13) + 0.1, T(13) + 0.3, T(14) - 0.15, T(14));
    if (pa > 0) {
      const [px, py] = pointerAt(t);
      const pinch = window01(t, T(13, 3) - 0.15, T(13, 3), T(13, 3) + 0.2, T(13, 3) + 0.4);
      const r = lerp(17, 11, pinch);
      ctx.save();
      ctx.globalAlpha = pa;
      ctx.shadowColor = C.teal;
      ctx.shadowBlur = 14;
      ctx.fillStyle = rgba(C.teal, 0.15 + 0.85 * pinch);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      const pr = seg(t, T(13, 3), T(13, 3) + 0.45);
      if (pr > 0 && pr < 1) {
        ctx.strokeStyle = rgba(C.teal, 1 - pr);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(PAUSE_BTN[0], PAUSE_BTN[1], 14 + pr * 50, 0, Math.PI * 2);
        ctx.stroke();
      }
      // el video se pausa
      const pz =
        outBack(seg(t, T(13, 3) + 0.05, T(13, 3) + 0.35)) * (1 - seg(t, T(14) - 0.2, T(14)));
      if (pz > 0) {
        ctx.save();
        ctx.translate(500, 282);
        ctx.scale(pz, pz);
        ctx.fillStyle = "rgba(7,7,11,0.55)";
        ctx.beginPath();
        ctx.arc(0, 0, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-14, -18, 9, 36);
        ctx.fillRect(5, -18, 9, 36);
        ctx.restore();
      }
    }
    // dibujar en el aire
    const da = window01(t, T(14), T(14) + 0.3, T(15) - 0.1, T(15) + 0.1);
    if (da > 0) {
      ctx.save();
      ctx.globalAlpha = da;
      ctx.fillStyle = "rgba(7,7,11,0.62)";
      ctx.fillRect(0, 0, 1000, 563);
      const k = heartK(t);
      if (k > 0) {
        const path = new Path2D();
        const n = Math.max(2, Math.floor(160 * k));
        for (let i = 0; i <= n; i++) {
          const [x, y] = heartAt((i / n) * k);
          if (i === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
        }
        const g = ctx.createLinearGradient(HEART.x - 120, 0, HEART.x + 120, 0);
        g.addColorStop(0, C.teal);
        g.addColorStop(0.5, C.cyan);
        g.addColorStop(1, C.violet);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = g;
        ctx.shadowColor = C.cyan;
        ctx.shadowBlur = 18;
        ctx.lineWidth = 8;
        ctx.stroke(path);
        ctx.shadowBlur = 0;
        const [hx, hy] = heartAt(k);
        ctx.fillStyle = C.teal;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hx, hy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    // el botón «Gestos» de la tele
    const ga = window01(t, T(15, 0.6), T(15, 1), T(16) - 0.3, T(16));
    if (ga > 0) {
      const [x, y, w, h] = GESTOS_BTN;
      const pu = 0.5 + 0.5 * Math.sin((t - T(15)) * 8);
      ctx.save();
      ctx.globalAlpha = ga;
      ctx.shadowColor = C.teal;
      ctx.shadowBlur = 12 + pu * 10;
      ctx.strokeStyle = C.teal;
      ctx.lineWidth = 2.5;
      roundRect(x - 4, y - 4, w + 8, h + 8, (h + 8) / 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function voiceScreen(t) {
    const a = window01(t, T(28) + 0.3, T(28) + 0.5, T(28, 2.6), T(28, 2.9));
    if (a <= 0) return;
    const pu = 0.5 + 0.5 * Math.sin((t - T(28)) * 10);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.shadowColor = C.teal;
    ctx.shadowBlur = 12 + pu * 12;
    ctx.strokeStyle = C.teal;
    ctx.lineWidth = 2.5;
    roundRect(VOZ_BTN[0] - 27, VOZ_BTN[1] - 15, 54, 30, 15);
    ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------- 20–22 · el tramo claro
  const PILL_FS = 52 * U;
  function pillSize(s) {
    return [measureRuns([{ s, weight: 500, size: PILL_FS }]) + 210 * U, 148 * U];
  }
  function drawPill(s, cx, cy, t0, t, a = 1) {
    const k = seg(t, t0, t0 + 0.45);
    if (k <= 0 || a <= 0) return;
    const e = outBack(k);
    const [w, h] = pillSize(s);
    const ww = lerp(h, w, outQuint(seg(t, t0 + 0.05, t0 + 0.5)));
    const x = cx - ww / 2;
    const y = cy - h / 2;
    const swing = Math.sin((t - t0) * 3.2) * Math.exp(-(t - t0) * 2.2) * 0.06;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(cx, cy);
    ctx.rotate(swing);
    ctx.scale(e, e);
    ctx.translate(-cx, -cy);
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
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    roundRect(x + 2, y + 2, ww - 4, h - 4, h / 2);
    ctx.stroke();
    roundRect(x, y, ww, h, h / 2);
    ctx.clip();
    sparkle(
      x + 78 * U,
      cy,
      30 * U * outBack(seg(t, t0 + 0.15, t0 + 0.45)),
      "#ffffff",
      1,
      (t - t0) * 1.2,
    );
    textRuns(
      [{ s, weight: 500, size: PILL_FS, fill: "#ffffff" }],
      x + 134 * U,
      cy + 2,
      seg(t, t0 + 0.2, t0 + 0.75),
      {
        align: "left",
        stagger: 0.02,
        rise: 12,
        blur: 6,
      },
    );
    ctx.restore();
  }
  function bezier(p, k) {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = p;
    const u = 1 - k;
    return [
      u * u * u * x0 + 3 * u * u * k * x1 + 3 * u * k * k * x2 + k * k * k * x3,
      u * u * u * y0 + 3 * u * u * k * y1 + 3 * u * k * k * y2 + k * k * k * y3,
    ];
  }
  function thread(pts, k, a, dark = true) {
    if (k <= 0 || a <= 0) return;
    const head = outCubic(k);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = dark ? "rgba(60,70,100,0.45)" : rgba(C.cyan, 0.7);
    ctx.lineWidth = 2.5;
    if (!dark) {
      ctx.shadowColor = C.cyan;
      ctx.shadowBlur = 12;
    }
    ctx.beginPath();
    for (let j = 0; j <= 60; j++) {
      const [x, y] = bezier(pts, (j / 60) * head);
      if (j === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    const [sx, sy] = bezier(pts, 0);
    const [hx, hy] = bezier(pts, head);
    ctx.fillStyle = dark ? mix(C.violet, "#2a2a40", 0.2) : "#ffffff";
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.teal;
    ctx.beginPath();
    ctx.arc(hx, hy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const PAPER_P1 = { s: "Y cuando se juntan…", x: CX - 40 * U, y: CY - pick(200, 150) };
  const PAPER_P2 = { s: "Jugá en familia", x: CX + 20 * U, y: CY + pick(200, 150) };
  function drawPaper(t) {
    const t0 = T(20);
    const t1 = T(22);
    if (t < t0 - 0.5 || t > t1 + 0.7) return;
    const tv = screenRect(tvB, T(20) + 0.15);
    const [w2, h2] = pillSize(PAPER_P2.s);
    // el papel se cierra detrás de la segunda píldora antes de que se abra en la tele
    const close = inOutCubic(seg(t, T(21, 1.8), T(21, 3.1)));
    if (close <= 0) {
      // abrir: la pantalla de la tele (que viene hacia la cámara) se aclara y crece hasta ser la hoja
      const sr = screenRect(tvB, Math.min(t, T(20) + 0.15));
      const fill = seg(t, t0 - 0.45, t0 - 0.05);
      const grow = inOutCubic(seg(t, t0 - 0.12, t0 + 0.4));
      const r = lerpRect(sr, { x: -60, y: -60, w: W + 120, h: H + 120, r: 0 }, grow);
      ctx.save();
      ctx.globalAlpha = fill;
      ctx.fillStyle = mix("#bff7ec", C.paper, grow);
      roundRect(r.x, r.y, r.w, r.h, r.r);
      ctx.fill();
      ctx.restore();
    } else {
      const ox = lerp(tv.x + tv.w / 2, PAPER_P2.x, close);
      const oy = lerp(tv.y + tv.h / 2, PAPER_P2.y, close);
      const rad = lerp(Math.hypot(W, H), h2 * 0.4, close);
      if (close < 1) {
        ctx.save();
        ctx.fillStyle = C.paper;
        ctx.beginPath();
        ctx.arc(ox, oy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    const fadeP1 = 1 - seg(t, T(21, 1.4), T(21, 2.3));
    const [, h1] = pillSize(PAPER_P1.s);
    const pts = [
      PAPER_P1.x + 120 * U,
      PAPER_P1.y + h1 / 2,
      PAPER_P1.x + 520 * U,
      PAPER_P1.y + 200 * U,
      PAPER_P2.x - 440 * U,
      PAPER_P2.y - 260 * U,
      PAPER_P2.x - 60 * U,
      PAPER_P2.y - 74 * U,
    ];
    thread(pts, seg(t, T(21) - 0.6, T(21)), fadeP1);
    drawPill(PAPER_P1.s, PAPER_P1.x, PAPER_P1.y, T(20, 1), t, fadeP1);
    // la segunda píldora se abre en la pantalla de la tele
    const port = inOutCubic(seg(t, T(21, 3.0), t1 + 0.1));
    if (port <= 0) {
      drawPill(PAPER_P2.s, PAPER_P2.x, PAPER_P2.y, T(21), t);
      return;
    }
    const pill = { x: PAPER_P2.x - w2 / 2, y: PAPER_P2.y - h2 / 2, w: w2, h: h2, r: h2 / 2 };
    const r = lerpRect(pill, screenRect(tvS, T(22) + 0.3), port);
    const body = 1 - seg(port, 0.45, 0.9);
    if (body > 0) {
      ctx.save();
      ctx.globalAlpha = body;
      const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
      g.addColorStop(0, C.teal);
      g.addColorStop(0.6, C.cyan);
      g.addColorStop(1, mix(C.cyan, C.violet, 0.55));
      ctx.fillStyle = g;
      roundRect(r.x, r.y, r.w, r.h, r.r);
      ctx.fill();
      ctx.restore();
      textRuns(
        [{ s: PAPER_P2.s, weight: 500, size: PILL_FS, fill: "#ffffff" }],
        r.x + r.w / 2,
        r.y + r.h / 2,
        1,
        { alpha: 1 - seg(port, 0, 0.25) },
      );
    }
    portalFrame(r, seg(port, 0.2, 0.5) * (1 - seg(t, t1 + 0.2, t1 + 0.6)));
  }

  // ---------------------------------------------------------------- 28 · voz
  function drawVoice(t) {
    const t0 = T(28);
    const t1 = T(29);
    if (t < t0 || t > t1) return;
    const a = seg(t, t0 + 0.25, t0 + 0.5) * (1 - seg(t, t1 - 0.2, t1));
    const cx = pick(CX, 1560);
    const y = pick(1480, 520);
    const n = pick(25, 19);
    const step = 25 * U;
    ctx.save();
    ctx.globalAlpha = a;
    const listen = 1 - seg(t, T(28, 2.4), T(28, 3));
    for (let i = 0; i < n; i++) {
      const x = cx - ((n - 1) / 2) * step + i * step;
      const amp =
        (0.15 +
          0.85 * listen * Math.abs(Math.sin((t - t0) * 9 + i * 0.7) * Math.sin(i * 0.4 + 1))) *
        70 *
        U;
      const g = ctx.createLinearGradient(0, y - amp, 0, y + amp);
      g.addColorStop(0, C.teal);
      g.addColorStop(1, C.violet);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x - 6 * U, y - amp, 12 * U, amp * 2, 6 * U);
      ctx.fill();
    }
    ctx.restore();
    textRuns(
      [{ s: "«Poné Duna»", weight: 500, size: 60 * U, fill: C.ink }],
      cx,
      y + 150 * U,
      seg(t, t0 + 0.4, t0 + 1.0),
      { alpha: a },
    );
  }

  // ---------------------------------------------------------------- 29 · «Todo conectado.»
  function drawConnected(t) {
    const t0 = T(29);
    if (t < t0 - 0.3 || t > T(30) + 0.6) return;
    const w = 640 * U;
    const h = 140 * U;
    const cy = pick(560, 175);
    const exit = seg(t, T(30), T(30) + 0.45);
    const x0 = CX - w / 2;
    const y0 = cy - h / 2;
    const r = h / 2;
    const straight = w - h;
    const per = 2 * straight + 2 * Math.PI * r;
    const lead = outCubic(seg(t, t0 - 0.3, t0 + 0.05));
    const draw = inOutCubic(seg(t, t0, T(29, 2)));
    if (draw <= 0) {
      const sx = lerp(-40, x0, lead);
      ctx.save();
      ctx.strokeStyle = rgba("#ffffff", 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.max(0, sx - 300), cy);
      ctx.lineTo(sx, cy);
      ctx.stroke();
      ctx.restore();
      glowDot(sx, cy, 8, C.cyan, seg(t, t0 - 0.3, t0 - 0.2));
      return;
    }
    const path = new Path2D();
    path.moveTo(x0, cy);
    path.arc(x0 + r, cy, r, Math.PI, Math.PI * 1.5);
    path.lineTo(x0 + r + straight, y0);
    path.arc(x0 + r + straight, cy, r, -Math.PI / 2, Math.PI / 2);
    path.lineTo(x0 + r, y0 + h);
    path.arc(x0 + r, cy, r, Math.PI / 2, Math.PI);
    ctx.save();
    ctx.globalAlpha = 1 - exit;
    ctx.filter = exit > 0 ? `blur(${(exit * 16).toFixed(1)}px)` : "none";
    ctx.setLineDash([per * draw, per]);
    ctx.lineCap = "round";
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
    textRuns(
      [{ s: "Todo conectado.", weight: 400, size: 60 * U, fill: C.ink }],
      CX,
      cy + 2,
      seg(t, T(29, 1), T(29, 2.4)),
      { alpha: 1 - exit },
    );
    // hilos de luz de la píldora a cada pantalla
    [tvG, laptopG, phoneG].forEach((d, i) => {
      const sr = screenRect(d, t);
      const tx = sr.x + sr.w / 2;
      const ty = sr.y + (V ? 0 : 0);
      const sx = CX + (i === 0 ? 0 : (tx < CX ? -1 : 1) * w * 0.3);
      const sy = cy + h / 2;
      const pts = [sx, sy, sx, sy + 120 * U, tx, ty - 140 * U, tx, ty];
      thread(
        pts,
        seg(t, T(29, 1.5) + i * 0.08, T(29, 3) + i * 0.08),
        1 - seg(t, T(30) - 0.1, T(30) + 0.2),
        false,
      );
    });
  }

  // ---------------------------------------------------------------- 32– · el logo sobre su grilla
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
    scale: pick(1.18, 1.4),
  };
  LOGO.x = (W - 702 * LOGO.scale) / 2;
  LOGO.y = CY - 70 * LOGO.scale - pick(40, 70);
  const strokeOrder = [
    ...LOGO.flow.paths.map((d) => ({ d, w: LOGO.flow.stroke, aura: false })),
    ...LOGO.aura.paths.map((d) => ({ d, w: LOGO.aura.stroke, aura: true })),
  ];
  const LOGO_LAYER = document.createElement("canvas");
  LOGO_LAYER.width = W;
  LOGO_LAYER.height = H;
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
    const total = strokeOrder.reduce((a, s) => a + s.len, 0);
    let acc = 0;
    for (const s of strokeOrder) {
      s.a = acc / total;
      acc += s.len;
      s.b = acc / total;
    }
  }
  /** La canción vuelve en T(34): ahí el logo toma peso y color. */
  // ---------------------------------------------------------------- 34 · el golpe del logo
  /** Temblor corto del golpe: dos senos que se apagan. */
  function shake(t) {
    const k = t - T(34);
    if (k < 0 || k > 0.5) return [0, 0];
    const a = 14 * U * Math.exp(-k * 9);
    return [Math.sin(k * 97) * a, Math.cos(k * 71) * a * 0.7];
  }
  const SPARKS = Array.from({ length: 90 }, (_, i) => {
    const h = (n) => {
      const v = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    return {
      ang: h(1) * Math.PI * 2,
      speed: 0.25 + h(2) * 0.75,
      size: 2 + h(3) * 5,
      tw: h(4) * 6,
      col: h(5) < 0.5 ? C.teal : h(5) < 0.8 ? C.violet : "#ffffff",
      lift: 20 + h(6) * 60,
    };
  });
  function star(x, y, r, col, a) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = rgba(col, a);
    ctx.beginPath();
    ctx.moveTo(x, y - r * 2.4);
    ctx.quadraticCurveTo(x, y, x + r * 2.4, y);
    ctx.quadraticCurveTo(x, y, x, y + r * 2.4);
    ctx.quadraticCurveTo(x, y, x - r * 2.4, y);
    ctx.quadraticCurveTo(x, y, x, y - r * 2.4);
    ctx.fill();
    ctx.restore();
    glowDot(x, y, r * 0.5, col, a * 0.8, r * 2);
  }
  /** Detrás del logo: los dos polos del principio vuelven en espiral, rayos y aurora. */
  function drawEpicBack(t) {
    const hit = T(34);
    if (t < T(33) - 0.2) return;
    const fadeAll = 1 - seg(t, DURATION - 1.0, DURATION - 0.1);
    const big = Math.max(W, H);
    const lx = CX;
    const ly = LOGO.y + 70 * LOGO.scale;
    // antes del golpe: los dos polos giran hacia el centro
    const pre = seg(t, T(33) - 0.2, hit);
    if (t < hit + 0.3) {
      const k = Math.pow(pre, 1.6);
      const out = 1 - seg(t, hit, hit + 0.3);
      for (const [i, col] of [
        [0, C.teal],
        [1, C.violet],
      ]) {
        const ang = Math.PI * 0.75 + i * Math.PI + k * Math.PI * 2.2;
        const rad = big * 0.62 * (1 - k);
        bloom(
          lx + Math.cos(ang) * rad,
          ly + Math.sin(ang) * rad * pick(1.2, 0.7),
          big * lerp(0.55, 0.22, k),
          col,
          0.55 * seg(pre, 0, 0.3) * out,
        );
      }
    }
    if (t < hit) return;
    const age = t - hit;
    const burst = Math.exp(-age * 2.2);
    // base oscura para que el aviso de abajo se lea sobre los rieles
    const vb = ctx.createLinearGradient(0, H - pick(420, 260), 0, H);
    vb.addColorStop(0, "rgba(7,7,11,0)");
    vb.addColorStop(0.6, "rgba(7,7,11,0.75)");
    vb.addColorStop(1, "rgba(7,7,11,0.9)");
    ctx.fillStyle = vb;
    ctx.fillRect(0, H - pick(420, 260), W, pick(420, 260));
    const hold = (0.5 + 0.5 * burst) * fadeAll;
    const beat = Math.exp(-((barAt(t) * 4) % 1) * 5);
    // aurora: aguamarina a la izquierda, violeta a la derecha, respirando
    const sway = Math.sin(age * 1.3) * W * 0.05;
    bloom(lx - W * 0.22 + sway, ly - H * 0.04, big * 0.5, C.teal, (0.28 + 0.4 * burst) * fadeAll);
    bloom(lx + W * 0.22 - sway, ly + H * 0.04, big * 0.5, C.violet, (0.3 + 0.4 * burst) * fadeAll);
    // rayos que giran detrás del logo
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(lx, ly);
    ctx.rotate(age * 0.18);
    const n = 16;
    const len = big * lerp(0.35, 0.8, outExpo(seg(age, 0, 0.6)));
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const wdt = (i % 2 ? 0.05 : 0.09) + 0.02 * Math.sin(age * 2 + i);
      const col = i % 2 ? C.violet : C.teal;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
      g.addColorStop(0, rgba(col, 0));
      g.addColorStop(0.12, rgba(col, (0.22 + 0.08 * beat) * hold));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, len, a0 - wdt, a0 + wdt);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  /** Delante: onda de choque, chispas y su brillo. */
  function drawEpicFront(t) {
    const hit = T(34);
    if (t < hit) return;
    const age = t - hit;
    const fadeAll = 1 - seg(t, DURATION - 1.0, DURATION - 0.1);
    const big = Math.max(W, H);
    const lx = CX;
    const ly = LOGO.y + 70 * LOGO.scale;
    for (const [d, col, wdt] of [
      [0, C.cyan, 34],
      [0.12, C.violet, 18],
      [0.26, "#ffffff", 8],
    ]) {
      const k = seg(age, d, d + 1.1);
      if (k <= 0 || k >= 1) continue;
      const r = outCubic(k) * big * 0.75;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = rgba(col, 0.55 * (1 - k));
      ctx.lineWidth = wdt * U * (1 - k) + 1;
      ctx.shadowColor = col;
      ctx.shadowBlur = 40;
      ctx.beginPath();
      ctx.ellipse(lx, ly, r, r * pick(1, 0.8), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of SPARKS) {
      const fly = outExpo(seg(age, 0, 1.6));
      const r = big * 0.45 * p.speed * fly;
      const x = lx + Math.cos(p.ang) * r;
      const y = ly + Math.sin(p.ang) * r * pick(1.3, 0.75) - p.lift * age;
      const tw = 0.55 + 0.45 * Math.sin(age * 7 + p.tw);
      const a = tw * (1 - seg(age, 1.2 + p.speed, 3.2 + p.speed * 2)) * fadeAll;
      star(x, y, p.size * U * (1 - 0.4 * fly), p.col, a);
    }
  }

  function drawLogo(t) {
    const hit = T(34);
    const t0 = T(32) + 0.35;
    if (t < t0 - 0.5) return;
    const s = LOGO.scale;
    const X = (v) => LOGO.x + v * s;
    const Y = (v) => LOGO.y + v * s;
    const gridIn = seg(t, t0, t0 + 0.5);
    const guidesOut = seg(t, hit + 0.5, hit + 1.2);
    const fadeAll = seg(t, DURATION - 1.0, DURATION - 0.1);
    const hold = seg(t, hit, DURATION);
    const beatGlow = t > hit ? Math.exp(-((barAt(t) * 4) % 1) * 5) : 0;
    ctx.save();
    const [shx, shy] = shake(t);
    const punch = t > hit ? 1 + 0.12 * Math.exp(-(t - hit) * 6) : 1;
    ctx.translate(CX + shx, CY + shy);
    ctx.scale((1 + 0.04 * hold) * punch, (1 + 0.04 * hold) * punch);
    ctx.translate(-CX, -CY);
    glowDot(
      CX,
      CY,
      8,
      C.cyan,
      seg(t, t0 - 0.5, t0) * (1 - seg(t, t0 + 0.1, t0 + 0.45)),
      lerp(7, 16, gridIn),
    );
    ctx.save();
    ctx.globalAlpha = 0.24 * gridIn * (1 - guidesOut * 0.7) * (1 - fadeAll);
    ctx.fillStyle = "#ffffff";
    const reach = lerp(0, Math.hypot(W, H) * 0.75, outCubic(gridIn));
    for (let y = 24; y < H; y += 40) {
      for (let x = 20; x < W; x += 40) {
        if (Math.hypot(x - CX, y - CY) > reach) continue;
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
    ctx.restore();
    const guideA = 0.5 * (1 - guidesOut) * (1 - fadeAll);
    ctx.save();
    ctx.strokeStyle = rgba(C.cyan, guideA);
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 8]);
    const hk = outCubic(seg(t, t0 + 0.1, t0 + 0.6));
    for (const gy of [21, 54, 85, 116]) {
      ctx.beginPath();
      ctx.moveTo(CX - (W / 2) * hk, Y(gy));
      ctx.lineTo(CX + (W / 2) * hk, Y(gy));
      ctx.stroke();
    }
    const vk = outCubic(seg(t, t0 + 0.2, t0 + 0.75));
    const vh = pick(420, 330);
    for (const gx of [33, 85, 147, 261, 396, 427, 490, 554, 650, 681]) {
      ctx.beginPath();
      ctx.moveTo(X(gx), CY - vh * vk);
      ctx.lineTo(X(gx), CY + vh * vk);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    [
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
    ].forEach(([cx, cy, r], i) => {
      const k = outCubic(seg(t, t0 + 0.25 + i * 0.04, t0 + 0.75 + i * 0.04));
      if (k <= 0) return;
      ctx.strokeStyle = rgba(i >= 7 ? C.violet : "#ffffff", guideA * 0.85);
      ctx.beginPath();
      ctx.arc(X(cx), Y(cy), r * s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      ctx.stroke();
    });
    ctx.restore();

    const pen = inOutCubic(seg(t, t0 + 0.55, hit));
    const weight = outCubic(seg(t, hit, hit + 0.45));
    const main = ctx;
    const lctx = LOGO_LAYER.getContext("2d");
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalAlpha = 1;
    lctx.globalCompositeOperation = "source-over";
    lctx.clearRect(0, 0, W, H);
    ctx = lctx;
    const aGrad = auraGradient(355, 692, 85);
    ctx.save();
    ctx.translate(LOGO.x, LOGO.y);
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
    const play = outBack(seg(t, hit + 0.15, hit + 0.5));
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
    const sweep = seg(t, hit + 0.9, hit + 1.5);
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
    bloom(X(396), Y(85), 520 * U, C.teal, (0.22 + 0.1 * beatGlow) * weight * (1 - fadeAll));
    ctx.restore();

    const tagY = Y(140) + pick(110, 80);
    const ts = pick(48, 44);
    const w0 = measureRuns([{ s: "Streaming con ", weight: 400, size: ts }]);
    const w1 = measureRuns([{ s: "aura", weight: 600, size: ts }]);
    const tx0 = CX - (w0 + w1) / 2;
    textRuns(
      [
        { s: "Streaming con ", weight: 400, size: ts, fill: C.ink },
        { s: "aura", weight: 600, size: ts, fill: () => auraGradient(tx0 + w0, tx0 + w0 + w1) },
      ],
      CX,
      tagY,
      seg(t, hit + 0.55, hit + 1.15),
      { alpha: 1 - fadeAll, stagger: 0.03 },
    );
    textRuns(
      [{ s: "MOBILE · DESKTOP · TV", weight: 500, size: pick(28, 24), fill: C.ink2, ls: 12 }],
      CX,
      tagY + pick(80, 64),
      seg(t, hit + 0.85, hit + 1.35),
      { alpha: 1 - fadeAll, stagger: 0.02 },
    );
    textRuns(
      [
        {
          s: "Prototipo de diseño no oficial, sin relación con Flow ni con sus dueños.",
          weight: 400,
          size: pick(26, 22),
          fill: rgba(C.ink2, 0.75),
          family: "Inter",
        },
      ],
      CX,
      H - pick(150, 84),
      seg(t, hit + 0.7, hit + 1.1),
      { alpha: 1 - fadeAll, stagger: 0.004, blur: 4 },
    );
    textRuns(
      [
        {
          s: "Datos e imágenes de TMDB. Capturas reales de la app.",
          weight: 400,
          size: pick(22, 19),
          fill: rgba(C.ink2, 0.6),
          family: "Inter",
        },
      ],
      CX,
      H - pick(110, 52),
      seg(t, hit + 0.8, hit + 1.2),
      { alpha: 1 - fadeAll, stagger: 0.004, blur: 4 },
    );
  }

  // ---------------------------------------------------------------- destellos de corte
  function drawFlashes(t) {
    for (const [tt, strength] of [
      [T(0, 1), 0.12],
      [T(8), 0.7],
      [T(22), 0.7],
      [T(34), 0.55],
    ]) {
      const k = window01(t, tt - 0.08, tt, tt, tt + 0.35);
      if (k > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = rgba("#d9fff6", strength * k);
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }
  }

  // ---------------------------------------------------------------- cuadro
  const grain = [];
  for (let k = 0; k < 6; k++) {
    const c = document.createElement("canvas");
    c.width = W / 2;
    c.height = H / 2;
    const g = c.getContext("2d");
    const img = g.createImageData(c.width, c.height);
    const rr = rng(1000 + k);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(rr() * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grain.push(c);
  }

  async function renderFrame(t) {
    drawFrame(t);
    // los cuadros de los clips llegan después: se espera a que estén pintables
    while (pendingDecodes.length) await pendingDecodes.shift();
  }
  function drawFrame(t) {
    drawBg(t);
    // cámara: un golpe de escala en cada negra de los drops
    const pu = pulse(t);
    const c = camAt(t);
    const S = FRAME.s * c.zoom;
    world.style.transform = `translate(${(-S * c.x).toFixed(1)}px,${(FRAME.dy - S * c.y).toFixed(1)}px) scale(${(S * (1 + pu * 0.012)).toFixed(4)})`;
    for (const d of DEVICES) updateDevice(d, t);

    ctx = fgx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.restore();
    // velo arriba para que los titulares lean sobre cualquier equipo
    const vh = pick(780, 300);
    const veil = ctx.createLinearGradient(0, 0, 0, vh);
    veil.addColorStop(0, "rgba(7,7,11,0.85)");
    veil.addColorStop(0.7, "rgba(7,7,11,0.35)");
    veil.addColorStop(1, "rgba(7,7,11,0)");
    ctx.fillStyle = veil;
    ctx.globalAlpha = seg(t, T(3) - 0.3, T(3)) * (1 - seg(t, T(32) - 0.2, T(32)));
    ctx.fillRect(0, 0, W, vh);
    ctx.globalAlpha = 1;
    drawOpening(t);
    drawRing(t);
    drawCard(t);
    drawDots(t);
    drawHands(t);
    drawPip(t);
    drawPaper(t);
    drawVoice(t);
    drawConnected(t);
    drawGarabato(t);
    drawSenas(t);
    drawTitles(t);
    drawEpicBack(t);
    drawLogo(t);
    drawEpicFront(t);
    drawFlashes(t);
    // viñeta y grano
    ctx.save();
    const big = Math.max(W, H);
    const v = ctx.createRadialGradient(CX, CY, big * 0.27, CX, CY, big * 0.68);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.04;
    ctx.globalCompositeOperation = "overlay";
    ctx.drawImage(grain[Math.floor(t * FPS) % grain.length], 0, 0, W, H);
    ctx.restore();
  }

  // ---------------------------------------------------------------- arranque
  for (const d of DEVICES) buildDevice(d);
  window.FILM = { W, H, FPS, DURATION, FMT };
  window.renderFrame = renderFrame;
  window.filmReady = (async () => {
    await Promise.all(
      [300, 400, 500, 600, 700]
        .map((w) => document.fonts.load(font(w, 40)))
        .concat(document.fonts.load(font(400, 24, "Inter"))),
    );
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((img) =>
        img.complete
          ? img.decode().catch(() => {})
          : new Promise((r) => (img.onload = img.onerror = r)),
      ),
    );
    CLIP_INDEX = await fetch(CLIPS + "index.json")
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
    buildLogo();
    return true;
  })();

  const q = new URLSearchParams(location.search);
  if (q.has("play") || q.has("t")) {
    document.body.classList.add("preview");
    window.filmReady.then(() => {
      if (q.has("t")) {
        renderFrame(parseFloat(q.get("t")));
        return;
      }
      const audio = new Audio("out/flow-aura-trailer.wav");
      let start = null;
      let paused = true;
      let now0 = 0;
      const loop = (now) => {
        if (!paused) {
          now0 = (now - start) / 1000;
          if (now0 > DURATION) {
            now0 = 0;
            start = now;
            audio.currentTime = 0;
          }
        }
        renderFrame(now0);
        requestAnimationFrame(loop);
      };
      addEventListener("keydown", (e) => {
        if (e.code !== "Space") return;
        paused = !paused;
        if (!paused) {
          start = performance.now() - now0 * 1000;
          audio.currentTime = now0;
          audio.play().catch(() => {});
        } else audio.pause();
      });
      requestAnimationFrame(loop);
    });
  }
})();
