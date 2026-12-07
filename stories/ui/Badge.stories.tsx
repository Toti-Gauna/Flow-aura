import { Badge } from "@/components/ui/badge";

import preview from "../../.storybook/preview";

const meta = preview.meta({
  title: "Design System/Badge",
  component: Badge,
  args: { children: "4K", variant: "quality" },
  argTypes: {
    variant: { control: "inline-radio", options: ["quality", "new", "live", "neutral"] },
    size: { control: "inline-radio", options: ["sm", "md"] },
  },
});

export default meta;

export const Calidad = meta.story({});

export const Nuevo = meta.story({ args: { variant: "new", children: "Nuevo" } });

/** Punto pulsante; con movimiento reducido el halo queda quieto. */
export const EnVivo = meta.story({ args: { variant: "live", children: "En vivo" } });

export const Todos = meta.story({
  render: () => (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="quality">4K</Badge>
        <Badge variant="quality">HDR</Badge>
        <Badge variant="quality">Dolby Vision</Badge>
        <Badge variant="quality">Dolby Atmos</Badge>
        <Badge variant="quality">5.1</Badge>
        <Badge variant="new">Nuevo</Badge>
        <Badge variant="live">En vivo</Badge>
        <Badge variant="neutral">+16</Badge>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge size="sm" variant="quality">
          4K
        </Badge>
        <Badge size="sm" variant="new">
          Nuevo
        </Badge>
        <Badge size="sm" variant="live">
          En vivo
        </Badge>
      </div>
    </div>
  ),
});

/** Sobre un póster: el uso real en la grilla de títulos. */
export const SobrePoster = meta.story({
  render: () => (
    <div className="relative aspect-[2/3] w-48 overflow-hidden rounded-lg bg-[linear-gradient(160deg,#2a1a5e,#0e0e16_60%,#0b2a33)]">
      <div className="absolute top-2 left-2 flex gap-1">
        <Badge size="sm" variant="live">
          En vivo
        </Badge>
      </div>
      <div className="absolute right-2 bottom-2 flex gap-1">
        <Badge size="sm" variant="quality">
          4K
        </Badge>
        <Badge size="sm" variant="quality">
          HDR
        </Badge>
      </div>
    </div>
  ),
});
