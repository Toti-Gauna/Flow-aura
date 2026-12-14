/**
 * La grabadora de los tráilers: abre la app real (el sitio estático de `pnpm build:pages`) en
 * Chromium con Playwright y graba clips de 30 fps con marcas de tiempo.
 *
 * Dos modos de captura:
 *
 * - `screencast` (rápido): los cuadros que pinta Chromium por CDP (`Page.startScreencast`).
 *   Sirve para la interfaz 2D y para las escenas con varias pantallas a la vez.
 * - `fotos` (lento, nítido): capturas una atrás de otra (CDP `Page.captureScreenshot`) a la
 *   densidad de píxeles del equipo. Como cada foto tarda, se graba en cámara lenta (`ritmo` bajo) y
 *   después se acelera.
 *
 * Cámara lenta: con `ritmo` < 1 la página corre más despacio. Se escalan los relojes de JS
 * (`performance.now`, `Date`), `requestAnimationFrame`, `setTimeout` / `setInterval`, las
 * animaciones CSS y Web Animations (CDP `Animation.setPlaybackRate`) y los videos
 * (`playbackRate`). El tiempo del clip es el "tiempo virtual" de la página: lo que dura en
 * la app, no lo que tardó la captura. Todo se conforma a 30 fps con ffmpeg.
 *
 * Cada clip escribe `<nombre>.mp4` y `<nombre>.json` (duración, tamaño, modo, ritmo y las
 * marcas que el guion pone con `marca()`; las escenas de Remotion se sincronizan con ellas).
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const aqui = dirname(fileURLToPath(import.meta.url));

/** Playwright: el del sistema (con sus navegadores instalados) o el del repo. */
function cargarPlaywright() {
  for (const nombre of ["playwright", "@playwright/test"]) {
    try {
      return require(nombre);
    } catch {
      // Probá el siguiente.
    }
  }
  throw new Error("No encuentro Playwright: instalalo o corré desde la raíz del repo.");
}

export const { chromium } = cargarPlaywright();

/** Dónde se sirve la app (`PORT=6300 BASE_PATH="" node scripts/serve-out.mjs`). */
export const BASE = (process.env.TRAILER_URL ?? "http://localhost:6300").replace(/\/$/, "");
export const FOOTAGE = join(aqui, "../remotion/public/footage");
export const FPS = 30;
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";

/** Ventana de cada equipo: el tamaño CSS y la densidad dan cuadros de 1920×1080 (o 780×1688). */
export const EQUIPOS = {
  desktop: { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 4 / 3 },
  tv: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
  /** Juegos 3D: la compu a 1280×720 (WebGL por software; Remotion lo escala). */
  juego: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  mobile: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
};

/** Estilos que se inyectan al grabar (la app no se toca). */
const CSS_BASE = `
  /* Botones flotantes de Voz y Gestos: ensucian el cuadro. */
  [data-voice-toggle], div[data-gesture-ui] > button[aria-pressed] { visibility: hidden !important; }
  /* El link con la dirección local de la sala (localhost) no va en un tráiler. */
  .trailer-oculto { visibility: hidden !important; }
  /* La cápsula de navegación condensada (68rem) parte "En vivo" y "Mi Lista" en dos líneas a
     1440 px: para el tráiler se condensa un poco menos. */
  header [data-scrolled="true"] { max-width: 86rem !important; }
  header nav a, header nav button { white-space: nowrap; }
  ::-webkit-scrollbar { display: none; }
  html { scrollbar-width: none; }
  /* El cursor del sistema no se ve en las capturas, pero por las dudas. */
  * { caret-color: transparent; }
`;

