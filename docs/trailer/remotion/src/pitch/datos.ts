/**
 * Todos los textos del pitch de Flow Aura (video y slides de la app). Para cambiar una frase,
 * un número, un enlace o completar el recibimiento se edita solo este archivo.
 *
 * El orden y la duración de cada escena (en compases de 2 s, a 120 BPM) están en ESCENAS_PITCH,
 * al final.
 */
import type { Toma } from "../clips";

export const ENLACES = {
  app: "https://toti-gauna.github.io/Flow-aura/",
  documentacion: "https://github.com/Toti-Gauna/Flow-aura/tree/main/docs",
  agentes: "https://github.com/Toti-Gauna/agents",
};

export const APERTURA = {
  rotulo: "Portfolio de productos TSOFT",
  bajada: "Una propuesta para el deco de Flow",
  portfolio: "Parte del portfolio que TSOFT le brinda al cliente para vender los productos que creamos.",
};

export const OPORTUNIDAD = {
  seccion: "La oportunidad",
  frases: [
    { texto: "Las plataformas de streaming se parecen cada vez más.", resaltar: ["parecen"] },
    { texto: "Mismo catálogo, misma grilla, mismo control remoto.", resaltar: ["mismo", "misma"] },
    { texto: "La diferencia ya no está en qué mirás, sino en cómo lo vivís.", resaltar: ["cómo", "vivís"] },
  ],
};

export const SOLUCION = {
  seccion: "La propuesta",
  titulo: "Flow Aura convierte el deco en el centro de la casa.",
  resaltar: ["centro", "casa"],
  pilares: [
    { titulo: "Mirar", texto: "Streaming premium, TV en vivo y un reproductor propio." },
    { titulo: "Jugar", texto: "17 juegos, en familia y con el celular de control." },
    { titulo: "Incluir", texto: "Voz, gestos e intérprete de lengua de señas." },
  ],
};

export interface Capitulo {
  numero: string;
  titulo: string;
  bajada: string;
}

export const CAPITULOS: Record<string, Capitulo> = {
  producto: { numero: "01", titulo: "El producto", bajada: "Qué puede hacer hoy" },
  funciona: { numero: "02", titulo: "Cómo funciona", bajada: "Recorrido, arquitectura y flujos" },
  construimos: { numero: "03", titulo: "Cómo lo construimos", bajada: "Claude Code en la nube, agentes, repos, stack y calidad" },
  porque: { numero: "04", titulo: "Por qué Flow Aura", bajada: "Valor, diferencial y próximos pasos" },
};

