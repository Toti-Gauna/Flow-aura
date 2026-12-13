/**
 * Control por gestos con las manos (cámara + MediaPipe Hand Landmarker). La lógica pura
 * (poses, gestos y navegación espacial) vive acá y se prueba con puntos sintéticos; la
 * cámara y el modelo, en components/gestures. Detalle en docs/GESTURES.md.
 */
export * from "./calibration";
export * from "./catch-game";
export * from "./classifier";
export * from "./features";
export * from "./pointer";
export * from "./pose";
export * from "./signs";
export * from "./spatial";
export * from "./store";
export * from "./tilt";
export * from "./tracker";
