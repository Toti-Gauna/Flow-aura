import { Heart, Play, Plus, Share2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Tooltip } from "@/components/ui/tooltip";

import preview from "../../.storybook/preview";

const meta = preview.meta({
  title: "Design System/Button",
  component: Button,
  args: { children: "Reproducir", variant: "primary", size: "md" },
  argTypes: {
    variant: { control: "inline-radio", options: ["primary", "secondary", "ghost", "danger"] },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
  },
});

export default meta;

export const Primary = meta.story({
  args: {
    children: (
      <>
        <Play fill="currentColor" /> Reproducir
      </>
    ),
  },
});

export const Secondary = meta.story({
  args: {
    variant: "secondary",
    children: (
      <>
        <Plus /> Mi lista
      </>
    ),
  },
});

export const Ghost = meta.story({ args: { variant: "ghost", children: "Más información" } });

export const Danger = meta.story({
  args: {
    variant: "danger",
    children: (
      <>
        <Trash2 /> Eliminar perfil
      </>
    ),
  },
});

export const Cargando = meta.story({ args: { loading: true, children: "Guardando" } });

export const Deshabilitado = meta.story({ args: { disabled: true } });

/** Todas las variantes y tamaños, sobre la superficie base. */
export const Matriz = meta.story({
  render: () => (
    <div className="flex flex-col gap-6">
      {(["sm", "md", "lg"] as const).map((size) => (
        <div key={size} className="flex flex-wrap items-center gap-4">
          <Button size={size}>
            <Play fill="currentColor" /> Reproducir
          </Button>
          <Button size={size} variant="secondary">
            <Plus /> Mi lista
          </Button>
          <Button size={size} variant="ghost">
            Tráiler
          </Button>
          <Button size={size} variant="danger">
            Eliminar
          </Button>
          <Button size={size} disabled>
            Deshabilitado
          </Button>
        </div>
      ))}
    </div>
  ),
});

/** Botones de solo ícono: nombre accesible obligatorio y tooltip con el mismo texto. */
export const SoloIcono = meta.story({
  render: () => (
    <div className="flex items-center gap-4 pt-10">
      <Tooltip content="Agregar a Mi lista">
        <IconButton label="Agregar a Mi lista">
          <Plus />
        </IconButton>
      </Tooltip>
      <Tooltip content="Me gusta">
        <IconButton label="Me gusta" variant="ghost">
          <Heart />
        </IconButton>
      </Tooltip>
      <Tooltip content="Compartir">
        <IconButton label="Compartir" size="lg" variant="primary">
          <Share2 />
        </IconButton>
      </Tooltip>
      <IconButton label="Deshabilitado" disabled>
        <Plus />
      </IconButton>
    </div>
  ),
});

/** Foco de teclado / control remoto: outline de 3px + glow en el color del aura. */
export const Foco = meta.story({
  render: () => (
    <div className="flex items-center gap-6 p-6">
      <Button>
        <Play fill="currentColor" /> Reproducir
      </Button>
      <Button variant="secondary">
        <Plus /> Mi lista
      </Button>
    </div>
  ),
  play: async ({ userEvent }) => {
    await userEvent.tab();
  },
});

/** En TV (10 pies) el foco además agranda el control y amplía el glow. */
export const FocoTV = meta.story({
  ...Foco.input,
  globals: { device: "tv" },
});

/** En equipos lite el vidrio se reemplaza por una superficie opaca. */
export const Lite = meta.story({
  ...Matriz.input,
  globals: { capability: "lite" },
});
