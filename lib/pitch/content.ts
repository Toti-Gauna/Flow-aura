import { defineCopy } from "@/lib/i18n/copy";

/**
 * Textos del pitch de Flow Aura en slides (el botón "Pitch" de la app). Son los mismos del
 * video del pitch (docs/trailer/remotion/src/pitch/datos.ts), copiados acá porque ese paquete
 * es aparte: si cambia una frase allá, se cambia también acá (y su traducción).
 *
 * Lo que no se traduce (enlaces, posición de los nodos de los diagramas) vive afuera del
 * catálogo de textos, en constantes compartidas por los dos idiomas.
 */

export const PITCH_LINKS = {
  app: "https://toti-gauna.github.io/Flow-aura/",
  docs: "https://github.com/Toti-Gauna/Flow-aura/tree/main/docs",
  agents: "https://github.com/Toti-Gauna/agents",
} as const;

export type PitchChapterId = "product" | "how" | "built" | "why";

export interface PitchChapter {
  number: string;
  title: string;
  subtitle: string;
}

/** Un texto con las palabras que se pintan con el degradé de marca. */
export interface Highlighted {
  text: string;
  highlight: readonly string[];
}

export interface PitchFeature extends Highlighted {
  body: string;
  points: readonly string[];
}

export interface PitchDiagramText extends Highlighted {
  section: string;
  /** Título y bajada de cada nodo, por id (los ids están en DIAGRAM_LAYOUTS). */
  nodes: Readonly<Record<string, { title: string; text?: string }>>;
  note?: string;
}

export interface PitchCopy {
  ui: {
    launcher: string;
    launcherLabel: string;
    title: string;
    description: string;
    previous: string;
    next: string;
    close: string;
    progress: string;
    slide: string;
    counter: (current: number, total: number, title: string) => string;
    hintKeys: string;
    hintRemote: string;
    scrollDiagram: string;
    connections: string;
    connection: (from: string, to: string) => string;
    complete: string;
    qr: (title: string) => string;
    agenda: string;
    documentation: string;
    checksTitle: string;
    flowAura: string;
  };
  /** `portfolio`: de quién es la propuesta (va debajo del subtítulo de la portada). */
  opening: { eyebrow: string; subtitle: Highlighted; portfolio: string };
  opportunity: { section: string; phrases: readonly Highlighted[] };
  proposal: {
    section: string;
    title: Highlighted;
    pillars: readonly { title: string; text: string }[];
  };
  chapters: Readonly<Record<PitchChapterId, PitchChapter>>;
  features: readonly PitchFeature[];
  diagrams: readonly PitchDiagramText[];
  /** Cómo se hizo: Claude Code en la nube con Opus, la app y el tráiler en paralelo. */
  cloud: {
    section: string;
    title: Highlighted;
    origin: { title: string; text: string };
    lanes: readonly { title: string; steps: readonly string[] }[];
    result: { value: string; text: string };
    note: string;
  };
  agents: {
    section: string;
    title: Highlighted;
    subtitle: string;
    hub: { name: string; role: string };
    members: readonly { name: string; role: string }[];
  };
  repos: {
    section: string;
    title: Highlighted;
    repos: readonly { name: string; text: string; tag: string; visibility: "public" | "private" }[];
    docs: readonly string[];
    footer: string;
  };
  stack: {
    section: string;
    title: Highlighted;
    groups: readonly { name: string; items: readonly string[] }[];
    footer: string;
  };
  prompts: {
    section: string;
    title: Highlighted;
    items: readonly { label: string; text: string }[];
  };
  quality: {
    section: string;
    title: Highlighted;
    numbers: readonly { value: number; before: string; after: string; unit: string }[];
    checks: readonly string[];
  };
  value: {
    section: string;
    title: Highlighted;
    cards: readonly { title: string; text: string }[];
  };
  comparison: {
    section: string;
    title: Highlighted;
    columns: readonly [string, string, string];
    rows: readonly (readonly [string, string, string])[];
  };
  roadmap: {
    section: string;
    title: Highlighted;
    steps: readonly { title: string; text: string }[];
  };
  /**
   * Recibimiento: devoluciones de quienes vieron la demo. Con `placeholder: true` las tarjetas
   * se marcan con borde punteado y "Completar" (textos de ejemplo).
   */
  reception: {
    section: string;
    title: Highlighted;
    placeholder: boolean;
    quotes: readonly { text: string; author: string }[];
    data: readonly { value: string; text: string }[];
    note: string;
  };
  closing: {
    title: Highlighted;
    subtitle: string;
    qrs: readonly { title: string; url: string; text: string }[];
    notices: readonly string[];
  };
}

