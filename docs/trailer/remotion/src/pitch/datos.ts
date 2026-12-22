/**
 * Todos los textos del pitch de Flow Aura. Para cambiar una frase, un número o completar el
 * recibimiento se edita solo este archivo.
 */
import type { Toma } from "../clips";

export const APERTURA = {
  rotulo: "Pitch de producto",
  bajada: "Una propuesta para el deco de Flow",
};

export const IDEA = {
  primera: "La tele dejó de ser solo para mirar.",
  segunda: "Flow Aura la convierte en el centro de la casa.",
  chips: ["Streaming", "Juegos en familia", "Accesibilidad", "Celular, compu y TV"],
};

export interface Funcion {
  titulo: string;
  resaltar: string[];
  texto: string;
  toma: Toma;
  desde: number;
  velocidad: number;
  /** Las tomas verticales van en un celular. */
  vertical?: boolean;
}

export const FUNCIONES: Funcion[] = [
  {
    titulo: "Cada título tiñe la pantalla",
    resaltar: ["tiñe"],
    texto: "Cada contenido trae su paleta de color y la interfaz cambia con él.",
    toma: "inicio",
    desde: 5.07,
    velocidad: 1.1,
  },
  {
    titulo: "Un reproductor propio",
    resaltar: ["propio"],
    texto: "Velocidad, doblaje y subtítulos a un toque, con preferencias por perfil.",
    toma: "reproductor",
    desde: 1.7,
    velocidad: 1.9,
  },
  {
    titulo: "TV en vivo con guía",
    resaltar: ["vivo"],
    texto: "Los canales en vivo y la grilla de programación, en la misma app.",
    toma: "vivo",
    desde: 0.8,
    velocidad: 1.3,
  },
  {
    titulo: "Se maneja con gestos y voz",
    resaltar: ["gestos", "voz"],
    texto: "Gestos de la mano frente a la cámara y comandos de voz para navegar y reproducir.",
    toma: "gestos",
    desde: 1.6,
    velocidad: 1.7,
  },
  {
    titulo: "Juegos con el celular de control",
    resaltar: ["celular"],
    texto: "Ludo, Generala, Trivia y más: la familia juega en la tele, cada uno desde su celular.",
    toma: "celulares-tv",
    desde: 1.6,
    velocidad: 1.9,
  },
  {
    titulo: "Intérprete de lengua de señas",
    resaltar: ["señas"],
    texto: "Un personaje 3D pasa los subtítulos a señas, pensado para chicos sordos. En desarrollo.",
    toma: "senas-mora",
    desde: 0.3,
    velocidad: 1,
    vertical: true,
  },
];

export const AGENTES = {
  titulo: "Construido con agentes de IA",
  bajada: "Un agente principal coordina subagentes especializados; el equipo dirige y valida.",
  centro: { nombre: "Claude Code", rol: "Agente principal: planifica, programa y verifica" },
  nodos: [
    { nombre: "Subagentes en paralelo", rol: "Una función por agente, al mismo tiempo" },
    { nombre: "Exploración", rol: "Recorre el código y la documentación" },
    { nombre: "Revisión", rol: "Busca errores antes de cada entrega" },
    { nombre: "Pruebas automáticas", rol: "Celular, compu y TV con Playwright" },
    { nombre: "Video", rol: "Tráilers y pitch hechos con código (Remotion)" },
    { nombre: "Equipo", rol: "Idea, dirección de producto y validación" },
  ],
};

export const STACK = {
  titulo: "El stack",
  grupos: [
    { nombre: "Frontend", items: ["Next.js 16", "React 19", "TypeScript", "Tailwind CSS 4"] },
    { nombre: "3D y motion", items: ["three.js", "React Three Fiber", "Motion"] },
    { nombre: "IA en el equipo", items: ["MediaPipe", "face-api", "Modelo personal de gestos"] },
    { nombre: "Video", items: ["Shaka Player", "HLS", "DASH"] },
    { nombre: "Datos y tiempo real", items: ["PostgreSQL", "Prisma 7", "Zod", "WebSocket"] },
    { nombre: "Calidad", items: ["Vitest", "Playwright", "Storybook", "axe"] },
  ],
  pie: "App instalable (PWA) · Español e inglés · Una sola base de código para celular, compu y TV",
};

