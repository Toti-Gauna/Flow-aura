/**
 * Desbloqueo rápido de un perfil en este dispositivo: reconocimiento facial con prueba de
 * vida y contraseña con señas. Acá vive la lógica pura (descriptores, desafío de giro,
 * calidad, registro y límite de intentos), que se prueba con datos sintéticos; la cámara y
 * el modelo, en components/biometrics. Detalle en docs/BIOMETRICS.md.
 */
export * from "./descriptor";
export * from "./enroll";
export * from "./liveness";
export * from "./quality";
export * from "./store";
export * from "./verification";
