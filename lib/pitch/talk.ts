import type { Locale } from "@/lib/i18n/locales";

import type { Highlighted } from "./content";

/** Diapositivas de charla: un título y puntos cortos para acordarse de qué contar. */
export type TalkId = "demo" | "idea" | "plan" | "team" | "trailer";

/** Íconos propios de las etapas de una línea de tiempo (components/pitch/talk-icons.tsx). */
export type TalkIconId =
  "discovery" | "team" | "batches" | "qa" | "references" | "director" | "code" | "sound";

export interface TalkCopy {
  section: string;
  title: Highlighted;
  subtitle?: string;
  /** Los puntos se muestran como una línea de tiempo con íconos propios. */
  timeline?: boolean;
  points: readonly { title: string; body: string; icon?: TalkIconId }[];
  note?: string;
}

export const TALK: Record<Locale, Record<TalkId, TalkCopy>> = {
  es: {
    demo: {
      section: "Primero, el producto",
      title: { text: "La demo, en vivo", highlight: ["en", "vivo"] },
      subtitle: "De 3 a 5 minutos recorriendo la app en la tele, la compu y el celular.",
      points: [
        { title: "Inicio con aura", body: "Cada título tiñe la pantalla." },
        { title: "Gestos con la mano", body: "Moverse y elegir sin control remoto." },
        { title: "Juegos en familia", body: "El celular como control, la tele como tablero." },
        { title: "Intérprete de señas", body: "Un personaje 3D para chicos sordos." },
      ],
    },
    idea: {
      section: "Cómo surgió",
      title: { text: "Un cliente que pide productos para vender", highlight: ["productos"] },
      subtitle:
        "El cliente nos pide un portfolio de productos para poder vender. Eso nos empuja a ser cada vez más creativos.",
      points: [
        { title: "El pedido", body: "Un portfolio de productos listos para mostrar y vender." },
        { title: "El desafío", body: "Crear productos que rompan las estructuras, más que nunca." },
        { title: "La idea", body: "Empezó como una mejor plataforma para Flow." },
      ],
    },
    plan: {
      section: "De la idea al plan",
      title: { text: "Un agente orquestador que pregunta primero", highlight: ["orquestador"] },
      subtitle:
        "Con la idea principal, el agente orquestador me ayudó a entenderla haciéndome distintas preguntas.",
      points: [
        { title: "Preguntas", body: "Antes de programar, entender bien qué queremos construir." },
        { title: "SDD por cada idea", body: "Experimentando con herramientas y especificaciones." },
        { title: "Movimiento con las manos", body: "Así apareció la navegación con gestos." },
        {
          title: "De detector a modelo de ML",
          body: "Pensaba en un detector de mano y terminó en un modelo que aprende cada gesto.",
        },
      ],
    },
    team: {
      section: "Agentes como equipo",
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
    demo: {
      section: "First, the product",
      title: { text: "The live demo", highlight: ["live"] },
      subtitle: "Three to five minutes going through the app on TV, computer and phone.",
      points: [
        { title: "Home with aura", body: "Each title tints the screen." },
        { title: "Hand gestures", body: "Move and select without a remote." },
        { title: "Family games", body: "The phone is the controller, the TV is the board." },
        { title: "Sign interpreter", body: "A 3D character for deaf kids." },
      ],
    },
    idea: {
      section: "How it started",
      title: { text: "A client who asks for products to sell", highlight: ["products"] },
      subtitle:
        "The client asks us for a portfolio of products to sell. That pushes us to be more and more creative.",
      points: [
        { title: "The ask", body: "A portfolio of products ready to show and sell." },
        { title: "The challenge", body: "Build products that break the mold, more than ever." },
        { title: "The idea", body: "It started as a better platform for Flow." },
      ],
    },
    plan: {
      section: "From idea to plan",
      title: { text: "An orchestrator agent that asks first", highlight: ["orchestrator"] },
      subtitle:
        "With the main idea, the orchestrator agent helped me understand it by asking questions.",
      points: [
        { title: "Questions", body: "Before coding, understand what we want to build." },
        { title: "An SDD for each idea", body: "Experimenting with tools and specifications." },
        { title: "Moving with the hands", body: "That is how gesture navigation appeared." },
        {
          title: "From detector to ML model",
          body: "I planned a hand detector and ended up with a model that learns each gesture.",
        },
      ],
    },
    team: {
      section: "Agents as a team",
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
