import { Download, Languages, Plus, Settings, Subtitles } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";

import preview from "../../.storybook/preview";

const meta = preview.meta({
  title: "Design System/Overlays",
  parameters: { layout: "centered" },
});

export default meta;

/** Tooltip de vidrio: aparece con hover y con foco (control remoto). */
export const TooltipAbierto = meta.story({
  render: () => (
    <div className="p-16">
      <Tooltip content="Agregar a Mi lista" defaultOpen>
        <IconButton label="Agregar a Mi lista">
          <Plus />
        </IconButton>
      </Tooltip>
    </div>
  ),
});

export const TooltipLados = meta.story({
  render: () => (
    <div className="grid grid-cols-2 gap-24 p-20">
      {(["top", "right", "bottom", "left"] as const).map((side) => (
        <Tooltip key={side} content={`Tooltip ${side}`} side={side} defaultOpen>
          <Button variant="secondary" size="sm">
            {side}
          </Button>
        </Tooltip>
      ))}
    </div>
  ),
});

function ConfirmDialog({ defaultOpen = false }: { defaultOpen?: boolean }) {
  return (
    <Dialog defaultOpen={defaultOpen}>
      <DialogTrigger asChild>
        <Button variant="danger">Eliminar perfil</Button>
      </DialogTrigger>
      <DialogContent
        title="¿Eliminar el perfil “Caro”?"
        description="Se borran su historial, Mi lista y las recomendaciones. No se puede deshacer."
      >
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancelar</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="danger">Eliminar</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Diálogo de confirmación. Entra con escala + blur; con movimiento reducido, fade de 120 ms. */
export const DialogConfirmacion = meta.story({ render: () => <ConfirmDialog /> });

export const DialogAbierto = meta.story({ render: () => <ConfirmDialog defaultOpen /> });

export const DialogLite = meta.story({
  render: () => <ConfirmDialog defaultOpen />,
  globals: { capability: "lite" },
});

function PlaybackSheet({
  side,
  defaultOpen = false,
}: {
  side: "bottom" | "right";
  defaultOpen?: boolean;
}) {
  return (
    <Sheet defaultOpen={defaultOpen}>
      <SheetTrigger asChild>
        <Button variant="secondary">
          <Settings /> Opciones de reproducción
        </Button>
      </SheetTrigger>
      <SheetContent
        side={side}
        title="Reproducción"
        description={side === "bottom" ? "Arrastrá la manija hacia abajo para cerrar." : undefined}
      >
        <div className="flex flex-col gap-5 pb-4">
          <Switch label="Reproducir el siguiente episodio" defaultChecked />
          <Switch label="Subtítulos" description="Español (Latinoamérica)" />
          <Switch label="Descargas solo con Wi-Fi" defaultChecked />
          <div className="flex flex-col gap-2 text-text-secondary">
            <span className="flex items-center gap-2">
              <Languages className="size-4" /> Audio: Español
            </span>
            <span className="flex items-center gap-2">
              <Subtitles className="size-4" /> Subtítulos: Desactivados
            </span>
            <span className="flex items-center gap-2">
              <Download className="size-4" /> Calidad de descarga: Alta
            </span>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Bottom sheet de mobile: se cierra arrastrando la manija, con Esc o con la X. */
export const SheetInferior = meta.story({
  render: () => <PlaybackSheet side="bottom" defaultOpen />,
  globals: { viewport: { value: "mobile" } },
});

/** Panel lateral para desktop y TV. */
export const SheetLateral = meta.story({
  render: () => <PlaybackSheet side="right" defaultOpen />,
});

function ToastDemo() {
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        variant="secondary"
        onClick={() => toast({ title: "Agregado a Mi lista", description: "Dune: Parte Dos" })}
      >
        Neutro
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          toast({
            title: "Descarga completa",
            description: "3 episodios listos para ver sin conexión.",
            tone: "success",
          })
        }
      >
        Éxito
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          toast({
            title: "No pudimos reproducir el título",
            description: "Revisá tu conexión e intentá de nuevo.",
            tone: "danger",
          })
        }
      >
        Error
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          toast({
            title: "Quitado de Mi lista",
            action: {
              label: "Deshacer",
              altText: "Volvé a agregarlo desde la ficha",
              onAction: () => {},
            },
          })
        }
      >
        Con acción
      </Button>
    </div>
  );
}

/** Toasts apilados abajo a la derecha. Swipe a la derecha para descartar. */
export const Toasts = meta.story({
  render: () => <ToastDemo />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Éxito" }));
    await userEvent.click(canvas.getByRole("button", { name: "Con acción" }));
  },
});
