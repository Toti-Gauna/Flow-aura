import { Inbox, SearchX, WifiOff } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Kbd } from "@/components/ui/kbd";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Skeleton } from "@/components/ui/skeleton";

import preview from "../../.storybook/preview";

const meta = preview.meta({ title: "Design System/Feedback" });

export default meta;

/** Shimmer teñido con el aura; estático en lite y con movimiento reducido. */
export const Skeletons = meta.story({
  render: () => (
    <div aria-busy className="flex flex-col gap-6">
      <div className="flex gap-4">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} shape="poster" className="w-32" />
        ))}
      </div>
      <div className="flex max-w-md items-center gap-4">
        <Skeleton shape="circle" className="size-12" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton shape="text" className="w-2/3" />
          <Skeleton shape="text" className="w-1/3" />
        </div>
      </div>
      <Skeleton shape="backdrop" className="w-full max-w-xl" />
    </div>
  ),
});

export const SkeletonsLite = meta.story({ ...Skeletons.input, globals: { capability: "lite" } });

export const Avatares = meta.story({
  render: () => (
    <div className="flex flex-col gap-6">
      <div className="flex items-end gap-4">
        <Avatar name="Ana Torres" size="sm" />
        <Avatar name="Beto" size="md" />
        <Avatar name="Caro Díaz" size="lg" active />
        <Avatar name="Dani Ruiz" size="xl" />
      </div>
      <div className="flex items-center gap-4">
        <Avatar name="Imagen rota" src="data:image/png;base64,AAAA" />
        <span className="text-caption text-text-secondary">
          Si la imagen falla, quedan las iniciales.
        </span>
      </div>
    </div>
  ),
});

export const Progreso = meta.story({
  render: () => (
    <div className="flex max-w-md flex-col gap-6">
      <ProgressBar
        label="Progreso del episodio"
        value={35}
        size="thin"
        valueText="Quedan 28 minutos"
      />
      <ProgressBar label="Descarga" value={72} />
      <ProgressBar label="Subida" value={100} size="lg" />
      <ProgressBar label="Preparando la reproducción" />
    </div>
  ),
});

export const Teclas = meta.story({
  render: () => (
    <div className="flex flex-col gap-3 text-body text-text-secondary">
      <p>
        Pulsá <Kbd>OK</Kbd> para reproducir · <Kbd>←</Kbd> <Kbd>→</Kbd> para navegar
      </p>
      <p>
        Buscar <Kbd>/</Kbd> · Pantalla completa <Kbd>F</Kbd> · Silenciar <Kbd>M</Kbd>
      </p>
    </div>
  ),
});

export const Vacio = meta.story({
  render: () => (
    <EmptyState
      icon={Inbox}
      title="Tu lista está vacía"
      description="Guardá series y películas para verlas después en cualquier pantalla."
      action={<Button>Explorar el catálogo</Button>}
    />
  ),
});

export const SinResultados = meta.story({
  render: () => (
    <EmptyState
      icon={SearchX}
      title="Sin resultados para “dunee”"
      description="Probá con otro título, actor o género."
      action={<Button variant="secondary">Limpiar búsqueda</Button>}
    />
  ),
});

export const SinConexion = meta.story({
  render: () => (
    <EmptyState
      icon={WifiOff}
      title="Sin conexión"
      description="Tus descargas siguen disponibles."
      action={
        <>
          <Button>Reintentar</Button>
          <Button variant="ghost">Ir a descargas</Button>
        </>
      }
    />
  ),
});