/** Se corre en la página antes que la app: plataforma fija, sin intro, reloj en cámara lenta. */
function prepararPagina({ ritmo, equipo, css, voz }) {
  try {
    localStorage.setItem("flow-aura:intro", "off");
    localStorage.setItem("flow-aura:locale", "es");
    localStorage.setItem("flow-aura:sound", "off");
  } catch {
    // Sin almacenamiento: sigue igual.
  }

  // La plataforma forzada no se pierde al hidratar el sitio estático.
  const fijar = () => {
    const root = document.documentElement;
    if (root && root.dataset.device !== equipo) root.dataset.device = equipo;
  };
  new MutationObserver(fijar).observe(document, {
    attributes: true,
    subtree: true,
    childList: true,
    attributeFilter: ["data-device"],
  });

  const ponerCss = () => {
    if (document.getElementById("trailer-css")) return;
    const style = document.createElement("style");
    style.id = "trailer-css";
    style.textContent = css;
    (document.head ?? document.documentElement).appendChild(style);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ponerCss);
  else ponerCss();

  // Reconocimiento de voz de mentira (el mismo truco que los tests e2e): el guion "dice".
  if (voz) {
    const estado = { activa: null, resultados: [] };
    class Reconocimiento {
      lang = "";
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onstart = null;
      onresult = null;
      onerror = null;
      onend = null;
      start() {
        estado.activa = this;
        estado.resultados = [];
        setTimeout(() => this.onstart?.(), 0);
      }
      stop() {
        this.abort();
      }
      abort() {
        if (estado.activa === this) estado.activa = null;
        setTimeout(() => this.onend?.(), 0);
      }
    }
    window.SpeechRecognition = undefined;
    window.webkitSpeechRecognition = Reconocimiento;
    window.__trailerVoz = {
      escuchando: () => estado.activa !== null,
      decir(texto, final) {
        const activa = estado.activa;
        if (!activa) return false;
        const ultimo = estado.resultados[estado.resultados.length - 1];
        const i =
          ultimo && !ultimo.isFinal ? estado.resultados.length - 1 : estado.resultados.length;
        estado.resultados[i] = Object.assign([{ transcript: texto, confidence: 0.9 }], {
          isFinal: final,
        });
        activa.onresult?.({ resultIndex: i, results: estado.resultados });
        return true;
      },
    };
  }

  if (ritmo === 1) return;
  // Cámara lenta: todos los relojes de la página avanzan a `ritmo` del real.
  const perfNow = performance.now.bind(performance);
  const p0 = perfNow();
  const virtual = () => p0 + (perfNow() - p0) * ritmo;
  performance.now = virtual;
  const RealDate = Date;
  const d0 = RealDate.now();
  const ahora = () => d0 + (virtual() - p0);
  class DateLenta extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(ahora());
      else super(...args);
    }
    static now() {
      return Math.floor(ahora());
    }
  }
  window.Date = DateLenta;
  // El sello de tiempo de rAF ya viene frenado por CDP (Animation.setPlaybackRate frena el
  // reloj de animación del documento): se le pasa el reloj virtual, igual que performance.now.
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf(() => cb(virtual()));
  const st = window.setTimeout.bind(window);
  const si = window.setInterval.bind(window);
  window.setTimeout = (fn, ms = 0, ...a) => st(fn, Math.max(0, ms) / ritmo, ...a);
  window.setInterval = (fn, ms = 0, ...a) => si(fn, Math.max(1, ms) / ritmo, ...a);
  // Los videos y audios también van más despacio.
  const lento = (media) => {
    if (!media.__trailerLento) {
      media.__trailerLento = true;
      const desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "playbackRate");
      Object.defineProperty(media, "playbackRate", {
        get() {
          return desc.get.call(this) / ritmo;
        },
        set(v) {
          desc.set.call(this, v * ritmo);
        },
      });
      media.playbackRate = 1;
    }
  };
  document.addEventListener(
    "play",
    (e) => e.target instanceof HTMLMediaElement && lento(e.target),
    true,
  );
  document.addEventListener(
    "loadedmetadata",
    (e) => e.target instanceof HTMLMediaElement && lento(e.target),
    true,
  );
}

/** Chromium sin GPU: WebGL por software. */
export async function abrirNavegador({ camara } = {}) {
  const args = [
    "--use-gl=swiftshader",
    "--enable-unsafe-swiftshader",
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--autoplay-policy=no-user-gesture-required",
    "--hide-scrollbars",
  ];
  if (camara) args.push(`--use-file-for-fake-video-capture=${camara}`);
  return chromium.launch({ args });
}

/**
 * Una pestaña de la app en un equipo (`desktop`, `tv`, `mobile`) y a un ritmo. Devuelve la
 * página y `espera(ms)`, que espera en tiempo de la app (ms / ritmo de tiempo real).
 */
export async function nuevaPagina(
  navegador,
  { equipo = "desktop", ritmo = 1, css = "", voz = false, estado, escala } = {},
) {
  const contexto = await navegador.newContext({
    storageState: estado,
    ...EQUIPOS[equipo],
    ...(escala ? { deviceScaleFactor: escala } : {}),
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    colorScheme: "dark",
    reducedMotion: "no-preference",
    permissions: ["camera", "microphone"],
  });
  const plataforma = equipo === "juego" ? "desktop" : equipo;
  await contexto.addInitScript(prepararPagina, {
    ritmo,
    equipo: plataforma,
    css: CSS_BASE + css,
    voz,
  });
  // Los tráilers y streams de demo vienen de internet (y alguno trae créditos de terceros):
  // al grabar no se cargan. El reproductor usa el stream de prueba local (ver grabar.mjs).
  await contexto.route(/\.(mp4|m3u8|mpd|webm|m4s)(\?|$)/, (route) => route.abort());
  const page = await contexto.newPage();
  page.on("pageerror", (error) => console.warn(`  [página] ${error.message.slice(0, 160)}`));
  const cdp = await contexto.newCDPSession(page);
  await cdp.send("Animation.enable");
  const aplicarRitmo = () =>
    cdp.send("Animation.setPlaybackRate", { playbackRate: ritmo }).catch(() => {});
  await aplicarRitmo();
  page.on("framenavigated", (frame) => frame === page.mainFrame() && void aplicarRitmo());
  return {
    page,
    contexto,
    cdp,
    ritmo,
    equipo,
    escala: escala ?? EQUIPOS[equipo].deviceScaleFactor,
    espera: (ms) => page.waitForTimeout(ms / ritmo),
  };
}

