/**
 * Control por gestos con las manos (cámara + MediaPipe Hand Landmarker). La lógica pura
 * (poses, gestos y navegación espacial) vive acá y se prueba con puntos sintéticos; la
 * cámara y el modelo, en components/gestures. Detalle en docs/GESTURES.md.
 */
export * from "./pose";
export * from "./spatial";
export * from "./store";
export * from "./tracker";