export const PITCH = defineCopy<PitchCopy>({
  es: {
    ui: {
      launcher: "Pitch",
      launcherLabel: "Pitch de Flow Aura",
      title: "Pitch de Flow Aura",
      description:
        "Presentación en diapositivas. Las flechas izquierda y derecha pasan de una a otra; Escape la cierra.",
      previous: "Anterior",
      next: "Siguiente",
      close: "Cerrar el pitch",
      progress: "Avance del pitch",
      slide: "diapositiva",
      counter: (current, total, title) => `Diapositiva ${current} de ${total}: ${title}`,
      hintKeys: "← → para pasar · Esc para salir",
      hintRemote: "◀ ▶ para pasar · Atrás para salir",
      scrollDiagram: "Deslizá para ver el diagrama completo",
      connections: "Conexiones del diagrama",
      connection: (from, to) => `${from} lleva a ${to}`,
      complete: "Completar",
      qr: (title) => `Código QR: ${title}`,
      agenda: "Agenda",
      documentation: "Documentación",
      checksTitle: "En cada cambio",
      flowAura: "Flow Aura",
    },
    opening: {
      eyebrow: "Portfolio de productos TSOFT",
      subtitle: { text: "Una propuesta para el deco de Flow", highlight: ["deco", "Flow"] },
      portfolio:
        "Parte del portfolio que TSOFT le brinda al cliente para vender los productos que creamos.",
    },
    opportunity: {
      section: "La oportunidad",
      phrases: [
        { text: "Las plataformas de streaming se parecen cada vez más.", highlight: ["parecen"] },
        {
          text: "Mismo catálogo, misma grilla, mismo control remoto.",
          highlight: ["mismo", "misma"],
        },
        {
          text: "La diferencia ya no está en qué mirás, sino en cómo lo vivís.",
          highlight: ["cómo", "vivís"],
        },
      ],
    },
    proposal: {
      section: "La propuesta",
      title: {
        text: "Flow Aura convierte el deco en el centro de la casa.",
        highlight: ["centro", "casa"],
      },
      pillars: [
        { title: "Mirar", text: "Streaming premium, TV en vivo y un reproductor propio." },
        { title: "Jugar", text: "17 juegos, en familia y con el celular de control." },
        { title: "Incluir", text: "Voz, gestos e intérprete de lengua de señas." },
      ],
    },
    chapters: {
      product: { number: "01", title: "El producto", subtitle: "Qué puede hacer hoy" },
      how: { number: "02", title: "Cómo funciona", subtitle: "Recorrido, arquitectura y flujos" },
      built: {
        number: "03",
        title: "Cómo lo construimos",
        subtitle: "Claude Code en la nube, agentes, repos, stack y calidad",
      },
      why: {
        number: "04",
        title: "Por qué Flow Aura",
        subtitle: "Valor, diferencial y próximos pasos",
      },
    },
    features: [
      {
        text: "Cada título tiñe la pantalla",
        highlight: ["tiñe"],
        body: "Cada contenido trae su paleta de color y toda la interfaz cambia con él.",
        points: ["Paleta extraída del arte", "Contraste accesible", "Rails, hero y Top 10 en 3D"],
      },
      {
        text: "Pensada para el deco",
        highlight: ["deco"],
        body: "Se maneja entera con flechas, OK y Atrás. El foco siempre se ve y nunca se pierde.",
        points: [
          "Interfaz de 10 pies",
          "Activación de la TV por código y QR",
          "Perfiles con PIN o con la cara",
        ],
      },
      {
        text: "Un reproductor propio",
        highlight: ["propio"],
        body: "Velocidad, doblaje y subtítulos a un toque, con preferencias guardadas por perfil.",
        points: [
          "HLS y DASH con Shaka Player",
          "Apariencia de subtítulos",
          "Teclas y control remoto",
        ],
      },
      {
        text: "TV en vivo con guía",
        highlight: ["vivo"],
        body: "Los canales en vivo y la grilla de programación, dentro de la misma experiencia.",
        points: ["Guía por horario", "Cambio de canal inmediato", "Mismo reproductor"],
      },
      {
        text: "Gestos con ML que aprende",
        highlight: ["aprende"],
        body: "La mano frente a la cámara mueve el puntero y elige. Un modelo de machine learning aprende cómo hace cada gesto esa persona.",
        points: [
          "Modelo personal entrenado en el equipo",
          "Se adapta a cada mano mientras se usa",
          "Sin hardware extra ni imágenes en la nube",
        ],
      },
      {
        text: "Y con la voz",
        highlight: ["voz"],
        body: "Navegar, buscar, abrir un título por su nombre y manejar el reproductor hablando.",
        points: ["Palabra clave «Aura»", "Búsqueda por voz", "Control del reproductor"],
      },
      {
        text: "Juegos con el celular de control",
        highlight: ["celular"],
        body: "La tele es el tablero y cada celular, un control. Se entra escaneando un QR.",
        points: ["Ludo, Generala, Trivia y más", "Aura Flow cooperativo", "Garabato en línea"],
      },
      {
        text: "Juegos con el cuerpo",
        highlight: ["cuerpo"],
        body: "Vuelo y Autos en 3D, Sable, Esquive o Guantes: se juegan moviéndose frente a la cámara.",
        points: ["Sensor de movimiento", "Efectos de impacto", "3D con versión 2D"],
      },
      {
        text: "Intérprete de lengua de señas",
        highlight: ["señas"],
        body: "Un personaje 3D pasa a señas los subtítulos, la voz o un texto. Pensado para chicos sordos.",
        points: [
          "Sincronizado con el video",
          "Desde subtítulos o micrófono",
          "Borrador a validar con la comunidad",
        ],
      },
    ],
    diagrams: [
      {
        section: "Recorrido del usuario",
        text: "Del encendido al juego en familia",
        highlight: ["familia"],
        nodes: {
          enc: { title: "Enciende el deco", text: "Intro de marca" },
          perfil: { title: "Elige su perfil", text: "PIN o la cara" },
          inicio: { title: "Inicio con aura", text: "Cada título tiñe la pantalla" },
          ficha: { title: "Ficha simple", text: "Una acción principal" },
          repro: { title: "Reproductor", text: "Doblaje, subtítulos y señas" },
          vivo: { title: "TV en vivo", text: "Canales y guía" },
          aura: { title: "Aura: juegos", text: "17 juegos" },
          sala: { title: "Sala con QR", text: "Los celulares se unen" },
          juego: { title: "Juego en la tele", text: "Celulares de control" },
        },
      },
      {
        section: "Arquitectura",
        text: "Una sola base de código, tres pantallas",
        highlight: ["sola"],
        nodes: {
          tv: { title: "Deco y Smart TV" },
          cel: { title: "Celular" },
          pc: { title: "Compu" },
          app: {
            title: "App Next.js 16 instalable",
            text: "Server Components · navegación espacial · español e inglés",
          },
          cont: { title: "Contenido", text: "TMDB o catálogo demo" },
          db: { title: "Cuentas y perfiles", text: "PostgreSQL + Prisma" },
          rt: { title: "Servicio realtime", text: "WebSocket: salas y Watch Party" },
          ia: { title: "IA en el equipo", text: "Gestos, cara y señas 3D" },
        },
      },
      {
        section: "Flujo de juego multipantalla",
        text: "La tele es el tablero, el celular es el control",
        highlight: ["tablero", "control"],
        nodes: {
          crea: { title: "La tele crea la sala" },
          qr: { title: "Muestra un QR", text: "y un código corto" },
          unen: { title: "Los celulares se unen", text: "sin instalar nada" },
          sync: { title: "El servidor sincroniza", text: "y es la autoridad" },
          ctrl: { title: "Cada celular es un control" },
          tele: { title: "La tele muestra el juego" },
          pts: { title: "Puntos, logros y racha" },
        },
      },
      {
        section: "Flujo del intérprete de señas",
        text: "De lo que se dice a las manos del personaje",
        highlight: ["manos"],
        nodes: {
          sub: { title: "Subtítulos" },
          mic: { title: "Micrófono" },
          txt: { title: "Texto" },
          es: { title: "Texto en español", text: "sincronizado con el video" },
          lex: { title: "Léxico de señas", text: "y deletreo de lo desconocido" },
          pj: { title: "Personaje 3D", text: "anima manos, brazos y cara" },
        },
        note: "Borrador sin validar: se revisa con personas sordas e intérpretes de LSA antes de mostrarlo a chicos.",
      },
      {
        section: "Gestos con machine learning",
        text: "Un reconocimiento que aprende de cada persona",
        highlight: ["aprende"],
        nodes: {
          cam: { title: "Cámara", text: "Sin guardar imágenes" },
          pts: { title: "21 puntos de la mano", text: "MediaPipe, en el equipo" },
          geo: { title: "Geometría" },
          red: { title: "Red de gestos" },
          per: { title: "Modelo personal" },
          dec: { title: "Decisión suavizada", text: "Votos, memoria y margen" },
          acc: { title: "Acción", text: "Mover, elegir, volver" },
          tut: { title: "Tutorial", text: "24 muestras por pose" },
        },
        note: "Aprende la mano de cada persona y se guarda solo en su equipo: más precisión en cada uso, sin mandar imágenes a la nube.",
      },
    ],
    cloud: {
      section: "Cómo trabajamos",
      title: { text: "Agentes con SDD: de cero a demo en 1 día", highlight: ["SDD", "1", "día"] },
      origin: {
        title: "Especificación (SDD)",
        text: "Alcance, fases y criterio de salida, antes del código",
      },
      lanes: [
        {
          title: "Agentes de producto",
          steps: ["Fundaciones y arquitectura", "Funciones por fases", "Pruebas y documentación"],
        },
        {
          title: "trailer-arquitect",
          steps: [
            "Relevamiento de la UI real",
            "Dirección creativa y storyboard",
            "Sonido, render y control de calidad",
          ],
        },
      ],
      result: { value: "1 día", text: "MVP con demo completa" },
      note: "Claude Code en la nube con Opus · sirve para proyectos nuevos desde cero o para sumarse a proyectos existentes",
    },
    agents: {
      section: "Equipo de agentes de IA",
      title: { text: "Un agente especialista para cada área", highlight: ["especialista"] },
      subtitle:
        "Agentes propios con SDD: crean un proyecto desde cero por fases, incluido el tráiler, o se suman a uno existente. Para Claude Code, Codex y GitHub Copilot.",
      hub: { name: "Claude Code", role: "Orquesta, programa y verifica" },
      members: [
        { name: "trailer-arquitect", role: "Tráilers y pitch con la UI real" },
        { name: "frontend-architect", role: "App en celular, compu y TV" },
        { name: "backend-architect", role: "Cuentas, API y tiempo real" },
        { name: "game-arquitect", role: "Juegos 3D y multipantalla" },
        { name: "cybersecurity-arquitect", role: "Auditoría de seguridad OWASP" },
        { name: "documentation-agent", role: "Manual, roadmap y guías" },
        { name: "eclipse-ux-ui", role: "Flujos, motion y accesibilidad" },
        { name: "eclipse-design", role: "Lenguaje visual premium" },
      ],
    },
    repos: {
      section: "Repositorios y documentación",
      title: { text: "Todo documentado y versionado", highlight: ["documentado"] },
      repos: [
        {
          name: "Toti-Gauna/Flow-aura",
          text: "La app, el servicio realtime, los tráilers y este pitch.",
          tag: "Público",
          visibility: "public",
        },
        {
          name: "Toti-Gauna/agents",
          text: "El equipo de agentes con sus skills, para tres plataformas.",
          tag: "Privado",
          visibility: "private",
        },
        {
          name: "Toti-Gauna/clapy",
          text: "Biblioteca de motion graphics para videos hechos con IA.",
          tag: "Público",
          visibility: "public",
        },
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
      footer: "26 documentos técnicos y un prompt para reconstruir toda la plataforma desde cero.",
    },
    stack: {
      section: "Tecnología",
      title: { text: "El stack", highlight: ["stack"] },
      groups: [
        { name: "Frontend", items: ["Next.js 16", "React 19", "TypeScript", "Tailwind CSS 4"] },
        { name: "3D y motion", items: ["three.js", "React Three Fiber", "Motion"] },
        { name: "IA en el equipo", items: ["MediaPipe", "face-api", "Modelo personal de gestos"] },
        { name: "Video", items: ["Shaka Player", "HLS", "DASH"] },
        { name: "Datos y tiempo real", items: ["PostgreSQL", "Prisma 7", "Zod", "WebSocket"] },
        { name: "Calidad", items: ["Vitest", "Playwright", "Storybook", "axe"] },
      ],
      footer:
        "App instalable (PWA) · Español e inglés · Una sola base de código para celular, compu y TV",
    },
    prompts: {
      section: "Prompts del proyecto",
      title: { text: "Lo que le pedimos a la IA, en limpio", highlight: ["IA"] },
      items: [
        {
          label: "Base del producto",
          text: "Construí una plataforma de streaming premium, con TV en vivo y on demand, en una sola base de código para celular, computadora y Smart TV. Sumá motion graphics, 3D, control por gestos y un juego cooperativo para la familia. Trabajá por fases: cada una se termina, se prueba y se documenta antes de seguir.",
        },
        {
          label: "Experiencia",
          text: "Mejorá los juegos y la ficha de cada título. Sumá al reproductor control de velocidad, doblaje y subtítulos, y un intérprete de lengua de señas pensado para chicos sordos.",
        },
        {
          label: "Señas con IA",
          text: "Desarrollá el motor de señas a partir del audio, con machine learning, y mejorá el modelado 3D de los personajes para que las manos se lean con claridad.",
        },
        {
          label: "Documentación",
          text: "Escribí el manual completo de la app y un roadmap con una propuesta de arquitectura de microservicios. Generá además un prompt integral de la app actual, con telemetría opcional.",
        },
        {
          label: "Video",
          text: "Producí un tráiler promocional con imágenes reales de la app en modo demo, editado al ritmo de la música.",
        },
      ],
    },
    quality: {
      section: "Calidad y números",
      title: { text: "Hecho para escalar", highlight: ["escalar"] },
      numbers: [
        { value: 1, before: "", after: "", unit: "día hasta el MVP con demo" },
        { value: 9, before: "", after: "", unit: "días hasta esta versión" },
        { value: 130, before: "+", after: " mil", unit: "líneas de código" },
        { value: 168, before: "", after: "", unit: "archivos de pruebas" },
        { value: 17, before: "", after: "", unit: "juegos" },
        { value: 26, before: "", after: "", unit: "documentos técnicos" },
      ],
      checks: [
        "Lint, tipos, pruebas y build en cada cambio",
        "Pruebas de punta a punta en celular, compu y TV",
        "Accesibilidad auditada con axe",
        "Presupuesto de JavaScript por ruta",
      ],
    },
    value: {
      section: "Valor para el negocio",
      title: { text: "Lo que aporta", highlight: ["aporta"] },
      cards: [
        {
          title: "Diferencia al deco",
          text: "Una experiencia propia, más allá del catálogo: interfaz viva, juegos y accesibilidad.",
        },
        {
          title: "Más tiempo en la plataforma",
          text: "Niveles, rachas, misiones, logros y Watch Party convierten mirar en un hábito.",
        },
        {
          title: "La familia frente a la tele",
          text: "Juegos multipantalla con el celular de control, sin comprar hardware.",
        },
        {
          title: "Inclusión real",
          text: "Voz, gestos, subtítulos configurables e intérprete de señas.",
        },
        {
          title: "Menos costo de desarrollo",
          text: "Una sola base de código para celular, compu y TV.",
        },
        {
          title: "Velocidad de entrega",
          text: "Claude Code en la nube y agentes en paralelo: MVP con demo completa en 1 día.",
        },
      ],
    },
    comparison: {
      section: "El diferencial",
      title: { text: "Experiencia típica vs. Flow Aura", highlight: ["Flow", "Aura"] },
      columns: ["", "Experiencia típica", "Flow Aura"],
      rows: [
        ["Navegación", "Control remoto", "Control, gestos y voz"],
        ["Interfaz", "Catálogo estático", "Cada título tiñe la interfaz, 3D y motion"],
        ["Social", "Mirar de a uno", "Watch Party y juegos con el celular"],
        ["Accesibilidad", "Subtítulos", "Subtítulos, doblaje, voz e intérprete de señas"],
        ["Entretenimiento", "Solo video", "17 juegos en familia, en la misma app"],
        ["Plataformas", "Una app por equipo", "Una sola base de código"],
      ],
    },
    roadmap: {
      section: "Próximos pasos",
      title: { text: "Del prototipo al deco", highlight: ["deco"] },
      steps: [
        { title: "Empaquetado para TV", text: "Deco, Tizen, webOS y Android TV" },
        { title: "Pruebas en equipos reales", text: "TVs, cámaras, micrófonos y audio" },
        { title: "Validación de señas", text: "Con personas sordas e intérpretes de LSA" },
        { title: "Legal y privacidad", text: "Menores, biometría y consentimiento" },
        { title: "Microservicios", text: "Migración por etapas, sin cortar el servicio" },
        { title: "Contenido real", text: "Multi-audio, subtítulos reales y DRM" },
      ],
    },
    reception: {
      section: "Primeras devoluciones",
      title: { text: "Cómo lo recibieron", highlight: ["recibieron"] },
      placeholder: false,
      quotes: [
        { text: "Muy innovador.", author: "PMs de Personal" },
        { text: "¡Increíble!", author: "PO de Personal" },
        { text: "Una propuesta increíble.", author: "Gerente" },
      ],
      data: [],
      note: "Textos de ejemplo: completar con comentarios y datos reales antes de presentar.",
    },
    closing: {
      title: { text: "Gracias.", highlight: ["Gracias"] },
      subtitle: "Un producto más del portfolio que TSOFT pone a disposición del cliente.",
      qrs: [
        { title: "Probá la app", url: PITCH_LINKS.app, text: "toti-gauna.github.io/Flow-aura" },
        {
          title: "Documentación",
          url: PITCH_LINKS.docs,
          text: "github.com/Toti-Gauna/Flow-aura",
        },
        { title: "Agentes", url: PITCH_LINKS.agents, text: "github.com/Toti-Gauna/agents" },
      ],
      notices: [
        "Propuesta en desarrollo. Prototipo no oficial: las marcas pertenecen a sus titulares.",
        "Imágenes reales de la app en modo demo; títulos y catálogo de demostración.",
      ],
    },
  },
  en: {
    ui: {
      launcher: "Pitch",
      launcherLabel: "Flow Aura pitch",
      title: "Flow Aura pitch",
      description:
        "Slide presentation. The left and right arrows move between slides; Escape closes it.",
      previous: "Previous",
      next: "Next",
      close: "Close the pitch",
      progress: "Pitch progress",
      slide: "slide",
      counter: (current, total, title) => `Slide ${current} of ${total}: ${title}`,
      hintKeys: "← → to move · Esc to exit",
      hintRemote: "◀ ▶ to move · Back to exit",
      scrollDiagram: "Swipe to see the whole diagram",
      connections: "Diagram connections",
      connection: (from, to) => `${from} leads to ${to}`,
      complete: "To complete",
      qr: (title) => `QR code: ${title}`,
      agenda: "Agenda",
      documentation: "Documentation",
      checksTitle: "On every change",
      flowAura: "Flow Aura",
    },
    opening: {
      eyebrow: "TSOFT product portfolio",
      subtitle: {
        text: "A proposal for Flow's set-top box",
        highlight: ["Flow's", "set-top", "box"],
      },
      portfolio: "Part of the portfolio TSOFT offers the client to sell the products we build.",
    },
    opportunity: {
      section: "The opportunity",
      phrases: [
        { text: "Streaming platforms look more and more alike.", highlight: ["alike"] },
        { text: "Same catalog, same grid, same remote control.", highlight: ["same"] },
        {
          text: "The difference is no longer what you watch, but how you live it.",
          highlight: ["how", "live"],
        },
      ],
    },
    proposal: {
      section: "The proposal",
      title: {
        text: "Flow Aura turns the set-top box into the heart of the home.",
        highlight: ["heart", "home"],
      },
      pillars: [
        { title: "Watch", text: "Premium streaming, live TV and a player of our own." },
        {
          title: "Play",
          text: "17 games, for the whole family, with the phone as the controller.",
        },
        { title: "Include", text: "Voice, gestures and a sign language interpreter." },
      ],
    },
    chapters: {
      product: { number: "01", title: "The product", subtitle: "What it can do today" },
      how: { number: "02", title: "How it works", subtitle: "Journey, architecture and flows" },
      built: {
        number: "03",
        title: "How we built it",
        subtitle: "Claude Code in the cloud, agents, repos, stack and quality",
      },
      why: {
        number: "04",
        title: "Why Flow Aura",
        subtitle: "Value, differentiators and next steps",
      },
    },
    features: [
      {
        text: "Every title tints the screen",
        highlight: ["tints"],
        body: "Each title brings its own color palette and the whole interface changes with it.",
        points: [
          "Palette extracted from the artwork",
          "Accessible contrast",
          "Rails, hero and Top 10 in 3D",
        ],
      },
      {
        text: "Built for the set-top box",
        highlight: ["set-top", "box"],
        body: "Fully driven with arrows, OK and Back. Focus is always visible and never gets lost.",
        points: [
          "10-foot interface",
          "TV activation with a code and a QR",
          "Profiles with a PIN or your face",
        ],
      },
      {
        text: "A player of our own",
        highlight: ["own"],
        body: "Speed, dubbing and subtitles in one tap, with preferences saved per profile.",
        points: [
          "HLS and DASH with Shaka Player",
          "Subtitle appearance",
          "Keys and remote control",
        ],
      },
      {
        text: "Live TV with a guide",
        highlight: ["Live"],
        body: "Live channels and the program grid, inside the same experience.",
        points: ["Guide by time slot", "Instant channel switching", "Same player"],
      },
      {
        text: "Gestures with ML that learns",
        highlight: ["learns"],
        body: "Your hand in front of the camera moves the pointer and selects. A machine learning model learns how each person makes every gesture.",
        points: [
          "Personal model trained on the device",
          "Adapts to each hand while in use",
          "No extra hardware and no images in the cloud",
        ],
      },
      {
        text: "And with your voice",
        highlight: ["voice"],
        body: "Browse, search, open a title by name and control the player just by speaking.",
        points: ["“Aura” wake word", "Voice search", "Player control"],
      },
      {
        text: "Games with the phone as the controller",
        highlight: ["phone"],
        body: "The TV is the board and every phone is a controller. You join by scanning a QR.",
        points: ["Ludo, Generala, Trivia and more", "Cooperative Aura Flow", "Online Garabato"],
      },
      {
        text: "Games with your body",
        highlight: ["body"],
        body: "Vuelo and Autos in 3D, Sable, Esquive or Guantes: you play them by moving in front of the camera.",
        points: ["Motion sensor", "Impact effects", "3D with a 2D version"],
      },
      {
        text: "Sign language interpreter",
        highlight: ["Sign"],
        body: "A 3D character signs the subtitles, speech or any text. Designed for Deaf children.",
        points: [
          "Synced with the video",
          "From subtitles or the microphone",
          "Draft to be validated with the community",
        ],
      },
    ],
    diagrams: [
      {
        section: "User journey",
        text: "From switching on to playing as a family",
        highlight: ["family"],
        nodes: {
          enc: { title: "Turns on the box", text: "Brand intro" },
          perfil: { title: "Picks a profile", text: "PIN or face" },
          inicio: { title: "Home with aura", text: "Every title tints the screen" },
          ficha: { title: "Simple title page", text: "One main action" },
          repro: { title: "Player", text: "Dubbing, subtitles and signs" },
          vivo: { title: "Live TV", text: "Channels and guide" },
          aura: { title: "Aura: games", text: "17 games" },
          sala: { title: "Room with a QR", text: "Phones join in" },
          juego: { title: "Game on the TV", text: "Phones as controllers" },
        },
      },
      {
        section: "Architecture",
        text: "A single codebase, three screens",
        highlight: ["single"],
        nodes: {
          tv: { title: "Set-top box and Smart TV" },
          cel: { title: "Phone" },
          pc: { title: "Computer" },
          app: {
            title: "Installable Next.js 16 app",
            text: "Server Components · spatial navigation · Spanish and English",
          },
          cont: { title: "Content", text: "TMDB or demo catalog" },
          db: { title: "Accounts and profiles", text: "PostgreSQL + Prisma" },
          rt: { title: "Realtime service", text: "WebSocket: rooms and Watch Party" },
          ia: { title: "On-device AI", text: "Gestures, face and 3D signs" },
        },
      },
      {
        section: "Multi-screen game flow",
        text: "The TV is the board, the phone is the controller",
        highlight: ["board", "controller"],
        nodes: {
          crea: { title: "The TV creates the room" },
          qr: { title: "Shows a QR", text: "and a short code" },
          unen: { title: "Phones join in", text: "nothing to install" },
          sync: { title: "The server syncs", text: "and is the authority" },
          ctrl: { title: "Each phone is a controller" },
          tele: { title: "The TV shows the game" },
          pts: { title: "Points, achievements and streak" },
        },
      },
      {
        section: "Sign interpreter flow",
        text: "From what is said to the character's hands",
        highlight: ["hands"],
        nodes: {
          sub: { title: "Subtitles" },
          mic: { title: "Microphone" },
          txt: { title: "Text" },
          es: { title: "Spanish text", text: "synced with the video" },
          lex: { title: "Sign lexicon", text: "and fingerspelling of unknown words" },
          pj: { title: "3D character", text: "animates hands, arms and face" },
        },
        note: "Unvalidated draft: it is being reviewed with Deaf people and Argentine Sign Language (LSA) interpreters before showing it to children.",
      },
      {
        section: "Gestures with machine learning",
        text: "Recognition that learns from each person",
        highlight: ["learns"],
        nodes: {
          cam: { title: "Camera", text: "No images stored" },
          pts: { title: "21 hand points", text: "MediaPipe, on the device" },
          geo: { title: "Geometry" },
          red: { title: "Gesture network" },
          per: { title: "Personal model" },
          dec: { title: "Smoothed decision", text: "Votes, memory and margin" },
          acc: { title: "Action", text: "Move, select, go back" },
          tut: { title: "Tutorial", text: "24 samples per pose" },
        },
        note: "It learns each person's hand and is stored only on their device: more accuracy with every use, without sending images to the cloud.",
      },
    ],
    cloud: {
      section: "How we work",
      title: {
        text: "Agents with SDD: from zero to demo in 1 day",
        highlight: ["SDD", "1", "day"],
      },
      origin: {
        title: "Specification (SDD)",
        text: "Scope, phases and exit criteria, before the code",
      },
      lanes: [
        {
          title: "Product agents",
          steps: ["Foundations and architecture", "Features in phases", "Tests and documentation"],
        },
        {
          title: "trailer-arquitect",
          steps: [
            "Survey of the real UI",
            "Creative direction and storyboard",
            "Sound, render and quality control",
          ],
        },
      ],
      result: { value: "1 day", text: "MVP with a complete demo" },
      note: "Claude Code in the cloud with Opus · works for new projects from scratch or to join existing projects",
    },
    agents: {
      section: "AI agent team",
      title: { text: "A specialist agent for every area", highlight: ["specialist"] },
      subtitle:
        "Our own agents with SDD: they build a project from scratch in phases, trailer included, or join an existing one. For Claude Code, Codex and GitHub Copilot.",
      hub: { name: "Claude Code", role: "Orchestrates, codes and verifies" },
      members: [
        { name: "trailer-arquitect", role: "Trailers and pitch with the real UI" },
        { name: "frontend-architect", role: "App on phone, computer and TV" },
        { name: "backend-architect", role: "Accounts, API and realtime" },
        { name: "game-arquitect", role: "3D and multi-screen games" },
        { name: "cybersecurity-arquitect", role: "OWASP security audit" },
        { name: "documentation-agent", role: "Manual, roadmap and guides" },
        { name: "eclipse-ux-ui", role: "Flows, motion and accessibility" },
        { name: "eclipse-design", role: "Premium visual language" },
      ],
    },
    repos: {
      section: "Repositories and documentation",
      title: { text: "Everything documented and versioned", highlight: ["documented"] },
      repos: [
        {
          name: "Toti-Gauna/Flow-aura",
          text: "The app, the realtime service, the trailers and this pitch.",
          tag: "Public",
          visibility: "public",
        },
        {
          name: "Toti-Gauna/agents",
          text: "The agent team and its skills, for three platforms.",
          tag: "Private",
          visibility: "private",
        },
        {
          name: "Toti-Gauna/clapy",
          text: "Motion graphics library for AI-made videos.",
          tag: "Public",
          visibility: "public",
        },
      ],
      docs: [
        "Manual",
        "Roadmap",
        "Architecture",
        "Player",
        "Gestures",
        "Voice",
        "Signs",
        "Games",
        "Aura Flow",
        "Accounts",
        "Biometrics",
        "Accessibility",
        "PWA",
        "TV",
        "Performance",
        "Design system",
        "Motion",
        "Watch Party",
      ],
      footer: "26 technical documents and a prompt to rebuild the whole platform from scratch.",
    },
    stack: {
      section: "Technology",
      title: { text: "The stack", highlight: ["stack"] },
      groups: [
        { name: "Frontend", items: ["Next.js 16", "React 19", "TypeScript", "Tailwind CSS 4"] },
        { name: "3D and motion", items: ["three.js", "React Three Fiber", "Motion"] },
        { name: "On-device AI", items: ["MediaPipe", "face-api", "Personal gesture model"] },
        { name: "Video", items: ["Shaka Player", "HLS", "DASH"] },
        { name: "Data and realtime", items: ["PostgreSQL", "Prisma 7", "Zod", "WebSocket"] },
        { name: "Quality", items: ["Vitest", "Playwright", "Storybook", "axe"] },
      ],
      footer:
        "Installable app (PWA) · Spanish and English · A single codebase for phone, computer and TV",
    },
    prompts: {
      section: "Project prompts",
      title: { text: "What we asked the AI, cleaned up", highlight: ["AI"] },
      items: [
        {
          label: "Product foundation",
          text: "Build a premium streaming platform, with live and on-demand TV, in a single codebase for phone, computer and Smart TV. Add motion graphics, 3D, gesture control and a cooperative game for the family. Work in phases: each one is finished, tested and documented before moving on.",
        },
        {
          label: "Experience",
          text: "Improve the games and each title's page. Add speed control, dubbing and subtitles to the player, and a sign language interpreter designed for Deaf children.",
        },
        {
          label: "Signs with AI",
          text: "Develop the sign engine from the audio, with machine learning, and improve the characters' 3D modeling so the hands read clearly.",
        },
        {
          label: "Documentation",
          text: "Write the app's complete manual and a roadmap with a microservices architecture proposal. Also generate a comprehensive prompt of the current app, with optional telemetry.",
        },
        {
          label: "Video",
          text: "Produce a promotional trailer with real footage of the app in demo mode, edited to the beat of the music.",
        },
      ],
    },
    quality: {
      section: "Quality and numbers",
      title: { text: "Built to scale", highlight: ["scale"] },
      numbers: [
        { value: 1, before: "", after: "", unit: "day to the MVP with a demo" },
        { value: 9, before: "", after: "", unit: "days to this version" },
        { value: 130, before: "+", after: "K", unit: "lines of code" },
        { value: 168, before: "", after: "", unit: "test files" },
        { value: 17, before: "", after: "", unit: "games" },
        { value: 26, before: "", after: "", unit: "technical documents" },
      ],
      checks: [
        "Lint, types, tests and build on every change",
        "End-to-end tests on phone, computer and TV",
        "Accessibility audited with axe",
        "JavaScript budget per route",
      ],
    },
    value: {
      section: "Business value",
      title: { text: "What it brings", highlight: ["brings"] },
      cards: [
        {
          title: "Sets the box apart",
          text: "An experience of its own, beyond the catalog: a living interface, games and accessibility.",
        },
        {
          title: "More time on the platform",
          text: "Levels, streaks, quests, achievements and Watch Party turn watching into a habit.",
        },
        {
          title: "The family in front of the TV",
          text: "Multi-screen games with the phone as the controller, no hardware to buy.",
        },
        {
          title: "Real inclusion",
          text: "Voice, gestures, configurable subtitles and a sign language interpreter.",
        },
        {
          title: "Lower development cost",
          text: "A single codebase for phone, computer and TV.",
        },
        {
          title: "Delivery speed",
          text: "Claude Code in the cloud and agents working in parallel: an MVP with a complete demo in 1 day.",
        },
      ],
    },
    comparison: {
      section: "The differentiator",
      title: { text: "Typical experience vs. Flow Aura", highlight: ["Flow", "Aura"] },
      columns: ["", "Typical experience", "Flow Aura"],
      rows: [
        ["Navigation", "Remote control", "Remote, gestures and voice"],
        ["Interface", "Static catalog", "Every title tints the interface, 3D and motion"],
        ["Social", "Watching alone", "Watch Party and games with the phone"],
        ["Accessibility", "Subtitles", "Subtitles, dubbing, voice and a sign interpreter"],
        ["Entertainment", "Video only", "17 family games, in the same app"],
        ["Platforms", "One app per device", "A single codebase"],
      ],
    },
    roadmap: {
      section: "Next steps",
      title: { text: "From prototype to set-top box", highlight: ["set-top", "box"] },
      steps: [
        { title: "TV packaging", text: "Set-top box, Tizen, webOS and Android TV" },
        { title: "Tests on real devices", text: "TVs, cameras, microphones and audio" },
        { title: "Sign validation", text: "With Deaf people and LSA interpreters" },
        { title: "Legal and privacy", text: "Minors, biometrics and consent" },
        { title: "Microservices", text: "Staged migration, without service cuts" },
        { title: "Real content", text: "Multi-audio, real subtitles and DRM" },
      ],
    },
    reception: {
      section: "First feedback",
      title: { text: "How it was received", highlight: ["received"] },
      placeholder: false,
      quotes: [
        { text: "Very innovative.", author: "PMs at Personal" },
        { text: "Incredible!", author: "PO at Personal" },
        { text: "An incredible proposal.", author: "Manager" },
      ],
      data: [],
      note: "Sample texts: replace them with real comments and data before presenting.",
    },
    closing: {
      title: { text: "Thank you.", highlight: ["Thank", "you"] },
      subtitle: "One more product in the portfolio TSOFT makes available to the client.",
      qrs: [
        { title: "Try the app", url: PITCH_LINKS.app, text: "toti-gauna.github.io/Flow-aura" },
        {
          title: "Documentation",
          url: PITCH_LINKS.docs,
          text: "github.com/Toti-Gauna/Flow-aura",
        },
        { title: "Agents", url: PITCH_LINKS.agents, text: "github.com/Toti-Gauna/agents" },
      ],
      notices: [
        "Proposal in development. Unofficial prototype: trademarks belong to their respective owners.",
        "Real footage of the app in demo mode; demo titles and catalog.",
      ],
    },
  },
});