export interface Funcion {
  titulo: string;
  resaltar: string[];
  texto: string;
  puntos: string[];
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
    texto: "Cada contenido trae su paleta de color y toda la interfaz cambia con él.",
    puntos: ["Paleta extraída del arte", "Contraste accesible", "Rails, hero y Top 10 en 3D"],
    toma: "inicio",
    desde: 5.07,
    velocidad: 1.1,
  },
  {
    titulo: "Pensada para el deco",
    resaltar: ["deco"],
    texto: "Se maneja entera con flechas, OK y Atrás. El foco siempre se ve y nunca se pierde.",
    puntos: ["Interfaz de 10 pies", "Activación de la TV por código y QR", "Perfiles con PIN o con la cara"],
    toma: "tele",
    desde: 0.6,
    velocidad: 1.1,
  },
  {
    titulo: "Un reproductor propio",
    resaltar: ["propio"],
    texto: "Velocidad, doblaje y subtítulos a un toque, con preferencias guardadas por perfil.",
    puntos: ["HLS y DASH con Shaka Player", "Apariencia de subtítulos", "Teclas y control remoto"],
    toma: "reproductor",
    desde: 1.7,
    velocidad: 1.9,
  },
  {
    titulo: "TV en vivo con guía",
    resaltar: ["vivo"],
    texto: "Los canales en vivo y la grilla de programación, dentro de la misma experiencia.",
    puntos: ["Guía por horario", "Cambio de canal inmediato", "Mismo reproductor"],
    toma: "vivo",
    desde: 0.8,
    velocidad: 1.3,
  },
  {
    titulo: "Gestos con ML que aprende",
    resaltar: ["aprende"],
    texto: "La mano frente a la cámara mueve el puntero y elige. Un modelo de machine learning aprende cómo hace cada gesto esa persona.",
    puntos: ["Modelo personal entrenado en el equipo", "Se adapta a cada mano mientras se usa", "Sin hardware extra ni imágenes en la nube"],
    toma: "gestos",
    desde: 1.6,
    velocidad: 1.7,
  },
  {
    titulo: "Y con la voz",
    resaltar: ["voz"],
    texto: "Navegar, buscar, abrir un título por su nombre y manejar el reproductor hablando.",
    puntos: ["Palabra clave «Aura»", "Búsqueda por voz", "Control del reproductor"],
    toma: "voz",
    desde: 0.3,
    velocidad: 1,
  },
  {
    titulo: "Juegos con el celular de control",
    resaltar: ["celular"],
    texto: "La tele es el tablero y cada celular, un control. Se entra escaneando un QR.",
    puntos: ["Ludo, Generala, Trivia y más", "Aura Flow cooperativo", "Garabato en línea"],
    toma: "celulares-tv",
    desde: 1.6,
    velocidad: 1.9,
  },
  {
    titulo: "Juegos con el cuerpo",
    resaltar: ["cuerpo"],
    texto: "Vuelo y Autos en 3D, Sable, Esquive o Guantes: se juegan moviéndose frente a la cámara.",
    puntos: ["Sensor de movimiento", "Efectos de impacto", "3D con versión 2D"],
    toma: "vuelo",
    desde: 0.2,
    velocidad: 1.1,
  },
  {
    titulo: "Intérprete de lengua de señas",
    resaltar: ["señas"],
    texto: "Un personaje 3D pasa a señas los subtítulos, la voz o un texto. Pensado para chicos sordos.",
    puntos: ["Sincronizado con el video", "Desde subtítulos o micrófono", "Borrador a validar con la comunidad"],
    toma: "senas-mora",
    desde: 0.3,
    velocidad: 1,
    vertical: true,
  },
];

/* ---------- Diagramas de flujo ---------- */

export interface Nodo {
  id: string;
  titulo: string;
  texto?: string;
  /** Centro en el lienzo de 1920×1080. */
  x: number;
  y: number;
  ancho?: number;
  /** Nodo destacado (borde y título con el degradé). */
  clave?: boolean;
}

export interface Diagrama {
  seccion: string;
  titulo: string;
  resaltar: string[];
  nodos: Nodo[];
  /** Flechas entre nodos (por id), en el orden en que se dibujan. */
  flechas: [string, string][];
  nota?: string;
}

