/** sessionStorage: la intro ya se vio en esta sesión. */
export const INTRO_STORAGE_KEY = "flow-aura:intro";

export type IntroDecision = "play" | "skip";

/**
 * ¿Corre la intro al entrar? Una vez por sesión, nunca con movimiento reducido ni en
 * navegadores automatizados (los tests e2e entran directo a la app). `?intro=1` la fuerza
 * (capturas, video promocional) y `?intro=0` la saltea. Se serializa en el script inline:
 * recibe todo por parámetro y no toca nada fuera de su cuerpo.
 */
export function decideIntro(win: Window, key: string): IntroDecision {
  const param = new URLSearchParams(win.location.search).get("intro");
  if (param === "1") return "play";
  if (param === "0") return "skip";
  let seen = false;
  try {
    seen = win.sessionStorage.getItem(key) === "1";
  } catch {
    seen = false;
  }
  const reduced = Boolean(
    win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  return seen || reduced || win.navigator.webdriver ? "skip" : "play";
}

/**
 * Script inline que decide antes del primer pintado y lo publica en `data-intro` de <html>:
 * con "skip", el CSS oculta la capa de la intro desde el primer cuadro (sin parpadeo).
 */
export function introBootScript(): string {
  return `try{document.documentElement.dataset.intro=(${decideIntro.toString()})(window,${JSON.stringify(INTRO_STORAGE_KEY)})}catch(e){document.documentElement.dataset.intro="skip"}`;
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
