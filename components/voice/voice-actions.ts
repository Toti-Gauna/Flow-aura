import { goBack, moveFocus, selectFocused } from "@/components/gestures/gesture-actions";
import { releaseCamera, requestCamera } from "@/components/gestures/hand-bus";
import { normalize } from "@/lib/search/normalize";
import { VOICE_SECTIONS, type VoiceCommand, type VoicePlayerAction } from "@/lib/voice";

/**
 * Lo que cada comando de voz hace en la app: navegar, mover el foco (con las mismas acciones
 * que los gestos), buscar, y manejar el `<video>` del player. Todo sobre el DOM real, así
 * anda igual en mobile, desktop y TV.
 */

/** Cómo salió el comando: el HUD lo cuenta. */
export type VoiceOutcome =
  | "done"
  /** Un comando del player sin player en pantalla. */
  | "no-player"
  /** "Seleccionar" sin nada enfocado. */
  | "no-focus"
  /** Los gestos no están en esta pantalla. */
  | "no-gestures"
  /** El navegador no dejó (pantalla completa sin un toque, siguiente episodio que no hay). */
  | "unavailable";

export interface VoiceContext {
  /** El router de components/i18n/navigation (las rutas van al idioma activo). */
  router: { push: (href: string) => void; back: () => void };
  tv: boolean;
  /** Animar el desplazamiento (falso con movimiento reducido). */
  smooth: boolean;
  openHelp: () => void;
  stopListening: () => void;
}

/** Paso del volumen por comando (igual que las flechas del player). */
const VOLUME_STEP = 0.1;

function playerRoot(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-player]");
}

function playerVideo(): HTMLVideoElement | null {
  return playerRoot()?.querySelector("video") ?? null;
}

/**
 * ¿Hay un video con sonido reproduciéndose ahora? (el player o un tráiler). Con eso se pide
 * la palabra de activación: el audio del programa no tiene que disparar comandos.
 */
export function isVideoPlaying(): boolean {
  for (const video of document.querySelectorAll("video")) {
    if (video.closest("[data-gesture-ui]")) continue;
    if (!video.paused && !video.ended && !video.muted && video.volume > 0) return true;
  }
  return false;
}

