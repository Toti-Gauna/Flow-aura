import type { Locale } from "@/lib/i18n/locales";

import type { Highlighted } from "./content";

/** Diapositivas de charla: un título y puntos cortos para acordarse de qué contar. */
export type TalkId = "portfolio" | "idea" | "plan" | "team" | "trailer";

/** Íconos propios de las etapas de una línea de tiempo (components/pitch/talk-icons.tsx). */
export type TalkIconId =
  | "client"
  | "spark"
  | "tv"
  | "chat"
  | "hand"
  | "brain"
  | "discovery"
  | "team"
  | "batches"
  | "qa"
  | "references"
  | "director"
  | "code"
  | "sound";

export interface TalkCopy {
  section: string;
  title: Highlighted;
  subtitle?: string;
  /** Los puntos se muestran como una línea de tiempo con íconos propios. */
  timeline?: boolean;
  points: readonly { title: string; body: string; icon?: TalkIconId }[];
  note?: string;
  /** Demo: insignia "en vivo" y el reloj de minutos. */
  live?: { badge: string; minutes: string; unit: string };
  /** Idea: el nodo final de la cadena. */
  final?: string;
  /** Plan: preguntas de ejemplo del orquestador y la respuesta inicial. */
  chat?: { agent: string; example: string; questions: readonly string[]; answer: string };
  /** Equipo: ejemplo de plan por lotes y el resultado. */
  plan?: {
    file: string;
    example: string;
    columns: readonly [string, string, string, string];
    rows: readonly (readonly [string, string, string, string])[];
    stat: { value: string; label: string; text: string };
  };
  /** Tráiler: el editor con sus pistas. */
  editor?: { title: string; tracks: readonly string[] };
}

/** Recorrido de la charla, para la portada. */
export const AGENDA: Record<Locale, readonly string[]> = {
  es: [
    "El portfolio",
    "Cómo surgió",
    "Tecnología",
    "Qué incluye",
    "Machine learning",
    "Del plan al equipo",
    "El tráiler",
  ],
  en: [
    "The portfolio",
    "How it started",
    "Technology",
    "What it includes",
    "Machine learning",
    "From plan to team",
    "The trailer",
  ],
};

