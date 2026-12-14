/**
 * Graba los clips de los tráilers desde la app real, en modo demo.
 *
 *   node docs/trailer/captura/grabar.mjs             # todos
 *   node docs/trailer/captura/grabar.mjs inicio vuelo # algunos
 *   node docs/trailer/captura/grabar.mjs --lista      # qué clips hay
 *
 * Antes: el sitio estático servido en http://localhost:6300 (ver README) y, para los juegos
 * con celulares y Garabato, el servicio realtime en el 4001. Los clips quedan en
 * `../remotion/public/footage/` (un .mp4 y un .json con las marcas de cada uno).
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  abrirNavegador,
  centro,
  Grabadora,
  GrabacionMultiple,
  ir,
  moverMouse,
  nuevaPagina as abrirPestana,
  perfilDemo,
} from "./lib.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const MEDIA = join(aqui, "../../../tests/e2e/media");

/** Título que se usa en la ficha y el reproductor (el arte más vivo del catálogo demo). */
const TITULO = "concierto-bajo-la-cordillera";
/** Película con stream DASH (el stream de prueba local reemplaza al de internet). */
const PELICULA = "ecos-de-neon";

/**
 * La cámara de mentira de Chromium es un círculo que gira: se la cambia por una habitación
 * oscura con un poco de luz (un degradé que respira), así el "sensor" no muestra un dibujo raro.
 */
function camaraOscura() {
  const archivo = join(tmpdir(), "flow-aura-camara.y4m");
  if (!existsSync(archivo)) {
    execFileSync("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "gradients=s=640x480:c0=0x8fb3b0:c1=0x2a3138:x0=160:y0=40:x1=560:y1=470:speed=0.004:r=15",
      "-t",
      "6",
      "-pix_fmt",
      "yuv420p",
      archivo,
    ]);
  }
  return archivo;
}

/** El stream de prueba de los tests (24 s, VP9 + Opus, audio en inglés y doblaje en español). */
async function streamDePrueba(page) {
  await page.route(/\.mpd(\?|$)/, (route) =>
    route.fulfill({ path: join(MEDIA, "aura-demo.mpd"), contentType: "application/dash+xml" }),
  );
  await page.route(/aura-demo-\d\.webm$/, (route) => {
    const request = route.request();
    const file = readFileSync(join(MEDIA, new URL(request.url()).pathname.split("/").pop()));
    const range = /bytes=(\d+)-(\d*)/.exec(request.headers().range ?? "");
    if (!range) return route.fulfill({ body: file, contentType: "video/webm" });
    const start = Number(range[1]);
    const end = range[2] ? Number(range[2]) : file.length - 1;
    return route.fulfill({
      status: 206,
      body: file.subarray(start, end + 1),
      contentType: "video/webm",
      headers: { "content-range": `bytes ${start}-${end}/${file.length}` },
    });
  });
  // Los streams de demo de internet no se alcanzan desde acá: se cortan sin esperar.
  await page.route(/\.m3u8(\?|$)/, (route) => route.abort());
}

/** Scroll suave en tiempo de la app. */
async function scroll(p, dy, ms = 900) {
  const pasos = Math.max(6, Math.round(ms / 40));
  for (let i = 0; i < pasos; i++) {
    await p.page.mouse.wheel(0, dy / pasos);
    await p.espera(ms / pasos);
  }
}

async function tecla(p, key, ms = 600) {
  await p.page.keyboard.press(key);
  await p.espera(ms);
}

/** Mantiene una tecla apretada (en tiempo de la app). */
async function mantener(p, key, ms) {
  await p.page.keyboard.down(key);
  await p.espera(ms);
  await p.page.keyboard.up(key);
}

/** Clic con JS en algo que el CSS de captura esconde (los botones flotantes). */
async function clicOculto(p, selector) {
  await p.page.evaluate((s) => document.querySelector(s)?.click(), selector);
}

