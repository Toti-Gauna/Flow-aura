import { GestureDemo, type DemoKind } from "@/components/gestures/hand-art";
import { CALIBRATION_STEPS } from "@/lib/gestures/calibration";

import preview from "../../.storybook/preview";

/**
 * Demostraciones de los gestos (solo manos en SVG, ninguna persona): cada paso de la
 * calibración y la guía de inclinar la mano para bajar y subir.
 */
const meta = preview.meta({
  title: "Gestos/Demostraciones",
  component: GestureDemo,
});

export default meta;

const KINDS: readonly DemoKind[] = [...CALIBRATION_STEPS, "tilt"];

export const Todas = meta.story({
  render: () => (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4" aria-label="Gestos">
      {KINDS.map((kind) => (
        <li
          key={kind}
          className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-surface-1 p-4"
        >
          <div className="relative size-40">
            <GestureDemo kind={kind} reduce={false} />
          </div>
          <span className="text-caption text-text-secondary">{kind}</span>
        </li>
      ))}
    </ul>
  ),
});

export const SinMovimiento = meta.story({
  name: "Con movimiento reducido",
  render: () => (
    <div className="relative size-56">
      <GestureDemo kind="tilt" reduce />
    </div>
  ),
});
