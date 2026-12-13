/**
 * Clave de la intro en el almacenamiento del navegador:
 *
 * - `sessionStorage` = `"1"`: ya se vio completa en esta sesión (las próximas cargas usan la
 *   versión corta);
 * - `localStorage` = `"off"`: no mostrarla nunca en este navegador (la vía de escape de los
 *   tests e2e y de las capturas).
 */
export const INTRO_STORAGE_KEY = "flow-aura:intro";

/**
 * Qué intro corre en esta carga:
 *
 * - `full`: la primera de la sesión (~2,4 s);
 * - `short`: las siguientes cargas y recargas (~1,1 s);
 * - `still`: con movimiento reducido, el logo quieto con un fundido (~1 s);
 * - `skip`: ninguna.
 */
export type IntroPlan = "full" | "short" | "still" | "skip";

/** Duración de cada versión, en segundos: cuánto se sostiene y cuánto dura la salida. */
export const INTRO_TIMING = {
  full: { hold: 1.85, exit: 0.55 },
  short: { hold: 0.8, exit: 0.3 },
  still: { hold: 0.85, exit: 0.2 },
} as const satisfies Record<Exclude<IntroPlan, "skip">, { hold: number; exit: number }>;

/**
 * ¿Qué intro corre al cargar? Aparece en cada carga completa de la página (también al
 * recargar): entera la primera vez de la sesión y corta después. No corre en navegadores
 * automatizados (los tests e2e entran directo a la app) ni si `localStorage` tiene
 * `flow-aura:intro = "off"`. `?intro=1` fuerza la versión completa (capturas, video
 * promocional) y `?intro=0` la saltea. Se serializa en el script inline: recibe todo por
 * parámetro y no toca nada fuera de su cuerpo.
 */
export function decideIntro(win: Window, key: string): IntroPlan {
  const param = new URLSearchParams(win.location.search).get("intro");
  if (param === "1") return "full";
  if (param === "0") return "skip";
  let seen = false;
  let off = false;
  try {
    seen = win.sessionStorage.getItem(key) === "1";
  } catch {
    seen = false;
  }
  try {
    off = win.localStorage.getItem(key) === "off";
  } catch {
    off = false;
  }
  if (off || win.navigator.webdriver) return "skip";
  const reduced = Boolean(
    win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  if (reduced) return "still";
  return seen ? "short" : "full";
}

/** Si la intro no llega a montarse (falló la hidratación), la página se destraba sola. */
export const INTRO_FAILSAFE_MS = 8000;

/**
 * Script inline que decide antes del primer pintado y lo publica en <html>: `data-intro`
 * (`play` o `skip`) y `data-intro-kind` (la versión). Con `skip`, el CSS oculta la capa de
 * la intro desde el primer cuadro (sin parpadeo); con `play`, además bloquea el scroll de la
 * página que queda detrás.
 */
export function introBootScript(): string {
  return `try{var d=document.documentElement,p=(${decideIntro.toString()})(window,${JSON.stringify(INTRO_STORAGE_KEY)});d.dataset.intro=p==="skip"?"skip":"play";d.dataset.introKind=p;if(p!=="skip")setTimeout(function(){if(d.dataset.intro==="play")d.dataset.intro="done"},${INTRO_FAILSAFE_MS})}catch(e){document.documentElement.dataset.intro="skip"}`;
}

/** Partículas del estallido: ángulo, distancia, tamaño y demora, estables entre renders. */
export function introParticles(count: number): {
  angle: number;
  distance: number;
  size: number;
  delay: number;
}[] {
  const random = (seed: number) => {
    const x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  return Array.from({ length: count }, (_, i) => ({
    angle: (i / count) * Math.PI * 2 + random(i + 1) * 0.6,
    distance: 140 + random(i + 7) * 300,
    size: 3 + Math.round(random(i + 13) * 4),
    delay: random(i + 21) * 0.25,
  }));
}