export const DIAGRAMAS: Diagrama[] = [
  {
    seccion: "Recorrido del usuario",
    titulo: "Del encendido al juego en familia",
    resaltar: ["familia"],
    nodos: [
      { id: "enc", titulo: "Enciende el deco", texto: "Intro de marca", x: 250, y: 440 },
      { id: "perfil", titulo: "Elige su perfil", texto: "PIN o la cara", x: 605, y: 440 },
      { id: "inicio", titulo: "Inicio con aura", texto: "Cada título tiñe la pantalla", x: 960, y: 440, clave: true },
      { id: "ficha", titulo: "Ficha simple", texto: "Una acción principal", x: 1315, y: 440 },
      { id: "repro", titulo: "Reproductor", texto: "Doblaje, subtítulos y señas", x: 1670, y: 440, clave: true },
      { id: "vivo", titulo: "TV en vivo", texto: "Canales y guía", x: 605, y: 780 },
      { id: "aura", titulo: "Aura: juegos", texto: "17 juegos", x: 960, y: 780, clave: true },
      { id: "sala", titulo: "Sala con QR", texto: "Los celulares se unen", x: 1315, y: 780 },
      { id: "juego", titulo: "Juego en la tele", texto: "Celulares de control", x: 1670, y: 780 },
    ],
    flechas: [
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
    seccion: "Arquitectura",
    titulo: "Una sola base de código, tres pantallas",
    resaltar: ["sola"],
    nodos: [
      { id: "tv", titulo: "Deco y Smart TV", x: 560, y: 360, ancho: 340 },
      { id: "cel", titulo: "Celular", x: 960, y: 360, ancho: 340 },
      { id: "pc", titulo: "Compu", x: 1360, y: 360, ancho: 340 },
      { id: "app", titulo: "App Next.js 16 instalable", texto: "Server Components · navegación espacial · español e inglés", x: 960, y: 580, ancho: 1140, clave: true },
      { id: "cont", titulo: "Contenido", texto: "TMDB o catálogo demo", x: 330, y: 820, ancho: 380 },
      { id: "db", titulo: "Cuentas y perfiles", texto: "PostgreSQL + Prisma", x: 750, y: 820, ancho: 380 },
      { id: "rt", titulo: "Servicio realtime", texto: "WebSocket: salas y Watch Party", x: 1170, y: 820, ancho: 380 },
      { id: "ia", titulo: "IA en el equipo", texto: "Gestos, cara y señas 3D", x: 1590, y: 820, ancho: 380 },
    ],
    flechas: [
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
    seccion: "Flujo de juego multipantalla",
    titulo: "La tele es el tablero, el celular es el control",
    resaltar: ["tablero", "control"],
    nodos: [
      { id: "crea", titulo: "La tele crea la sala", x: 300, y: 450 },
      { id: "qr", titulo: "Muestra un QR", texto: "y un código corto", x: 740, y: 450 },
      { id: "unen", titulo: "Los celulares se unen", texto: "sin instalar nada", x: 1180, y: 450 },
      { id: "sync", titulo: "El servidor sincroniza", texto: "y es la autoridad", x: 1620, y: 450, clave: true },
      { id: "ctrl", titulo: "Cada celular es un control", x: 1620, y: 780 },
      { id: "tele", titulo: "La tele muestra el juego", x: 1100, y: 780, clave: true },
      { id: "pts", titulo: "Puntos, logros y racha", x: 580, y: 780 },
    ],
    flechas: [
      ["crea", "qr"],
      ["qr", "unen"],
      ["unen", "sync"],
      ["sync", "ctrl"],
      ["ctrl", "tele"],
      ["tele", "pts"],
    ],
  },
  {
    seccion: "Flujo del intérprete de señas",
    titulo: "De lo que se dice a las manos del personaje",
    resaltar: ["manos"],
    nodos: [
      { id: "sub", titulo: "Subtítulos", x: 300, y: 400, ancho: 300 },
      { id: "mic", titulo: "Micrófono", x: 300, y: 590, ancho: 300 },
      { id: "txt", titulo: "Texto", x: 300, y: 780, ancho: 300 },
      { id: "es", titulo: "Texto en español", texto: "sincronizado con el video", x: 760, y: 590 },
      { id: "lex", titulo: "Léxico de señas", texto: "y deletreo de lo desconocido", x: 1190, y: 590 },
      { id: "pj", titulo: "Personaje 3D", texto: "anima manos, brazos y cara", x: 1620, y: 590, clave: true },
    ],
    flechas: [
      ["sub", "es"],
      ["mic", "es"],
      ["txt", "es"],
      ["es", "lex"],
      ["lex", "pj"],
    ],
    nota: "Borrador sin validar: se revisa con personas sordas e intérpretes de LSA antes de mostrarlo a chicos.",
  },
  {
    seccion: "Gestos con machine learning",
    titulo: "Un reconocimiento que aprende de cada persona",
    resaltar: ["aprende"],
    nodos: [
      { id: "cam", titulo: "Cámara", texto: "Sin guardar imágenes", x: 230, y: 470 },
      { id: "pts", titulo: "21 puntos de la mano", texto: "MediaPipe, en el equipo", x: 600, y: 470 },
      { id: "geo", titulo: "Geometría", x: 980, y: 330 },
      { id: "red", titulo: "Red de gestos", x: 980, y: 470 },
      { id: "per", titulo: "Modelo personal", x: 980, y: 610, clave: true },
      { id: "dec", titulo: "Decisión suavizada", texto: "Votos, memoria y margen", x: 1360, y: 470 },
      { id: "acc", titulo: "Acción", texto: "Mover, elegir, volver", x: 1700, y: 470, ancho: 300 },
      { id: "tut", titulo: "Tutorial", texto: "24 muestras por pose", x: 980, y: 840 },
    ],
    flechas: [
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
    nota: "Aprende la mano de cada persona y se guarda solo en su equipo: más precisión en cada uso, sin mandar imágenes a la nube.",
  },
];

/** Cómo trabajamos: agentes con SDD sobre Claude Code en la nube, la app y el tráiler en paralelo. */
export const NUBE = {
  seccion: "Cómo trabajamos",
  titulo: "Agentes con SDD: de cero a demo en 1 día",
  resaltar: ["SDD", "1", "día"],
  origen: { titulo: "Especificación (SDD)", texto: "Alcance, fases y criterio de salida, antes del código" },
  carriles: [
    { titulo: "Agentes de producto", pasos: ["Fundaciones y arquitectura", "Funciones por fases", "Pruebas y documentación"] },
    { titulo: "trailer-arquitect", pasos: ["Relevamiento de la UI real", "Dirección creativa y storyboard", "Sonido, render y control de calidad"] },
  ],
  resultado: { valor: "1 día", texto: "MVP con demo completa" },
  nota: "Claude Code en la nube con Opus · sirve para proyectos nuevos desde cero o para sumarse a proyectos existentes",
};

/* ---------- Cómo lo construimos ---------- */

export const AGENTES = {
  seccion: "Equipo de agentes de IA",
  titulo: "Un agente especialista para cada área",
  resaltar: ["especialista"],
  bajada: "Agentes propios con SDD: crean un proyecto desde cero por fases, incluido el tráiler, o se suman a uno existente. Para Claude Code, Codex y GitHub Copilot.",
  centro: { nombre: "Claude Code", rol: "Orquesta, programa y verifica" },
  nodos: [
    { nombre: "trailer-arquitect", rol: "Tráilers y pitch con la UI real" },
    { nombre: "frontend-architect", rol: "App en celular, compu y TV" },
    { nombre: "backend-architect", rol: "Cuentas, API y tiempo real" },
    { nombre: "game-arquitect", rol: "Juegos 3D y multipantalla" },
    { nombre: "cybersecurity-arquitect", rol: "Auditoría de seguridad OWASP" },
    { nombre: "documentation-agent", rol: "Manual, roadmap y guías" },
    { nombre: "eclipse-ux-ui", rol: "Flujos, motion y accesibilidad" },
    { nombre: "eclipse-design", rol: "Lenguaje visual premium" },
  ],
};

export const REPOS = {
  seccion: "Repositorios y documentación",
  titulo: "Todo documentado y versionado",
  resaltar: ["documentado"],
  repos: [
    { nombre: "Toti-Gauna/Flow-aura", texto: "La app, el servicio realtime, los tráilers y este pitch.", etiqueta: "Público" },
    { nombre: "Toti-Gauna/agents", texto: "El equipo de agentes con sus skills, para tres plataformas.", etiqueta: "Privado" },
    { nombre: "Toti-Gauna/clapy", texto: "Biblioteca de motion graphics para videos hechos con IA.", etiqueta: "Público" },
  ],
  docs: [
    "Manual",
    "Roadmap",
    "Arquitectura",
    "Reproductor",
    "Gestos",
    "Voz",
    "Señas",
    "Juegos",
    "Aura Flow",
    "Cuentas",
    "Biometría",
    "Accesibilidad",
    "PWA",
    "TV",
    "Performance",
    "Design system",
    "Motion",
    "Watch Party",
  ],
  pie: "26 documentos técnicos y un prompt para reconstruir toda la plataforma desde cero.",
};

export const STACK = {
  seccion: "Tecnología",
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

export const CALIDAD = {
  seccion: "Calidad y números",
  titulo: "Hecho para escalar",
  resaltar: ["escalar"],
  numeros: [
    { valor: 1, antes: "", despues: "", unidad: "día hasta el MVP con demo" },
    { valor: 9, antes: "", despues: "", unidad: "días hasta esta versión" },
    { valor: 130, antes: "+", despues: " mil", unidad: "líneas de código" },
    { valor: 168, antes: "", despues: "", unidad: "archivos de pruebas" },
    { valor: 17, antes: "", despues: "", unidad: "juegos" },
    { valor: 26, antes: "", despues: "", unidad: "documentos técnicos" },
  ],
  controles: [
    "Lint, tipos, pruebas y build en cada cambio",
    "Pruebas de punta a punta en celular, compu y TV",
    "Accesibilidad auditada con axe",
    "Presupuesto de JavaScript por ruta",
  ],
};

/* ---------- Por qué Flow Aura ---------- */

export const VALOR = {
  seccion: "Valor para el negocio",
  titulo: "Lo que aporta",
  resaltar: ["aporta"],
  tarjetas: [
    { titulo: "Diferencia al deco", texto: "Una experiencia propia, más allá del catálogo: interfaz viva, juegos y accesibilidad." },
    { titulo: "Más tiempo en la plataforma", texto: "Niveles, rachas, misiones, logros y Watch Party convierten mirar en un hábito." },
    { titulo: "La familia frente a la tele", texto: "Juegos multipantalla con el celular de control, sin comprar hardware." },
    { titulo: "Inclusión real", texto: "Voz, gestos, subtítulos configurables e intérprete de señas." },
    { titulo: "Menos costo de desarrollo", texto: "Una sola base de código para celular, compu y TV." },
    { titulo: "Velocidad de entrega", texto: "Claude Code en la nube y agentes en paralelo: MVP con demo completa en 1 día." },
  ],
};

export const COMPARACION = {
  seccion: "El diferencial",
  titulo: "Experiencia típica vs. Flow Aura",
  resaltar: ["Flow", "Aura"],
  columnas: ["", "Experiencia típica", "Flow Aura"],
  filas: [
    ["Navegación", "Control remoto", "Control, gestos y voz"],
    ["Interfaz", "Catálogo estático", "Cada título tiñe la interfaz, 3D y motion"],
    ["Social", "Mirar de a uno", "Watch Party y juegos con el celular"],
    ["Accesibilidad", "Subtítulos", "Subtítulos, doblaje, voz e intérprete de señas"],
    ["Entretenimiento", "Solo video", "17 juegos en familia, en la misma app"],
    ["Plataformas", "Una app por equipo", "Una sola base de código"],
  ],
};

export const ROADMAP = {
  seccion: "Próximos pasos",
  titulo: "Del prototipo al deco",
  resaltar: ["deco"],
  pasos: [
    { titulo: "Empaquetado para TV", texto: "Deco, Tizen, webOS y Android TV" },
    { titulo: "Pruebas en equipos reales", texto: "TVs, cámaras, micrófonos y audio" },
    { titulo: "Validación de señas", texto: "Con personas sordas e intérpretes de LSA" },
    { titulo: "Legal y privacidad", texto: "Menores, biometría y consentimiento" },
    { titulo: "Microservicios", texto: "Migración por etapas, sin cortar el servicio" },
    { titulo: "Contenido real", texto: "Multi-audio, subtítulos reales y DRM" },
  ],
};

/**
 * Recibimiento: devoluciones de quienes vieron la demo. Con `completar: true` las tarjetas
 * se marcan como texto de ejemplo.
 */
export const RECIBIMIENTO = {
  seccion: "Primeras devoluciones",
  titulo: "Cómo lo recibieron",
  completar: false,
  citas: [
    { texto: "Muy innovador.", autor: "PMs de Personal" },
    { texto: "¡Increíble!", autor: "PO de Personal" },
    { texto: "Una propuesta increíble.", autor: "Gerente" },
  ],
  datos: [] as { valor: string; texto: string }[],
};

export const CIERRE = {
  remate: "Gracias.",
  bajada: "Un producto más del portfolio que TSOFT pone a disposición del cliente.",
  qrs: [
    { titulo: "Probá la app", url: ENLACES.app, texto: "toti-gauna.github.io/Flow-aura" },
    { titulo: "Documentación", url: ENLACES.documentacion, texto: "github.com/Toti-Gauna/Flow-aura" },
    { titulo: "Agentes", url: ENLACES.agentes, texto: "github.com/Toti-Gauna/agents" },
  ],
  avisos: [
    "Propuesta en desarrollo. Prototipo no oficial: las marcas pertenecen a sus titulares.",
    "Imágenes reales de la app en modo demo; títulos y catálogo de demostración.",
  ],
};