/** Estado del navegador con el perfil demo "Principal" (se arma al arrancar). */
let estadoDemo;
const nuevaPagina = (nav, opciones) => abrirPestana(nav, { estado: estadoDemo, ...opciones });

const CLIPS = {
  // ── Flow Aura ─────────────────────────────────────────────────────────────────────────
  /** Inicio en la compu: el aura tiñe la página con los colores de cada tarjeta. */
  async inicio(nav) {
    const p = await nuevaPagina(nav, { equipo: "desktop", ritmo: 0.5 });
    await ir(p, "/home/?tier=high", { quieto: 2500 });
    await p.page.mouse.move(1300, 300);
    const g = new Grabadora(p, "inicio");
    await g.empezar();
    await p.espera(1200);
    g.marca("scroll");
    await scroll(p, 430, 1100);
    await p.espera(500);
    // Las tarjetas de "Seguir viendo": al apoyar el mouse se abre la vista previa y el aura
    // de la página toma los colores de cada título.
    const tarjetas = p.page.locator("main a[href*='/watch/']");
    let desde = { x: 1300, y: 300 };
    for (let i = 0; i < 4; i++) {
      const caja = await tarjetas.nth(i).boundingBox();
      if (!caja) break;
      const hasta = { x: caja.x + caja.width / 2, y: caja.y + caja.height * 0.4 };
      await moverMouse(p, desde, hasta, 450);
      desde = hasta;
      g.marca(`tarjeta${i + 1}`);
      await p.espera(1500);
    }
    await g.terminar();
    await p.contexto.close();
  },

  /** La ficha: arte arriba, título, una línea de datos y Reproducir. */
  async ficha(nav) {
    const p = await nuevaPagina(nav, { equipo: "desktop", ritmo: 0.5 });
    await ir(p, `/title/${TITULO}/?tier=high`, { quieto: 2500 });
    await p.page.mouse.move(1200, 200);
    const g = new Grabadora(p, "ficha");
    await g.empezar();
    await p.espera(1500);
    const play = p.page.getByRole("link", { name: /Reproducir|Seguir/ }).first();
    g.marca("reproducir");
    await moverMouse(p, { x: 1200, y: 200 }, await centro(play), 700);
    await p.espera(2200);
    await g.terminar();
    await p.contexto.close();
  },

  /**
   * El reproductor con el stream de prueba. El video de prueba son barras de color: se
   * esconde y detrás queda el arte del título (para el tráiler importa el cromo del player).
   */
  async reproductor(nav) {
    const css = `
      [data-player] video { opacity: 0 !important; }
      [data-player] { background: #07070b url(/content/backdrops/${PELICULA}.svg) center / cover no-repeat !important; }
    `;
    const p = await nuevaPagina(nav, { equipo: "desktop", ritmo: 0.5, css });
    await streamDePrueba(p.page);
    await ir(p, `/watch/${PELICULA}/?tier=high`, { quieto: 0 });
    await p.page.waitForFunction(
      () => (document.querySelector("video")?.readyState ?? 0) >= 2,
      null,
      {
        timeout: 60_000,
      },
    );
    await p.espera(1500);
    await p.page.mouse.move(700, 400);
    await p.espera(300);
    const g = new Grabadora(p, "reproductor");
    await g.empezar();
    await moverMouse(p, { x: 700, y: 400 }, { x: 760, y: 600 }, 700);
    await p.espera(500);
    const velocidad = p.page.getByRole("button", { name: /^Velocidad/ });
    await moverMouse(p, { x: 760, y: 600 }, await centro(velocidad), 600);
    g.marca("velocidad");
    await velocidad.click();
    await p.espera(900);
    const panel = p.page.getByRole("dialog");
    const opcion = panel.getByRole("button", { name: /1[.,]5/ }).first();
    const posOpcion = await centro(opcion);
    await moverMouse(p, await centro(velocidad), posOpcion, 500);
    await opcion.click();
    g.marca("velocidad-elegida");
    await p.espera(1100);
    // El panel se cierra tocando afuera.
    await p.page.locator("[data-player] button[aria-label='Cerrar']").first().click();
    await p.espera(500);
    const idioma = p.page.getByRole("button", { name: /Audio y subt/ });
    await moverMouse(p, posOpcion, await centro(idioma), 500);
    g.marca("idioma");
    await idioma.click();
    await p.espera(1300);
    const doblaje = panel
      .getByLabel(/Doblaje|Audio/)
      .getByRole("button", { pressed: false })
      .first();
    let desde = await centro(idioma);
    if (await doblaje.count()) {
      const hasta = await centro(doblaje);
      await moverMouse(p, desde, hasta, 600);
      desde = hasta;
      await doblaje.click();
      g.marca("doblaje");
      await p.espera(1100);
    }
    const subs = panel
      .getByLabel(/Subtítulos/)
      .getByRole("button", { name: /Español/ })
      .first();
    if (await subs.count()) {
      const hasta = await centro(subs);
      await moverMouse(p, desde, hasta, 500);
      await subs.click();
      g.marca("subtitulos");
    }
    await p.espera(1600);
    await g.terminar();
    await p.contexto.close();
  },

  /** La guía de TV en vivo. */
  async vivo(nav) {
    const p = await nuevaPagina(nav, { equipo: "desktop", ritmo: 0.5 });
    await ir(p, "/live/?tier=high", { quieto: 2000 });
    await p.page.mouse.move(1300, 120);
    const g = new Grabadora(p, "vivo");
    await g.empezar();
    await p.espera(800);
    const filas = p.page.locator("main a, main button").filter({ hasText: /EN VIVO|En vivo/ });
    let desde = { x: 1300, y: 120 };
    for (let i = 0; i < 3; i++) {
      const fila = filas.nth(i);
      if (!(await fila.count())) break;
      const hasta = await centro(fila);
      await moverMouse(p, desde, hasta, 450);
      desde = hasta;
      g.marca(`fila${i + 1}`);
      await p.espera(700);
    }
    await scroll(p, 260, 900);
    await p.espera(1000);
    await g.terminar();
    await p.contexto.close();
  },

  /** La misma app en el celular: dock abajo, scroll y la vista previa. */
  async celular(nav) {
    const p = await nuevaPagina(nav, { equipo: "mobile", ritmo: 0.5 });
    await ir(p, "/home/?tier=high", { quieto: 2500 });
    const g = new Grabadora(p, "celular");
    await g.empezar();
    await p.espera(1200);
    g.marca("scroll");
    await scroll(p, 700, 1600);
    await p.espera(900);
    await scroll(p, 700, 1600);
    await p.espera(1500);
    await g.terminar();
    await p.contexto.close();
  },

  /** La misma app en la tele: el foco se mueve con las flechas del control. */
  async tele(nav) {
    const p = await nuevaPagina(nav, { equipo: "tv", ritmo: 0.5 });
    await ir(p, "/home/?tier=high", { quieto: 2500 });
    const g = new Grabadora(p, "tele");
    await g.empezar();
    await p.espera(900);
    await tecla(p, "ArrowDown", 900);
    g.marca("fila");
    for (let i = 0; i < 3; i++) await tecla(p, "ArrowRight", 650);
    await tecla(p, "ArrowDown", 900);
    for (let i = 0; i < 2; i++) await tecla(p, "ArrowRight", 650);
    await p.espera(800);
    await g.terminar();
    await p.contexto.close();
  },

  /** Gestos: la bienvenida ("así te ve el sensor") y el tutorial con las manos dibujadas. */
  async gestos(nav) {
    const p = await nuevaPagina(nav, { equipo: "desktop", ritmo: 0.2 });
    await ir(p, "/home/?tier=high", { quieto: 1500 });
    await clicOculto(p, "div[data-gesture-ui] > button[aria-pressed]:not([data-voice-toggle])");
    await p.page.getByRole("button", { name: "Ver cómo se usa" }).waitFor({ timeout: 60_000 });
    await p.espera(1500);
    const g = new Grabadora(p, "gestos", { modo: "fotos" });
    await g.empezar();
    await p.espera(1600);
    g.marca("tutorial");
    await p.page.getByRole("button", { name: "Ver cómo se usa" }).click();
    await p.espera(3000);
    g.marca("paso2");
    await p.page
      .getByRole("button", { name: "Saltear" })
      .click()
      .catch(() => {});
    await p.espera(2600);
    g.marca("paso3");
    await p.page
      .getByRole("button", { name: "Saltear" })
      .click()
      .catch(() => {});
    await p.espera(2600);
    await g.terminar();
    await p.contexto.close();
  },

  /** Voz: «buscá comedias» y la app busca (el reconocimiento es de mentira, la app es real). */
  async voz(nav) {
    const p = await nuevaPagina(nav, { equipo: "desktop", ritmo: 0.5, voz: true });
    await ir(p, "/home/?tier=high", { quieto: 2000 });
    const g = new Grabadora(p, "voz");
    await g.empezar();
    await p.espera(700);
    await clicOculto(p, "[data-voice-toggle]");
    g.marca("escucha");
    await p.espera(1300);
    const decir = (texto, final) =>
      p.page.evaluate(([t, f]) => window.__trailerVoz?.decir(t, f), [texto, final]);
    for (const parcial of ["buscá", "buscá com", "buscá comedias"]) {
      await decir(parcial, false);
      await p.espera(260);
    }
    await decir("buscá comedias", true);
    g.marca("orden");
    await p.espera(2600);
    await g.terminar();
    await p.contexto.close();
  },

  // ── Aura, en familia ──────────────────────────────────────────────────────────────────
  /** La sala de juegos en la tele. */
  async sala(nav) {
    const p = await nuevaPagina(nav, { equipo: "tv", ritmo: 0.5 });
    await ir(p, "/aura/?tier=high", { quieto: 2500 });
    const g = new Grabadora(p, "sala");
    await g.empezar();
    await p.espera(1000);
    await tecla(p, "ArrowDown", 800);
    g.marca("juegos");
    for (let i = 0; i < 3; i++) await tecla(p, "ArrowDown", 700);
    for (let i = 0; i < 2; i++) await tecla(p, "ArrowRight", 600);
    await p.espera(700);
    await g.terminar();
    await p.contexto.close();
  },

  /**
   * Sabelotodo: la tele muestra el QR y el código; dos celulares entran a la sala y
   * contestan. Tres pestañas grabadas a la vez (TV y dos celulares), a ritmo real: los
   * relojes los lleva el servicio realtime.
   */
  async celulares(nav) {
    const tv = await nuevaPagina(nav, { equipo: "tv", ritmo: 1 });
    await ir(tv, "/games/sabelotodo/?tier=high", { quieto: 2500 });
    // La dirección local (localhost) no va en el tráiler.
    await tv.page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (/localhost/.test(n.textContent ?? ""))
          n.parentElement?.closest("p")?.classList.add("trailer-oculto");
      }
    });
    const qr = await tv.page.locator("svg[aria-label^='Código QR']").getAttribute("aria-label");
    const codigo = qr.split(" ").pop();
    const celus = [];
    for (const nombre of ["Lola", "Tomi"]) {
      const c = await nuevaPagina(nav, { equipo: "mobile", ritmo: 1 });
      await ir(c, `/c/?sala=${codigo}`, { quieto: 800 });
      celus.push({ c, nombre });
    }
    const grabacion = new GrabacionMultiple([
      new Grabadora(tv, "celulares-tv"),
      new Grabadora(celus[0].c, "celulares-cel1"),
      new Grabadora(celus[1].c, "celulares-cel2"),
    ]);
    await grabacion.empezar();
    await tv.espera(1200);
    for (const { c, nombre } of celus) {
      await c.page.getByLabel("Tu nombre").pressSequentially(nombre, { delay: 90 });
      await c.page.getByRole("button", { name: "Entrar" }).click();
      grabacion.marca(`entra-${nombre.toLowerCase()}`);
      await tv.espera(1300);
    }
    await tv.espera(800);
    await tv.page.getByRole("button", { name: "Empezar" }).click();
    grabacion.marca("empieza");
    // La primera pregunta: cada celular toca una respuesta.
    const respuestas = (c) => c.page.locator("main button:not([disabled])");
    await celus[0].c.page.waitForFunction(
      () => document.querySelectorAll("main button").length >= 4,
      null,
      {
        timeout: 30_000,
      },
    );
    grabacion.marca("pregunta");
    await tv.espera(2600);
    await respuestas(celus[0].c)
      .nth(1)
      .click()
      .catch(() => {});
    grabacion.marca("responde-lola");
    await tv.espera(900);
    await respuestas(celus[1].c)
      .nth(2)
      .click()
      .catch(() => {});
    grabacion.marca("responde-tomi");
    await tv.espera(3500);
    await grabacion.terminar();
    for (const x of [tv, ...celus.map((c) => c.c)]) await x.contexto.close();
  },

  /** Vuelo (3D): sin cámara, con el teclado. */
  async vuelo(nav) {
    await juegoConCuerpo(nav, "vuelo", async (p) => {
      await mantener(p, "ArrowLeft", 900);
      await mantener(p, "ArrowUp", 700);
      await mantener(p, "ArrowRight", 1300);
      await mantener(p, "ArrowDown", 500);
      await mantener(p, "ArrowLeft", 900);
      await mantener(p, "ArrowUp", 600);
      await p.espera(600);
    });
  },

  /** Autos (3D): de noche por la autopista, con nitro. */
  async autos(nav) {
    await juegoConCuerpo(nav, "autos", async (p) => {
      await mantener(p, "ArrowLeft", 600);
      await p.page.keyboard.down("Space");
      await mantener(p, "ArrowRight", 900);
      await p.espera(800);
      await p.page.keyboard.up("Space");
      await mantener(p, "ArrowLeft", 500);
      await mantener(p, "ArrowRight", 700);
      await p.espera(900);
    });
  },

  /** Guantes: boxeo contra el robot, con el mouse. */
  async guantes(nav) {
    await juegoConCuerpo(nav, "guantes", async (p) => {
      for (let i = 0; i < 8; i++) {
        const blanco = p.page
          .locator("[data-target], [data-blanco], [aria-label*='lanco']")
          .first();
        const punto = (await blanco.count()) ? await centro(blanco).catch(() => null) : null;
        const x = punto?.x ?? 520 + ((i * 260) % 520);
        const y = punto?.y ?? 360 + ((i * 90) % 180);
        await moverMouse(p, { x: 720, y: 600 }, { x, y }, 240);
        await p.page.mouse.down();
        await p.page.mouse.up();
        await p.espera(380);
      }
    });
  },

  /** Esquive: el túnel de neón, con las flechas. */
  async esquive(nav) {
    await juegoConCuerpo(nav, "esquive", async (p) => {
      await mantener(p, "ArrowLeft", 600);
      await p.espera(600);
      await mantener(p, "ArrowRight", 1100);
      await mantener(p, "ArrowDown", 700);
      await mantener(p, "ArrowLeft", 500);
      await p.espera(800);
    });
  },

  /** Sable: tajos rápidos con el mouse a las auras que saltan. */
  async sable(nav) {
    await juegoConCuerpo(nav, "sable", async (p) => {
      const tajos = [
        [300, 520, 1100, 260],
        [1150, 560, 350, 300],
        [500, 250, 950, 600],
        [1100, 300, 400, 620],
        [250, 400, 1200, 420],
        [900, 650, 600, 200],
        [200, 300, 1000, 560],
        [1150, 420, 300, 380],
      ];
      for (const [x1, y1, x2, y2] of tajos) {
        await moverMouse(p, { x: x1, y: y1 }, { x: x2, y: y2 }, 260);
        await p.espera(420);
      }
    });
  },

  /** Garabato: una persona dibuja en su compu y otra adivina desde la suya. */
  async garabato(nav) {
    await garabato(nav, "desktop", "garabato");
  },

  /** Garabato en dos celulares: el mismo juego, cada uno en su celu. */
  async "garabato-celulares"(nav) {
    await garabato(nav, "mobile", "garabato-cel");
  },

  /** Señas con Mora (muñeca de trapo). */
  async "senas-mora"(nav) {
    await senas(nav, "senas-mora", "Mora", "hola amigo");
  },

  /** Señas con Chapita (robot de lata). */
  async "senas-chapita"(nav) {
    await senas(nav, "senas-chapita", "Chapita", "querés jugar");
  },
};

