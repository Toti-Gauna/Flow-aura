import { SpatialNavigation } from "@/components/tv/spatial";
import { pickInDirection, type Direction } from "@/lib/gestures";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
  "[role=option]",
].join(",");

const MARK = "data-gesture-focus";

function visible(node: HTMLElement): boolean {
  if (node.closest("[aria-hidden='true'],[inert],[data-gesture-ui],.aura-intro")) return false;
  const rect = node.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) return false;
  const style = getComputedStyle(node);
  return style.visibility !== "hidden" && style.display !== "none";
}

/** Lo que se puede enfocar ahora: dentro del diálogo abierto, si hay uno. */
function candidates(): HTMLElement[] {
  const modal = document.querySelector<HTMLElement>("[aria-modal='true']");
  const scope: ParentNode = modal ?? document;
  return [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
}

export function gestureTarget(): HTMLElement | null {
  const marked = document.querySelector<HTMLElement>(`[${MARK}]`);
  if (marked?.isConnected && visible(marked)) return marked;
  const active = document.activeElement;
  return active instanceof HTMLElement && active !== document.body && visible(active)
    ? active
    : null;
}

function mark(node: HTMLElement, smooth: boolean): void {
  document.querySelectorAll(`[${MARK}]`).forEach((other) => other.removeAttribute(MARK));
  node.setAttribute(MARK, "");
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block: "center", inline: "center", behavior: smooth ? "smooth" : "auto" });
}

export function clearGestureFocus(): void {
  document.querySelectorAll(`[${MARK}]`).forEach((node) => node.removeAttribute(MARK));
}

/**
 * Mueve el foco en una dirección. En TV lo hace Norigin (la misma navegación que el control
 * remoto); en el resto, la navegación espacial por geometría de lib/gestures sobre los
 * elementos enfocables visibles. Sin foco previo, arranca por el primero de la pantalla.
 */
export function moveFocus(direction: Direction, tv: boolean, smooth: boolean): void {
  // Sin foco previo, el primer gesto solo elige dónde arrancar.
  if (tv) {
    void SpatialNavigation.navigateByDirection(direction, {});
    return;
  }
  const all = candidates();
  const current = gestureTarget();
  if (!current || !all.includes(current)) {
    const onScreen = all.filter((node) => {
      const rect = node.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= window.innerHeight;
    });
    // Arranca por el contenido (el hero, el primer póster), no por la barra de navegación.
    const content = onScreen.filter((node) => node.closest("main"));
    const pool = content.length > 0 ? content : onScreen.length > 0 ? onScreen : all;
    const first = pool.sort((a, b) => {
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      return ra.top * 2 + ra.left - (rb.top * 2 + rb.left);
    })[0];
    if (first) mark(first, smooth);
    return;
  }
  const others = all.filter((node) => node !== current);
  const index = pickInDirection(
    current.getBoundingClientRect(),
    others.map((node) => node.getBoundingClientRect()),
    direction,
  );
  const next = others[index];
  if (next) mark(next, smooth);
}

/** Seleccionar: el click del elemento enfocado. */
export function selectFocused(): boolean {
  const target = gestureTarget();
  if (!target) return false;
  target.click();
  return true;
}

/** Volver: cierra el diálogo abierto (Escape) o va a la pantalla anterior. */
export function goBack(back: () => void): void {
  const modal = document.querySelector("[aria-modal='true']");
  if (modal) {
    const target = document.activeElement ?? document.body;
    target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return;
  }
  back();
}

/* ── Modo puntero ───────────────────────────────────────────────────────────────────────
 * El puntero apunta a un punto de la pantalla (px). Acá sí cuenta el panel de los gestos:
 * con el puntero también se tocan sus botones.
 */

function usable(node: HTMLElement): boolean {
  if (node.closest("[aria-hidden='true'],[inert],.aura-intro")) return false;
  const modal = document.querySelector("[aria-modal='true']");
  return !modal || modal.contains(node);
}

/** Lo que se puede usar exactamente debajo de un punto de la pantalla. */
function hitAt(x: number, y: number): HTMLElement | null {
  const hit = document.elementFromPoint(x, y);
  const node = hit instanceof Element ? hit.closest<HTMLElement>(FOCUSABLE) : null;
  return node && usable(node) ? node : null;
}

/** Hasta dónde "atrae" un botón al puntero (px): la mano no es un mouse. */
export const MAGNET_PX = 36;
const PROBES = [
  [1, 0],
  [0.7, 0.7],
  [0, 1],
  [-0.7, 0.7],
  [-1, 0],
  [-0.7, -0.7],
  [0, -1],
  [0.7, -0.7],
] as const;

/**
 * Lo que se puede usar debajo de un punto de la pantalla o, si ahí no hay nada, lo más
 * cercano a pocos píxeles: con la mano cuesta acertarle a un botón chico, así que el puntero
 * se "pega" al que tiene al lado.
 */
export function targetAt(x: number, y: number, magnet = MAGNET_PX): HTMLElement | null {
  const direct = hitAt(x, y);
  if (direct || magnet <= 0) return direct;
  for (const radius of [magnet / 2, magnet]) {
    let best: HTMLElement | null = null;
    let bestDistance = Infinity;
    for (const [dx, dy] of PROBES) {
      const node = hitAt(x + dx * radius, y + dy * radius);
      if (!node) continue;
      const rect = node.getBoundingClientRect();
      const nx = Math.min(Math.max(x, rect.left), rect.right);
      const ny = Math.min(Math.max(y, rect.top), rect.bottom);
      const distance = Math.hypot(nx - x, ny - y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = node;
      }
    }
    if (best) return best;
  }
  return null;
}

/** Marca lo que está debajo del puntero (sin mover la página). Devuelve el elemento. */
export function hoverAt(x: number, y: number): HTMLElement | null {
  const node = targetAt(x, y);
  const marked = document.querySelector<HTMLElement>(`[${MARK}]`);
  if (marked === node) return node;
  marked?.removeAttribute(MARK);
  node?.setAttribute(MARK, "");
  return node;
}

/** Clic con el puntero: los campos de texto además toman el foco (para escribir). */
export function clickAt(x: number, y: number): boolean {
  const node = targetAt(x, y);
  if (!node) return false;
  if (node.matches("input,textarea,select")) node.focus({ preventScroll: true });
  node.click();
  return true;
}

function scrollable(node: Element, axis: "x" | "y"): boolean {
  const style = getComputedStyle(node);
  const overflow = axis === "y" ? style.overflowY : style.overflowX;
  if (overflow !== "auto" && overflow !== "scroll") return false;
  return axis === "y"
    ? node.scrollHeight > node.clientHeight + 1
    : node.scrollWidth > node.clientWidth + 1;
}

/**
 * Desplaza lo que está debajo del puntero (`dx`, `dy` en px; positivo hacia la derecha y
 * hacia abajo): en cada eje, el primer contenedor con su propio desplazamiento (una fila de
 * pósters, una lista) o, para arriba y abajo, la página.
 */
export function scrollAt(x: number, y: number, dy: number, dx = 0): void {
  const start = document.elementFromPoint(x, y);
  const move = (axis: "x" | "y", amount: number) => {
    if (Math.abs(amount) < 0.5) return;
    let node: Element | null = start;
    while (node && node !== document.body && node !== document.documentElement) {
      if (scrollable(node, axis)) {
        node.scrollBy({ [axis === "y" ? "top" : "left"]: amount, behavior: "auto" });
        return;
      }
      node = node.parentElement;
    }
    if (axis === "y") window.scrollBy({ top: amount, behavior: "auto" });
  };
  move("y", dy);
  move("x", dx);
}
