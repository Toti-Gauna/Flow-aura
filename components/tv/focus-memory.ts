import { SpatialNavigation, setFocus } from "./spatial";

/**
 * Memoria de foco por pantalla, en memoria mientras dura la sesión de la app:
 * - el último elemento de contenido enfocado: al volver con Back (o al salir del menú
 *   lateral) el foco aparece donde estaba, en el mismo póster del mismo rail;
 * - el elemento de entrada de cada pantalla, si no hay uno recordado.
 */
const lastFocus = new Map<string, string>();
const entryFocus = new Map<string, string>();

export function rememberFocus(pathname: string, focusKey: string): void {
  lastFocus.set(pathname, focusKey);
}

/** Foco de contenido para una pantalla: el recordado si existe, si no el de entrada. */
export function contentFocusKey(pathname: string): string | undefined {
  const remembered = lastFocus.get(pathname);
  if (remembered && SpatialNavigation.doesFocusableExist(remembered)) return remembered;
  const entry = entryFocus.get(pathname);
  return entry && SpatialNavigation.doesFocusableExist(entry) ? entry : undefined;
}

let pending: number | null = null;

/**
 * Enfoca al llegar a una pantalla (el foco recordado o `entry`). Espera un cuadro para que
 * todos los focusables de la pantalla estén registrados.
 */
export function requestInitialFocus(pathname: string, entry: string): void {
  entryFocus.set(pathname, entry);
  if (pending !== null) cancelAnimationFrame(pending);
  pending = requestAnimationFrame(() => {
    pending = null;
    const key = contentFocusKey(pathname);
    if (key) void setFocus(key);
  });
}

/** Solo tests. */
export function clearFocusMemory(): void {
  lastFocus.clear();
  entryFocus.clear();
}
