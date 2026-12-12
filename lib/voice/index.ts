/**
 * Comandos de voz (Web Speech API). La lógica pura (de la frase a la orden, números,
 * preferencias) vive acá y se prueba sin navegador; el micrófono y lo que cada orden hace
 * en la app, en components/voice. Detalle en docs/VOICE.md.
 */
export * from "./commands";
export * from "./numbers";
export * from "./store";
