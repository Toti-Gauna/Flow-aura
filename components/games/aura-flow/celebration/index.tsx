"use client";

import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from "react";

import { celebrationFor } from "@/lib/games/aura-flow/celebration";

import { useReducedMotion } from "../use-aura-flow";
import { useBoardCapability } from "../use-capability";

const Celebration3D = lazy(() => import("./celebration-3d"));
const Celebration2D = lazy(() => import("./celebration-2d"));

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Si la escena 3D falla (contexto perdido, driver), se cae a la versión 2D. */
class Fallback extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * Victoria: celebración por tier (3D, 2D o nada) que dura unos segundos y se desmonta. Las
 * estrellas de los resultados siempre se ven: esto es el festejo alrededor.
 */
export function Celebration({ stars, seed }: { stars: number; seed: number }) {
  const capability = useBoardCapability();
  const reducedMotion = useReducedMotion();
  const [webgl] = useState(() => typeof document !== "undefined" && hasWebGL());
  const [done, setDone] = useState(false);
  const finish = useCallback(() => setDone(true), []);
  const plan = celebrationFor(capability, reducedMotion, webgl);
  if (done || plan.kind === "none") return null;

  const flat = (
    <Celebration2D particles={Math.min(plan.particles, 300)} seed={seed} onDone={finish} />
  );
  return (
    <Suspense fallback={null}>
      {plan.kind === "3d" ? (
        <Fallback fallback={flat}>
          <Celebration3D particles={plan.particles} stars={stars} seed={seed} onDone={finish} />
        </Fallback>
      ) : (
        flat
      )}
    </Suspense>
  );
}