/** Abre una ruta de la app y espera a que hidrate. */
export async function ir(pestana, ruta, { quieto = 1200 } = {}) {
  const { page } = pestana;
  await page.goto(BASE + ruta, { waitUntil: "load" });
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true", null, {
    timeout: 60_000,
  });
  await page.evaluate(() => document.fonts.ready);
  if (quieto) await pestana.espera(quieto);
}

/** Mueve el mouse de a poco (en tiempo de la app), como una mano. */
export async function moverMouse(pestana, desde, hasta, ms = 600) {
  const pasos = Math.max(4, Math.round(ms / 40));
  for (let i = 0; i <= pasos; i++) {
    const t = i / pasos;
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await pestana.page.mouse.move(
      desde.x + (hasta.x - desde.x) * e,
      desde.y + (hasta.y - desde.y) * e,
    );
    await pestana.espera(ms / pasos);
  }
}

/** Centro de un elemento en coordenadas CSS. */
export async function centro(locator) {
  const caja = await locator.boundingBox();
  if (!caja) throw new Error("El elemento no se ve");
  return { x: caja.x + caja.width / 2, y: caja.y + caja.height / 2 };
}

/** Graba una pestaña. `marca(nombre)` anota el segundo del clip en que pasa algo. */
export class Grabadora {
  constructor(pestana, nombre, { modo = "screencast", calidad = 92, recorte } = {}) {
    this.pestana = pestana;
    /** Solo en modo fotos: un rectángulo (px CSS) de la página, a la densidad del equipo. */
    this.recorte = recorte;
    this.nombre = nombre;
    this.modo = modo;
    this.calidad = calidad;
    this.cuadros = [];
    this.marcas = {};
    this.activa = false;
  }

  /** Tiempo del clip (en tiempo de la app) desde que arrancó la grabación. */
  ahora() {
    return ((performance.now() - this.t0) / 1000) * this.pestana.ritmo;
  }

  marca(nombre) {
    this.marcas[nombre] = Number(this.ahora().toFixed(3));
    console.log(`  · ${this.nombre}: ${nombre} @ ${this.marcas[nombre].toFixed(2)} s`);
  }

  async empezar() {
    const { page, cdp, ritmo } = this.pestana;
    this.activa = true;
    // Un cuadro de arranque: el screencast solo manda cuando algo se repinta.
    const primero = await this.foto();
    this.t0 = performance.now();
    this.t0Pared = Date.now() / 1000;
    this.cuadros.push({ t: 0, jpeg: primero });
    if (this.modo === "screencast") {
      const { width, height } = page.viewportSize();
      const escala = (await page.evaluate(() => window.devicePixelRatio)) || 1;
      this.oyente = async ({ data, sessionId, metadata }) => {
        cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
        if (!this.activa) return;
        // `metadata.timestamp`: reloj de pared (segundos) de cuando Chromium pintó el cuadro.
        const t = metadata?.timestamp ? (metadata.timestamp - this.t0Pared) * ritmo : this.ahora();
        this.cuadros.push({ t, jpeg: Buffer.from(data, "base64") });
      };
      cdp.on("Page.screencastFrame", this.oyente);
      await cdp.send("Page.startScreencast", {
        format: "jpeg",
        quality: this.calidad,
        maxWidth: Math.round(width * escala),
        maxHeight: Math.round(height * escala),
        everyNthFrame: 1,
      });
    } else {
      this.bucle = (async () => {
        while (this.activa) {
          const antes = this.ahora();
          // CDP directo: 4 o 5 veces más rápido que page.screenshot, a la densidad del equipo.
          const jpeg = await this.foto().catch(() => null);
          if (!jpeg || !this.activa) continue;
          // La foto muestra la página entre el pedido y la respuesta: se toma la mitad.
          this.cuadros.push({ t: (antes + this.ahora()) / 2, jpeg });
        }
      })();
    }
  }

  /** Una captura por CDP (JPEG, a la densidad del equipo, entera o el recorte). */
  async foto() {
    const pedido = { format: "jpeg", quality: this.calidad };
    if (this.recorte) pedido.clip = { ...this.recorte, scale: this.pestana.escala };
    const { data } = await this.pestana.cdp.send("Page.captureScreenshot", pedido);
    return Buffer.from(data, "base64");
  }

