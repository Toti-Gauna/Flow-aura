import { useEffect } from "react";

import { FpsGovernor } from "./fps-governor";
import { downgradeCapability } from "./store";

/**
 * Regulador de cuadros compartido: mientras haya al menos una escena animada activa, mide
 * los fps y, si la pantalla sostiene menos de 45 durante 2 s, baja la capacidad de toda la
 * app un escalón (nunca la vuelve a subir en la misma visita). Sin escenas activas no corre:
 * no gasta batería en pantallas quietas.
 */

let monitors = 0;
let frameId: number | null = null;

function start(): () => void {
  monitors++;
  if (monitors === 1) {
    const governor = new FpsGovernor();
    const loop = (time: number) => {
      if (governor.frame(time)) downgradeCapability();
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);
  }
  return () => {
    monitors--;
    if (monitors === 0 && frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  };
}

/** Activa el regulador mientras el componente esté montado y `active` sea true. */
export function useFpsGovernor(active = true): void {
  useEffect(() => (active ? start() : undefined), [active]);
}