export const TALK: Record<Locale, Record<TalkId, TalkCopy>> = {
  es: {
    portfolio: {
      section: "Antes de empezar",
      title: { text: "Un producto de un portfolio más grande", highlight: ["portfolio"] },
      subtitle:
        "Lo que van a ver es uno de los productos que armamos para un cliente que nos pidió un portfolio para salir a vender.",
      points: [
        {
          title: "El pedido",
          body: "Un portfolio de productos para que el cliente pueda salir a vender.",
        },
        {
          title: "El momento",
          body: "Estamos buscando la renovación del contrato con ese cliente.",
        },
        {
          title: "El impulso",
          body: "Nos empuja a ser más creativos que nunca y a crear productos así.",
        },
      ],
    },
    idea: {
      section: "Cómo surgió",
      timeline: true,
      title: { text: "De una mejor plataforma a algo distinto", highlight: ["distinto"] },
      subtitle: "La idea empezó simple y fue creciendo mientras experimentábamos.",
      points: [
        { title: "La idea", icon: "tv", body: "Una mejor plataforma para Flow." },
        {
          title: "Experimentar",
          icon: "spark",
          body: "Probar herramientas y especificaciones nuevas.",
        },
        {
          title: "Romper la estructura",
          icon: "hand",
          body: "Gestos, machine learning, juegos y señas en el deco.",
        },
      ],
    },
    plan: {
      section: "De la idea al plan",
      timeline: true,
      chat: {
        agent: "Agente orquestador",
        example: "Preguntas de ejemplo",
        answer: "Quiero una mejor plataforma para Flow.",
        questions: [
          "¿Para quién es y en qué pantallas se va a usar?",
          "¿Qué la hace distinta de otra plataforma de streaming?",
          "¿Qué tiene que poder hacer el primer día?",
        ],
      },
      title: { text: "Un agente orquestador que pregunta primero", highlight: ["orquestador"] },
      subtitle:
        "Con la idea principal, el agente orquestador me ayudó a entenderla haciéndome distintas preguntas.",
      points: [
        {
          title: "Preguntas",
          icon: "chat",
          body: "Antes de programar, entender bien qué queremos construir.",
        },
        {
          title: "SDD por cada idea",
          icon: "discovery",
          body: "Experimentando con herramientas y especificaciones.",
        },
        {
          title: "Movimiento con las manos",
          icon: "hand",
          body: "Así apareció la navegación con gestos.",
        },
        {
          title: "De detector a modelo de ML",
          icon: "brain",
          body: "Pensaba en un detector de mano y terminó en un modelo que aprende cada gesto.",
        },
      ],
    },
    team: {
      section: "Agentes como equipo",
      plan: {
        file: "plan.md",
        example: "Ejemplo de plan por lotes",
        columns: ["Lote", "Fase", "Modelo", "Esfuerzo"],
        rows: [
          ["01", "Descubrimiento y arquitectura", "Opus", "Alto"],
          ["02", "Frontend y navegación de TV", "Sonnet", "Medio"],
          ["03", "Backend y tiempo real", "Sonnet", "Medio"],
          ["04", "Seguridad, QA y pruebas", "Sonnet", "Medio"],
          ["05", "Tráiler", "Opus", "Alto"],
        ],
        stat: {
          value: "< 1",
          label: "semana",
          text: "De la idea a la app completa, con pruebas y documentación.",
        },
      },
      timeline: true,
      title: { text: "Un plan por fases y un equipo completo", highlight: ["fases", "equipo"] },
      points: [
        {
          title: "Fase de descubrimiento",
          icon: "discovery",
          body: "Declara tecnologías, microservicios y microfrontends.",
        },
        {
          title: "Equipo completo",
          icon: "team",
          body: "Frontend, backend, infraestructura, ciberseguridad y más.",
        },
        {
          title: "Por lotes",
          icon: "batches",
          body: "Cada lote dice su fase, el modelo de Claude y el esfuerzo que requiere.",
        },
        {
          title: "QA y testing constante",
          icon: "qa",
          body: "Cada cambio se prueba antes de seguir.",
        },
      ],
      note: "Resultado: el proyecto en menos de una semana.",
    },
    trailer: {
      section: "El tráiler",
      editor: { title: "tráiler.mp4", tracks: ["Video", "Motion", "Música", "Efectos"] },
      timeline: true,
      title: { text: "Un video completo sin saber editar", highlight: ["sin", "saber", "editar"] },
      subtitle: "Al terminar la app y las pruebas, una fase completa se dedicó al tráiler.",
      points: [
        {
          title: "Ejemplos de estilo",
          icon: "references",
          body: "Le pasé videos de referencia para que Opus detecte el estilo que quería.",
        },
        {
          title: "Creative Architect",
          icon: "director",
          body: "Mi agente de dirección de tráilers, con skills de motion graphics.",
        },
        {
          title: "Librerías de GitHub",
          icon: "code",
          body: "Animaciones web hechas con componentes HTML.",
        },
        {
          title: "Sonido incluido",
          icon: "sound",
          body: "Música y efectos al ritmo de cada escena.",
        },
      ],
    },
  },
  en: {
    portfolio: {
      section: "Before we start",
      title: { text: "One product from a bigger portfolio", highlight: ["portfolio"] },
      subtitle:
        "What you are about to see is one of the products we built for a client who asked us for a portfolio to sell.",
      points: [
        { title: "The ask", body: "A portfolio of products the client can go out and sell." },
        {
          title: "The moment",
          body: "We are working toward renewing the contract with that client.",
        },
        {
          title: "The push",
          body: "It pushes us to be more creative than ever and build products like this.",
        },
      ],
    },
    idea: {
      section: "How it started",
      timeline: true,
      title: { text: "From a better platform to something different", highlight: ["different"] },
      subtitle: "The idea started simple and grew while we experimented.",
      points: [
        { title: "The idea", icon: "tv", body: "A better platform for Flow." },
        { title: "Experiment", icon: "spark", body: "Try new tools and specifications." },
        {
          title: "Break the mold",
          icon: "hand",
          body: "Gestures, machine learning, games and signs on the set-top box.",
        },
      ],
    },
    plan: {
      section: "From idea to plan",
      timeline: true,
      chat: {
        agent: "Orchestrator agent",
        example: "Example questions",
        answer: "I want a better platform for Flow.",
        questions: [
          "Who is it for, and on which screens will it be used?",
          "What makes it different from other streaming platforms?",
          "What must it be able to do on day one?",
        ],
      },
      title: { text: "An orchestrator agent that asks first", highlight: ["orchestrator"] },
      subtitle:
        "With the main idea, the orchestrator agent helped me understand it by asking questions.",
      points: [
        {
          title: "Questions",
          icon: "chat",
          body: "Before coding, understand what we want to build.",
        },
        {
          title: "An SDD for each idea",
          icon: "discovery",
          body: "Experimenting with tools and specifications.",
        },
        {
          title: "Moving with the hands",
          icon: "hand",
          body: "That is how gesture navigation appeared.",
        },
        {
          title: "From detector to ML model",
          icon: "brain",
          body: "I planned a hand detector and ended up with a model that learns each gesture.",
        },
      ],
    },
    team: {
      section: "Agents as a team",
      plan: {
        file: "plan.md",
        example: "Example batch plan",
        columns: ["Batch", "Phase", "Model", "Effort"],
        rows: [
          ["01", "Discovery and architecture", "Opus", "High"],
          ["02", "Frontend and TV navigation", "Sonnet", "Medium"],
          ["03", "Backend and real time", "Sonnet", "Medium"],
          ["04", "Security, QA and tests", "Sonnet", "Medium"],
          ["05", "Trailer", "Opus", "High"],
        ],
        stat: {
          value: "< 1",
          label: "week",
          text: "From idea to the full app, with tests and documentation.",
        },
      },
      timeline: true,
      title: { text: "A phased plan and a full team", highlight: ["phased", "team"] },
      points: [
        {
          title: "Discovery phase",
          icon: "discovery",
          body: "It declares technologies, microservices and micro frontends.",
        },
        {
          title: "A full team",
          icon: "team",
          body: "Frontend, backend, infrastructure, cybersecurity and more.",
        },
        {
          title: "In batches",
          icon: "batches",
          body: "Each batch states its phase, the Claude model and the effort it needs.",
        },
        {
          title: "Constant QA and testing",
          icon: "qa",
          body: "Every change is tested before moving on.",
        },
      ],
      note: "Result: the project in less than a week.",
    },
    trailer: {
      section: "The trailer",
      editor: { title: "trailer.mp4", tracks: ["Video", "Motion", "Music", "Effects"] },
      timeline: true,
      title: {
        text: "A full video without knowing how to edit",
        highlight: ["without", "knowing", "how", "to", "edit"],
      },
      subtitle: "Once the app and the tests were done, a whole phase went to the trailer.",
      points: [
        {
          title: "Style examples",
          icon: "references",
          body: "I gave it reference videos so Opus could pick up the style I wanted.",
        },
        {
          title: "Creative Architect",
          icon: "director",
          body: "My trailer direction agent, with motion graphics skills.",
        },
        {
          title: "GitHub libraries",
          icon: "code",
          body: "Web animations built from HTML components.",
        },
        {
          title: "Sound included",
          icon: "sound",
          body: "Music and effects on the beat of each scene.",
        },
      ],
    },
  },
};