export interface Prompt {
  etiqueta: string;
  texto: string;
}

/** Los pedidos que guiaron el proyecto, reescritos en limpio. */
export const PROMPTS: Prompt[] = [
  {
    etiqueta: "Base del producto",
    texto:
      "Construí una plataforma de streaming premium, con TV en vivo y on demand, en una sola base de código para celular, computadora y Smart TV. Sumá motion graphics, 3D, control por gestos y un juego cooperativo para la familia. Trabajá por fases: cada una se termina, se prueba y se documenta antes de seguir.",
  },
  {
    etiqueta: "Experiencia",
    texto:
      "Mejorá los juegos y la ficha de cada título. Sumá al reproductor control de velocidad, doblaje y subtítulos, y un intérprete de lengua de señas pensado para chicos sordos.",
  },
  {
    etiqueta: "Señas con IA",
    texto:
      "Desarrollá el motor de señas a partir del audio, con machine learning, y mejorá el modelado 3D de los personajes para que las manos se lean con claridad.",
  },
  {
    etiqueta: "Documentación",
    texto:
      "Escribí el manual completo de la app y un roadmap con una propuesta de arquitectura de microservicios. Generá además un prompt integral de la app actual, con telemetría opcional.",
  },
  {
    etiqueta: "Video",
    texto: "Producí un tráiler promocional con imágenes reales de la app en modo demo, editado al ritmo de la música.",
  },
];

export const NUMEROS = {
  titulo: "En números",
  items: [
    { valor: 9, antes: "", despues: "", unidad: "días de desarrollo" },
    { valor: 65, antes: "", despues: "", unidad: "commits" },
    { valor: 130, antes: "+", despues: " mil", unidad: "líneas de código" },
    { valor: 168, antes: "", despues: "", unidad: "archivos de pruebas" },
    { valor: 26, antes: "", despues: "", unidad: "documentos técnicos" },
    { valor: 3, antes: "", despues: "", unidad: "pantallas: celular, compu y TV" },
  ],
};

export const VALOR = {
  titulo: "El valor",
  tarjetas: [
    { titulo: "Más tiempo en la plataforma", texto: "Niveles, rachas, logros y Watch Party convierten mirar en un hábito." },
    { titulo: "La tele, centro de la familia", texto: "Juegos multipantalla con el celular como control." },
    { titulo: "Accesible para todos", texto: "Señas, voz y gestos para que nadie quede afuera." },
    { titulo: "Una sola base de código", texto: "Celular, compu y TV con el mismo producto: menos costo de desarrollo y mantenimiento." },
  ],
};

export const DIFERENCIAL = {
  titulo: "El diferencial",
  lineas: [
    { texto: "Gestos y reconocimiento facial que corren en el equipo, sin mandar imágenes a la nube.", resaltar: ["equipo"] },
    { texto: "Juegos en la tele con el celular de control, sin hardware extra.", resaltar: ["celular"] },
    { texto: "Un intérprete de señas integrado al reproductor.", resaltar: ["señas"] },
    { texto: "Diseño premium pensado primero para la TV.", resaltar: ["TV"] },
  ],
};

/**
 * Recibimiento: TEXTOS DE EJEMPLO. Reemplazalos por comentarios y datos reales antes de
 * mostrar el video, y poné `completar: false` para sacar las marcas de "completar".
 */
export const RECIBIMIENTO = {
  titulo: "Cómo lo recibieron",
  completar: true,
  citas: [
    { texto: "[Comentario real de alguien que lo vio]", autor: "[Nombre, rol]" },
    { texto: "[Otro comentario real]", autor: "[Nombre, rol]" },
    { texto: "[Un tercer comentario real]", autor: "[Nombre, rol]" },
  ],
  datos: [
    { valor: "[N]", texto: "personas lo probaron" },
    { valor: "[N]", texto: "equipos interesados" },
  ],
};

export const CIERRE = {
  remate: "Gracias.",
  bajada: "La próxima vez que nos juntemos, lo vemos en vivo.",
  enlace: "toti-gauna.github.io/Flow-aura",
  avisos: [
    "Propuesta en desarrollo. Prototipo no oficial: las marcas pertenecen a sus titulares.",
    "Imágenes reales de la app en modo demo; títulos y catálogo de demostración.",
  ],
};
