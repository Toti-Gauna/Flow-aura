import { AuraOrb } from "@/components/games/aura-flow/aura-orb";
import { AURA_PALETTE } from "@/lib/games/aura-flow/palette";

import preview from "../../.storybook/preview";

const meta = preview.meta({
  title: "Aura Flow/AuraOrb",
  component: AuraOrb,
  args: { name: "Ana", color: 2, size: "lg" },
  argTypes: {
    color: { control: { type: "range", min: 0, max: 7, step: 1 } },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
  },
});

export default meta;

export const Default = meta.story({});

export const Anfitrion = meta.story({ args: { isHost: true } });

export const Vos = meta.story({ args: { isYou: true, color: 4, name: "Beto" } });

export const Desconectado = meta.story({ args: { connected: false, color: 5, name: "Caro" } });

/** Llegada al lobby: el orbe cae y se asienta (sin desplazamiento con movimiento reducido). */
export const Llegada = meta.story({ args: { landing: true, color: 0, name: "Dani" } });

export const Paleta = meta.story({
  render: () => (
    <div className="flex flex-wrap gap-6">
      {AURA_PALETTE.map((option, index) => (
        <AuraOrb key={option.hex} name={option.name.es} color={index} />
      ))}
    </div>
  ),
});
