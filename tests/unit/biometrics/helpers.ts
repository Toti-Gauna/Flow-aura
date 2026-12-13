import { LANDMARK_COUNT, type Point } from "@/lib/biometrics";

/**
 * 68 puntos sintéticos de una cara de ancho `width` centrada en `centre` (en la imagen sin
 * espejar), con la punta de la nariz corrida según `yaw` (-1 a 1; positivo: la persona gira
 * a su izquierda, la nariz va hacia la derecha de la imagen).
 */
export function faceLandmarks(yaw: number, centre = 0.5, width = 0.3): Point[] {
  const left = centre - width / 2;
  const points: Point[] = Array.from({ length: LANDMARK_COUNT }, () => ({ x: centre, y: 0.5 }));
  // Contorno 0–16: de un borde al otro pasando por el mentón.
  for (let i = 0; i <= 16; i += 1) {
    const t = i / 16;
    points[i] = {
      x: left + Math.min(1, Math.max(0, (t - 0.125) / 0.75)) * width,
      y: 0.4 + t * 0.1,
    };
  }
  points[30] = { x: left + (0.5 + yaw / 2) * width, y: 0.52 };
  return points;
}
