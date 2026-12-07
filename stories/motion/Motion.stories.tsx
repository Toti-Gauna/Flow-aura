import { useState, type ReactNode } from "react";

import { Enter } from "@/components/motion/enter";
import { Stagger, StaggerItem } from "@/components/motion/stagger";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import preview from "../../.storybook/preview";

const meta = preview.meta({ title: "Design System/Motion" });

export default meta;

function Replay({ children }: { children: (key: number) => ReactNode }) {
  const [run, setRun] = useState(0);
  return (
    <div className="flex flex-col items-start gap-6">
      <Button variant="secondary" size="sm" onClick={() => setRun((n) => n + 1)}>
        Repetir
      </Button>
      {children(run)}
    </div>
  );
}

/** Entrada estándar: opacity + 8px de desplazamiento + blur 6px → nítido (420 ms, emphasized). */
export const Entrada = meta.story({
  render: () => (
    <Replay>
      {(run) => (
        <Enter key={run} className="glass w-80 rounded-xl p-6">
          <Badge variant="new">Nuevo</Badge>
          <h3 className="mt-3 font-display text-title">Estreno de la semana</h3>
          <p className="mt-1 text-text-secondary">Así aparece cualquier superficie nueva.</p>
        </Enter>
      )}
    </Replay>
  ),
});

/** Coreografía de una fila: cada tarjeta entra 40–60 ms después de la anterior. */
export const Escalonado = meta.story({
  render: () => (
    <Replay>
      {(run) => (
        <Stagger key={run} gap={0.05} className="flex gap-4">
          {Array.from({ length: 6 }, (_, i) => (
            <StaggerItem key={i}>
              <div
                className="aspect-[2/3] w-28 rounded-lg"
                style={{
                  background: `linear-gradient(160deg, hsl(${250 + i * 18} 70% 45%), #0e0e16 70%)`,
                }}
              />
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </Replay>
  ),
});

/** Con prefers-reduced-motion todo se vuelve un fade de 120 ms, sin desplazamiento ni stagger. */
export const MovimientoReducido = meta.story({
  ...Escalonado.input,
  globals: { motion: "always" },
});

/** Del skeleton al contenido: el reemplazo entra con el preset estándar. */
export const CargaAContenido = meta.story({
  render: () => <Replay>{(run) => <LoadingCard key={run} />}</Replay>,
});

function LoadingCard() {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="w-80" aria-busy={!loaded}>
      {loaded ? (
        <Enter className="glass rounded-xl p-6">
          <h3 className="font-display text-title">Seguir viendo</h3>
          <p className="mt-1 text-text-secondary">T2 · E5 — “La otra orilla”</p>
        </Enter>
      ) : (
        <button
          type="button"
          onClick={() => setLoaded(true)}
          className="flex w-full flex-col gap-3 rounded-xl bg-white/4 p-6 text-left"
        >
          <Skeleton shape="text" className="w-1/2 text-title" />
          <Skeleton shape="text" className="w-3/4" />
          <span className="text-caption text-text-secondary">Tocá para simular la carga</span>
        </button>
      )}
    </div>
  );
}
