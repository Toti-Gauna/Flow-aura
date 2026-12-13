import { watchFace, type FaceFrame } from "@/components/gestures/face-tracker";
import { cameraState } from "@/components/gestures/hand-bus";

/**
 * Altura de la cabeza para "agacharse". Los controles del kit traen `lean` pero no la
 * altura, así que esto escucha el mismo seguimiento de cara que ya prende `MotionStage`
 * (con `face`): `watchFace` comparte un solo modelo entre todos los que escuchan.
 *
 * `duck` va de 0 (de pie) a 1 (agachado): cuánto bajó la cabeza respecto de la altura
 * aprendida en el primer segundo.
 */
export class HeadTracker {
  /** 0–1. */
  duck = 0;
  /** Hay una cara a la vista. */
  seen = false;
  private stop: (() => void) | null = null;
  private video: HTMLVideoElement | null = null;
  private wait = 0;
  private base = 0;
  private samples = 0;
  private lastAt = 0;

  /** Vuelve a aprender la altura de pie. */
  calibrate(): void {
    this.samples = 0;
    this.duck = 0;
  }

  /** Llamar en cada cuadro: se conecta cuando hay cámara y se suelta cuando no. */
  update(camera: boolean, dt: number, now: number): void {
    if (!camera) {
      this.release();
      return;
    }
    if (now - this.lastAt > 600) {
      this.seen = false;
      this.duck = 0;
    }
    if (this.stop) return;
    // Un momento de espera: que la vista del sensor de la carcasa prenda el modelo primero.
    this.wait += dt;
    if (this.wait < 0.6) return;
    const stream = cameraState().stream;
    if (!stream) return;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    this.video = video;
    this.stop = watchFace(video, this.onFace);
  }

  release(): void {
    this.stop?.();
    this.stop = null;
    if (this.video) this.video.srcObject = null;
    this.video = null;
    this.wait = 0;
    this.seen = false;
    this.duck = 0;
  }

  private readonly onFace = (frame: FaceFrame) => {
    const count = frame.landmarks.length;
    if (count === 0) return;
    let y = 0;
    for (let i = 0; i < count; i++) y += frame.landmarks[i]!.y;
    y /= count;
    this.lastAt = frame.t;
    this.seen = true;
    if (this.samples < 15) {
      this.samples++;
      this.base += (y - this.base) / this.samples;
      return;
    }
    // Bajar la cabeza un 4 % del cuadro empieza a contar; un 12 % es agachado del todo.
    const duck = (y - this.base - 0.04) / 0.08;
    this.duck = duck < 0 ? 0 : duck > 1 ? 1 : duck;
  };
}