/** Garabato entre Ana (dibuja) y Beto (adivina), cada uno en su equipo. */
async function garabato(nav, equipo, nombre) {
  const ana = await nuevaPagina(nav, { equipo, ritmo: 1 });
  await ir(ana, "/games/garabato/?tier=high", { quieto: 1000 });
  await ana.page.getByLabel("Tu nombre").fill("Ana");
  await ana.page.getByRole("button", { name: "Crear sala" }).click();
  const codigo = (await ana.page.getByTestId("garabato-code").textContent())?.trim();
  const beto = await nuevaPagina(nav, { equipo, ritmo: 1 });
  await ir(beto, `/games/garabato/?sala=${codigo}&tier=high`, { quieto: 1000 });
  await beto.page.getByLabel("Tu nombre").fill("Beto");
  await beto.page.getByRole("button", { name: "Entrar" }).click();
  await ana.page.getByText("Jugadores · 2/8").waitFor();
  await ana.espera(800);
  const grabacion = new GrabacionMultiple([
    new Grabadora(ana, `${nombre}-dibuja`),
    new Grabadora(beto, `${nombre}-adivina`),
  ]);
  await grabacion.empezar();
  await ana.espera(900);
  await ana.page.getByRole("button", { name: "Empezar" }).click();
  await ana.page.getByText("Elegí qué dibujar").waitFor();
  grabacion.marca("elige");
  await ana.espera(1400);
  await ana.page.locator(".glass-strong").getByRole("button").first().click();
  const palabra = (await ana.page.getByTestId("garabato-word").textContent())?.trim() ?? "";
  console.log(`  · palabra: ${palabra}`);
  grabacion.marca("dibuja");
  const pizarra = ana.page.getByTestId("garabato-board");
  const caja = await pizarra.boundingBox();
  const punto = (u, v) => ({ x: caja.x + caja.width * u, y: caja.y + caja.height * v });
  // Un dibujo simple: una casa con sol (sirve de garabato para cualquier palabra).
  const trazos = [
    [
      [0.3, 0.75],
      [0.3, 0.48],
      [0.45, 0.3],
      [0.6, 0.48],
      [0.6, 0.75],
      [0.3, 0.75],
    ],
    [
      [0.41, 0.75],
      [0.41, 0.6],
      [0.49, 0.6],
      [0.49, 0.75],
    ],
    [
      [0.78, 0.2],
      [0.84, 0.26],
      [0.78, 0.32],
      [0.72, 0.26],
      [0.78, 0.2],
    ],
    [
      [0.15, 0.78],
      [0.85, 0.78],
    ],
  ];
  for (const trazo of trazos) {
    await ana.page.mouse.move(...Object.values(punto(...trazo[0])));
    await ana.page.mouse.down();
    for (let i = 1; i < trazo.length; i++) {
      const a = punto(...trazo[i - 1]);
      const b = punto(...trazo[i]);
      for (let s = 1; s <= 8; s++) {
        await ana.page.mouse.move(a.x + ((b.x - a.x) * s) / 8, a.y + ((b.y - a.y) * s) / 8);
        await ana.espera(16);
      }
    }
    await ana.page.mouse.up();
    await ana.espera(150);
  }
  grabacion.marca("adivina");
  const chat = beto.page.getByPlaceholder("Escribí qué es…");
  await chat.pressSequentially("casa", { delay: 110 });
  await chat.press("Enter");
  await ana.espera(1000);
  await chat.pressSequentially(palabra, { delay: 110 });
  await chat.press("Enter");
  grabacion.marca("acierta");
  await ana.espera(3000);
  await grabacion.terminar();
  for (const x of [ana, beto]) await x.contexto.close();
}