  async terminar() {
    await this.detener();
    return this.guardar();
  }

  async detener() {
    this.duracion = this.ahora();
    this.activa = false;
    if (this.modo === "screencast") {
      await this.pestana.cdp.send("Page.stopScreencast").catch(() => {});
      this.pestana.cdp.off("Page.screencastFrame", this.oyente);
    } else {
      await this.bucle;
    }
  }

  /** Conforma a 30 fps (cada cuadro de salida toma la última captura anterior) y codifica. */
  async guardar() {
    mkdirSync(FOOTAGE, { recursive: true });
    const cuadros = this.cuadros.sort((a, b) => a.t - b.t);
    const total = Math.max(1, Math.round(this.duracion * FPS));
    const archivo = join(FOOTAGE, `${this.nombre}.mp4`);
    const ffmpeg = spawn(
      FFMPEG,
      [
        "-y",
        "-loglevel",
        "error",
        "-f",
        "image2pipe",
        "-framerate",
        String(FPS),
        "-c:v",
        "mjpeg",
        "-i",
        "-",
        "-vf",
        "scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos,format=yuv420p",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "16",
        "-r",
        String(FPS),
        "-movflags",
        "+faststart",
        archivo,
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const fin = new Promise((ok, mal) =>
      ffmpeg.on("close", (code) =>
        code === 0 ? ok() : mal(new Error(`ffmpeg salió con ${code}`)),
      ),
    );
    let j = 0;
    for (let i = 0; i < total; i++) {
      const t = i / FPS;
      while (j + 1 < cuadros.length && cuadros[j + 1].t <= t) j++;
      if (!ffmpeg.stdin.write(cuadros[j].jpeg))
        await new Promise((ok) => ffmpeg.stdin.once("drain", ok));
    }
    ffmpeg.stdin.end();
    await fin;
    const { width, height } = this.recorte ?? this.pestana.page.viewportSize();
    const escala = this.pestana.escala;
    const info = {
      nombre: this.nombre,
      equipo: this.pestana.equipo,
      modo: this.modo,
      ritmo: this.pestana.ritmo,
      fps: FPS,
      duracion: Number(this.duracion.toFixed(3)),
      cuadros: total,
      capturas: cuadros.length,
      ancho: Math.round(width * escala),
      alto: Math.round(height * escala),
      marcas: this.marcas,
    };
    writeFileSync(join(FOOTAGE, `${this.nombre}.json`), `${JSON.stringify(info, null, 2)}\n`);
    console.log(
      `  ✓ ${this.nombre}.mp4 · ${info.duracion.toFixed(1)} s · ${cuadros.length} capturas (${(cuadros.length / info.duracion).toFixed(0)} por segundo de clip)`,
    );
    return info;
  }
}

/** Graba varias pestañas a la vez (TV + celulares): mismas marcas, mismo arranque. */
export class GrabacionMultiple {
  constructor(grabadoras) {
    this.grabadoras = grabadoras;
  }
  async empezar() {
    await Promise.all(this.grabadoras.map((g) => g.empezar()));
    const t0 = Math.max(...this.grabadoras.map((g) => g.t0));
    for (const g of this.grabadoras) {
      // Alinea el cero de todas al último que arrancó.
      const corrimiento = ((t0 - g.t0) / 1000) * g.pestana.ritmo;
      g.cuadros[0].t = 0;
      g.t0Pared += (t0 - g.t0) / 1000;
      g.t0 = t0;
      for (const c of g.cuadros.slice(1)) c.t -= corrimiento;
    }
  }
  marca(nombre) {
    for (const g of this.grabadoras) g.marca(nombre);
  }
  async terminar() {
    await Promise.all(this.grabadoras.map((g) => g.detener()));
    for (const g of this.grabadoras) await g.guardar();
  }
}

/**
 * Entra como invitado con el perfil "Principal" (como haría cualquiera en la demo) y devuelve
 * el estado del navegador para reusarlo en las demás pestañas.
 */
export async function perfilDemo(navegador) {
  const p = await nuevaPagina(navegador, { equipo: "desktop" });
  await ir(p, "/", { quieto: 300 });
  await p.page
    .getByRole("link", { name: /Seguir sin cuenta/ })
    .or(p.page.getByRole("button", { name: /Seguir sin cuenta/ }))
    .first()
    .click();
  await p.page
    .getByRole("button", { name: /Principal/ })
    .first()
    .click();
  await p.page.waitForURL(/\/home\//);
  const estado = await p.contexto.storageState();
  await p.contexto.close();
  return estado;
}
