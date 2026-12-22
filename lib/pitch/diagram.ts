/**
 * Geometría de los diagramas de flujo del pitch: dónde va cada nodo (en el lienzo de 1920×1080
 * del video del pitch) y qué flechas los unen. Los textos de cada nodo están en
 * `PITCH[locale].diagrams` por id; acá solo lo que no se traduce.
 */

export interface DiagramNode {
  id: string;
  /** Centro del nodo en el lienzo. */
  x: number;
  y: number;
  width?: number;
  /** Nodo destacado (borde y título con el degradé de marca). */
  key?: boolean;
  /** El nodo lleva bajada (dos renglones): es más alto. */
  tall?: boolean;
}

export interface DiagramLayout {
  nodes: readonly DiagramNode[];
  /** Flechas entre nodos (por id), en el orden en que se dibujan. */
  arrows: readonly (readonly [string, string])[];
}

export const NODE_WIDTH = 320;
export const NODE_HEIGHT = 96;
export const NODE_HEIGHT_TALL = 150;

export const DIAGRAM_LAYOUTS: readonly DiagramLayout[] = [
  {
    // Recorrido del usuario (nodos más angostos que en el video: las flechas cortas no se leían).
    nodes: [
      { id: "enc", x: 250, y: 440, width: 290, tall: true },
      { id: "perfil", x: 605, y: 440, width: 290, tall: true },
      { id: "inicio", x: 960, y: 440, width: 290, key: true, tall: true },
      { id: "ficha", x: 1315, y: 440, width: 290, tall: true },
      { id: "repro", x: 1670, y: 440, width: 290, key: true, tall: true },
      { id: "vivo", x: 605, y: 780, width: 290, tall: true },
      { id: "aura", x: 960, y: 780, width: 290, key: true, tall: true },
      { id: "sala", x: 1315, y: 780, width: 290, tall: true },
      { id: "juego", x: 1670, y: 780, width: 290, tall: true },
    ],
    arrows: [
      ["enc", "perfil"],
      ["perfil", "inicio"],
      ["inicio", "ficha"],
      ["ficha", "repro"],
      ["inicio", "vivo"],
      ["inicio", "aura"],
      ["aura", "sala"],
      ["sala", "juego"],
    ],
  },
  {
    // Arquitectura.
    nodes: [
      { id: "tv", x: 560, y: 360, width: 340 },
      { id: "cel", x: 960, y: 360, width: 340 },
      { id: "pc", x: 1360, y: 360, width: 340 },
      { id: "app", x: 960, y: 580, width: 1140, key: true, tall: true },
      { id: "cont", x: 330, y: 820, width: 380, tall: true },
      { id: "db", x: 750, y: 820, width: 380, tall: true },
      { id: "rt", x: 1170, y: 820, width: 380, tall: true },
      { id: "ia", x: 1590, y: 820, width: 380, tall: true },
    ],
    arrows: [
      ["tv", "app"],
      ["cel", "app"],
      ["pc", "app"],
      ["app", "cont"],
      ["app", "db"],
      ["app", "rt"],
      ["app", "ia"],
    ],
  },
  {
    // Juego multipantalla.
    nodes: [
      { id: "crea", x: 300, y: 450 },
      { id: "qr", x: 740, y: 450, tall: true },
      { id: "unen", x: 1180, y: 450, tall: true },
      { id: "sync", x: 1620, y: 450, key: true, tall: true },
      { id: "ctrl", x: 1620, y: 780 },
      { id: "tele", x: 1100, y: 780, key: true },
      { id: "pts", x: 580, y: 780 },
    ],
    arrows: [
      ["crea", "qr"],
      ["qr", "unen"],
      ["unen", "sync"],
      ["sync", "ctrl"],
      ["ctrl", "tele"],
      ["tele", "pts"],
    ],
  },
  {
    // Intérprete de señas.
    nodes: [
      { id: "sub", x: 300, y: 400, width: 300 },
      { id: "mic", x: 300, y: 590, width: 300 },
      { id: "txt", x: 300, y: 780, width: 300 },
      { id: "es", x: 760, y: 590, tall: true },
      { id: "lex", x: 1190, y: 590, tall: true },
      { id: "pj", x: 1620, y: 590, key: true, tall: true },
    ],
    arrows: [
      ["sub", "es"],
      ["mic", "es"],
      ["txt", "es"],
      ["es", "lex"],
      ["lex", "pj"],
    ],
  },
  {
    // Gestos con machine learning (nodos un poco más angostos, la acción corrida a la derecha
    // para que las flechas cortas se lean y la columna del medio más junta para que entre).
    nodes: [
      { id: "cam", x: 230, y: 470, width: 280, tall: true },
      { id: "pts", x: 600, y: 470, width: 300, tall: true },
      { id: "geo", x: 980, y: 340, width: 280 },
      { id: "red", x: 980, y: 470, width: 280 },
      { id: "per", x: 980, y: 600, width: 280, key: true },
      { id: "dec", x: 1360, y: 470, width: 300, tall: true },
      { id: "acc", x: 1720, y: 470, width: 260, tall: true },
      { id: "tut", x: 980, y: 790, width: 280, tall: true },
    ],
    arrows: [
      ["cam", "pts"],
      ["pts", "geo"],
      ["pts", "red"],
      ["pts", "per"],
      ["tut", "per"],
      ["geo", "dec"],
      ["red", "dec"],
      ["per", "dec"],
      ["dec", "acc"],
    ],
  },
];

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function nodeBox(node: DiagramNode): Box {
  return {
    x: node.x,
    y: node.y,
    w: node.width ?? NODE_WIDTH,
    h: node.tall ? NODE_HEIGHT_TALL : NODE_HEIGHT,
  };
}

/** Punto del borde de `a` en la recta que va de su centro al centro de `b`. */
export function borderPoint(a: Box, b: { x: number; y: number }): { x: number; y: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return { x: a.x, y: a.y };
  const sx = dx === 0 ? Infinity : a.w / 2 / Math.abs(dx);
  const sy = dy === 0 ? Infinity : a.h / 2 / Math.abs(dy);
  const s = Math.min(sx, sy);
  return { x: a.x + dx * s, y: a.y + dy * s };
}

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Flecha de borde a borde entre dos nodos, separada un poco de cada uno para que la punta no
 * toque la tarjeta.
 */
export function arrowSegment(a: Box, b: Box, gapStart = 10, gapEnd = 16): Segment {
  const p1 = borderPoint(a, b);
  const p2 = borderPoint(b, a);
  const length = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
  const ux = (p2.x - p1.x) / length;
  const uy = (p2.y - p1.y) / length;
  return {
    x1: p1.x + ux * gapStart,
    y1: p1.y + uy * gapStart,
    x2: p2.x - ux * gapEnd,
    y2: p2.y - uy * gapEnd,
  };
}

/** Recuadro que encierra todos los nodos, con margen: el viewBox del SVG. */
export function diagramBounds(layout: DiagramLayout, padding = 24): Box {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of layout.nodes) {
    const box = nodeBox(node);
    minX = Math.min(minX, box.x - box.w / 2);
    minY = Math.min(minY, box.y - box.h / 2);
    maxX = Math.max(maxX, box.x + box.w / 2);
    maxY = Math.max(maxY, box.y + box.h / 2);
  }
  return {
    x: minX - padding,
    y: minY - padding,
    w: maxX - minX + padding * 2,
    h: maxY - minY + padding * 2,
  };
}