/** Los juegos 3D por software dan ~2 cuadros por segundo: se graban 25 veces más lentos. */
const RITMO_3D = Number(process.env.RITMO_3D ?? 0.04);

/** Abre un juego con el cuerpo, entra "sin cámara" y graba en cámara lenta (es 3D por software). */
async function juegoConCuerpo(nav, juego, jugar) {
  const p = await nuevaPagina(nav, { equipo: "juego", ritmo: RITMO_3D });
  await ir(p, `/games/${juego}/?tier=high`, { quieto: 1500 });
  const g = new Grabadora(p, juego, { modo: "fotos" });
  await p.page.getByRole("button", { name: "Jugar sin cámara" }).click();
  await p.espera(300);
  await g.empezar();
  g.marca("juega");
  // La cuenta regresiva (3, 2, 1) y después el juego.
  await p.espera(3200);
  g.marca("accion");
  await jugar(p);
  await g.terminar();
  await p.contexto.close();
}

/**
 * /senas: elegir personaje, escribir y "Ver en señas". Se graba solo el recuadro del
 * personaje, a densidad 3 (el lienzo 3D se dibuja a esa densidad y queda nítido en grande).
 */
async function senas(nav, nombre, personaje, texto) {
  const p = await nuevaPagina(nav, { equipo: "desktop", ritmo: 0.1, escala: 3 });
  await ir(p, "/senas/?tier=high", { quieto: 2000 });
  await p.page
    .getByRole("radio", { name: personaje })
    .or(p.page.getByRole("button", { name: personaje, exact: true }))
    .first()
    .click();
  await p.espera(1500);
  const lienzo = p.page.locator("canvas").first();
  // Con la página arriba de todo el recuadro entra entero y no hay scroll que corra el recorte.
  await p.page.evaluate(() => window.scrollTo(0, 0));
  await p.espera(400);
  const recorte = await lienzo.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  console.log("  · recorte", recorte);
  const campo = p.page.getByRole("textbox").first();
  await campo.fill(texto);
  const g = new Grabadora(p, nombre, { modo: "fotos", recorte });
  await g.empezar();
  await p.espera(500);
  g.marca("senas");
  await p.page.getByRole("button", { name: "Ver en señas" }).click();
  await p.espera(4600);
  await g.terminar();
  await p.contexto.close();
}

const args = process.argv.slice(2);
if (args.includes("--lista")) {
  console.log(Object.keys(CLIPS).join("\n"));
  process.exit(0);
}
const pedidos = args.length ? args : Object.keys(CLIPS);
const desconocidos = pedidos.filter((n) => !CLIPS[n]);
if (desconocidos.length) {
  console.error(`No conozco: ${desconocidos.join(", ")}. Probá --lista.`);
  process.exit(1);
}
const navegador = await abrirNavegador({ camara: camaraOscura() });
try {
  estadoDemo = await perfilDemo(navegador);
  for (const nombre of pedidos) {
    const t = Date.now();
    console.log(`● ${nombre}`);
    await CLIPS[nombre](navegador);
    console.log(`  (${((Date.now() - t) / 1000).toFixed(0)} s)`);
  }
} finally {
  await navegador.close();
}