/** Una tecla para el player: escucha en `window` las del teclado y las del control remoto. */
function pressKey(key: string): void {
  window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function runPlayer(action: VoicePlayerAction): VoiceOutcome {
  const root = playerRoot();
  const video = playerVideo();
  if (!root || !video) return "no-player";
  switch (action) {
    case "play":
      if (video.ended) video.currentTime = 0;
      void video.play().catch(() => undefined);
      return "done";
    case "pause":
      video.pause();
      return "done";
    case "mute":
      video.muted = true;
      return "done";
    case "unmute":
      video.muted = false;
      if (video.volume === 0) video.volume = 0.5;
      return "done";
    case "volume-up":
      video.volume = clamp((video.muted ? 0 : video.volume) + VOLUME_STEP, 0, 1);
      video.muted = false;
      return "done";
    case "volume-down":
      video.volume = clamp(video.volume - VOLUME_STEP, 0, 1);
      if (video.volume === 0) video.muted = true;
      return "done";
    case "fullscreen-on":
      if (document.fullscreenElement) return "done";
      if (!root.requestFullscreen) return "unavailable";
      // Sin un toque o una tecla reciente el navegador puede negarse: no hay forma de saberlo
      // antes de pedirlo.
      void root.requestFullscreen().catch(() => undefined);
      return "done";
    case "fullscreen-off":
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      return "done";
    case "next-episode": {
      // El botón del player (o la tarjeta "A continuación"): el mismo camino que un clic.
      const next = [...root.querySelectorAll<HTMLElement>("button, a")].find((node) =>
        /^(siguiente episodio|next episode)/.test(
          normalize(`${node.getAttribute("aria-label") ?? ""} ${node.textContent ?? ""}`),
        ),
      );
      if (!next) return "unavailable";
      next.click();
      return "done";
    }
    case "captions":
      pressKey("c");
      return "done";
    case "channel-up":
      pressKey("ChannelUp");
      return "done";
    case "channel-down":
      pressKey("ChannelDown");
      return "done";
  }
}

function seek(seconds: number): VoiceOutcome {
  const video = playerVideo();
  if (!video) return "no-player";
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  // En vivo (sin duración) no hay a dónde saltar.
  if (duration <= 0) return "unavailable";
  video.currentTime = clamp(video.currentTime + seconds, 0, Math.max(0, duration - 0.5));
  return "done";
}

function scrollPage(direction: "up" | "down" | "top" | "bottom", smooth: boolean): void {
  const behavior: ScrollBehavior = smooth ? "smooth" : "auto";
  // Con un diálogo abierto se desplaza su contenido, no la página de atrás.
  const modal = document.querySelector<HTMLElement>("[aria-modal='true'], [role='dialog']");
  const inner = modal
    ? [modal, ...modal.querySelectorAll<HTMLElement>("*")].find((node) => {
        const { overflowY } = getComputedStyle(node);
        return (
          (overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight
        );
      })
    : null;
  const page = window.innerHeight * 0.8;
  if (direction === "top" || direction === "bottom") {
    const top = direction === "top" ? 0 : (inner ?? document.documentElement).scrollHeight;
    (inner ?? window).scrollTo({ top, behavior });
    return;
  }
  (inner ?? window).scrollBy({ top: direction === "down" ? page : -page, behavior });
}

/** Seleccionar: lo que marcaron los gestos o el teclado; en TV, lo que tiene el foco del control. */
function select(): VoiceOutcome {
  if (selectFocused()) return "done";
  const focused = document.querySelector<HTMLElement>("[data-focused='true']");
  if (!focused) return "no-focus";
  focused.click();
  return "done";
}

/* ── Títulos por nombre ─────────────────────────────────────────────────────────────── */

/** Cuánto se espera a que el buscador muestre resultados antes de dejarlo ahí. */
const MATCH_TIMEOUT_MS = 10_000;
const MATCH_POLL_MS = 150;

let pendingMatch: ReturnType<typeof setInterval> | null = null;

/** Corta la apertura automática de un título (llegó otro comando o se apagó la voz). */
export function cancelPendingMatch(): void {
  if (pendingMatch === null) return;
  clearInterval(pendingMatch);
  pendingMatch = null;
  window.removeEventListener("pointerdown", cancelPendingMatch, true);
  window.removeEventListener("keydown", cancelPendingMatch, true);
}

/** Ruta de búsqueda con el texto dicho. */
export function searchHref(query: string): string {
  return `${VOICE_SECTIONS.search}?q=${encodeURIComponent(query)}`;
}

/**
 * ¿El primer resultado es el título que se pidió? Solo si su nombre empieza con lo dicho
 * ("dune" abre "Dune: Parte Dos"); si no, la búsqueda queda a la vista para elegir.
 */
export function matchesTitle(label: string, query: string): boolean {
  const wanted = normalize(query);
  if (!wanted) return false;
  const name = normalize(label);
  return name === wanted || name.startsWith(`${wanted} `);
}

/**
 * Abrir o reproducir un título por su nombre. El catálogo que se puede buscar vive en la
 * pantalla de búsqueda (el índice se arma en el build y llega con esa página), así que se va
 * ahí con el texto; si el primer resultado es claramente ese título, se sigue de largo a su
 * ficha (o a su player).
 */
function openTitle(query: string, play: boolean, router: VoiceContext["router"]): void {
  cancelPendingMatch();
  router.push(searchHref(query));
  const started = Date.now();
  const timer = setInterval(() => {
    if (pendingMatch !== timer) return;
    if (Date.now() - started > MATCH_TIMEOUT_MS) {
      cancelPendingMatch();
      return;
    }
    const url = new URL(window.location.href);
    if (!url.pathname.endsWith(VOICE_SECTIONS.search) || url.searchParams.get("q") !== query) {
      return;
    }
    // Next deja ocultas las pantallas anteriores: cuenta el primer resultado que se ve.
    const first = [
      ...document.querySelectorAll<HTMLAnchorElement>("main ul a[href*='/title/']"),
    ].find((link) => link.getClientRects().length > 0);
    if (!first) return;
    const slug = /\/title\/([^/?#]+)/.exec(first.getAttribute("href") ?? "")?.[1];
    cancelPendingMatch();
    if (
      !slug ||
      !matchesTitle(first.getAttribute("aria-label") ?? first.textContent ?? "", query)
    ) {
      return;
    }
    router.push(play ? `/watch/${slug}` : `/title/${slug}`);
  }, MATCH_POLL_MS);
  pendingMatch = timer;
  // Si la persona toca o usa el teclado mientras tanto, ya está eligiendo: no se la lleva.
  window.addEventListener("pointerdown", cancelPendingMatch, true);
  window.addEventListener("keydown", cancelPendingMatch, true);
}

/** Ejecuta un comando de voz en la app. */
export function runVoiceCommand(command: VoiceCommand, context: VoiceContext): VoiceOutcome {
  cancelPendingMatch();
  switch (command.type) {
    case "navigate":
      context.router.push(VOICE_SECTIONS[command.section]);
      return "done";
    case "search":
      context.router.push(searchHref(command.query));
      return "done";
    case "open":
      openTitle(command.query, false, context.router);
      return "done";
    case "play-title":
      openTitle(command.query, true, context.router);
      return "done";
    case "back":
      goBack(() => context.router.back());
      return "done";
    case "scroll":
      scrollPage(command.direction, context.smooth);
      return "done";
    case "focus":
      moveFocus(command.direction, context.tv, context.smooth);
      return "done";
    case "select":
      return select();
    case "player":
      return runPlayer(command.action);
    case "seek":
      return seek(command.seconds);
    case "gestures":
      if (command.on) return requestCamera() ? "done" : "no-gestures";
      releaseCamera();
      return "done";
    case "help":
      context.openHelp();
      return "done";
    case "stop-listening":
      context.stopListening();
      return "done";
  }
}
