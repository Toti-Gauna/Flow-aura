import { useState, type ReactNode } from "react";

import Celebration2D from "@/components/games/aura-flow/celebration/celebration-2d";
import Celebration3D from "@/components/games/aura-flow/celebration/celebration-3d";
import { TimerRing } from "@/components/games/aura-flow/game-pieces";
import { SoundControl } from "@/components/games/aura-flow/sound";
import { WordMask } from "@/components/games/aura-flow/word-mask";

import preview from "../../.storybook/preview";

const meta = preview.meta({
  title: "Aura Flow/Motion y sonido",
});

export default meta;

/** Remonta la celebración para verla de nuevo. */
function Replay({ children }: { children: (key: number) => ReactNode }) {
  const [run, setRun] = useState(0);
  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        className="self-start rounded-lg bg-surface-2 px-4 py-2"
        onClick={() => setRun((value) => value + 1)}
      >
        Repetir
      </button>
      <div className="relative h-[28rem] w-[50rem] overflow-hidden rounded-xl border border-white/10 bg-bg">
        {children(run)}
      </div>
    </div>
  );
}

export const Celebracion3D = meta.story({
  render: () => (
    <Replay>{(key) => <Celebration3D key={key} particles={1000} stars={3} seed={7} />}</Replay>
  ),
});

export const Celebracion2D = meta.story({
  render: () => <Replay>{(key) => <Celebration2D key={key} particles={300} seed={7} />}</Replay>,
});

export const Temporizador = meta.story({
  render: () => (
    <div className="flex items-center gap-10 text-headline">
      <TimerRing seconds={62} total={75} urgent={false} />
      <TimerRing seconds={8} total={75} urgent />
      <TimerRing seconds={null} total={75} urgent={false} />
    </div>
  ),
});

export const PistasLetraPorLetra = meta.story({
  render: function Render() {
    const masks = ["_______", "a______", "a____o_", "alfajor"];
    const [step, setStep] = useState(0);
    return (
      <div className="flex flex-col items-center gap-6">
        <WordMask text={masks[step]!} size="xl" />
        <button
          type="button"
          className="rounded-lg bg-surface-2 px-4 py-2"
          onClick={() => setStep((value) => (value + 1) % masks.length)}
        >
          {step === masks.length - 1
            ? "Reiniciar"
            : step === masks.length - 2
              ? "Revelar"
              : "Pista"}
        </button>
      </div>
    );
  },
});

export const SonidoDelCelular = meta.story({
  globals: { viewport: { value: "mobile" } },
  render: () => <SoundControl />,
});
