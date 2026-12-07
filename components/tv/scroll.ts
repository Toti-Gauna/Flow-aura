/**
 * Scroll que sigue al foco en TV (sin scroll libre). Funciones puras: reciben medidas y
 * devuelven la posición de scroll de destino.
 */

/** Fracción del ancho del rail donde se ancla el ítem enfocado (deja ver el anterior). */
export const RAIL_ANCHOR = 0.08;

/**
 * scrollLeft para que el ítem enfocado quede en el tercio izquierdo del rail: se ancla
 * cerca del borde izquierdo y nunca se pasa del principio ni del final.
 */
export function railScrollTarget(
  itemLeft: number,
  viewportWidth: number,
  scrollWidth: number,
  anchor = RAIL_ANCHOR,
): number {
  const max = Math.max(0, scrollWidth - viewportWidth);
  return Math.min(max, Math.max(0, itemLeft - viewportWidth * anchor));
}

/** Fracción de la altura de la pantalla donde se ubica el borde superior de la fila enfocada. */
export const ROW_ANCHOR = 0.22;

/**
 * scrollY para que la fila enfocada quede en la parte alta de la pantalla. Las filas que
 * ya entran enteras cerca del principio de la página no mueven nada.
 */
export function rowScrollTarget(
  rowTop: number,
  rowHeight: number,
  viewportHeight: number,
  documentHeight: number,
  anchor = ROW_ANCHOR,
): number {
  const max = Math.max(0, documentHeight - viewportHeight);
  if (rowTop + rowHeight <= viewportHeight * (1 - anchor) && rowTop < viewportHeight * anchor * 2) {
    return 0;
  }
  return Math.min(max, Math.max(0, rowTop - viewportHeight * anchor));
}
