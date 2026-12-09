"use client";

import { lazy, Suspense, useState } from "react";

import { SceneBoundary, type SceneMode } from "@/components/three";
import type { AuraPalette } from "@/lib/aura/extract";
import { cn } from "@/lib/utils/cn";

const AuraOrb = lazy(() => import("@/components/three/aura-orb"));

/**
 * Orbe del aura de un perfil: esfera de gradientes con un brillo cónico que gira (2D) y,
 * donde hay WebGL, la esfera 3D con ruido encima.
 */
export function ProfileOrb({
  palette,
  mode,
  active,
  className,
}: {
  palette: AuraPalette;
  mode: SceneMode;
  active: boolean;
  className?: string;
}) {
  const [ready, setReady] = useState(false);
  const [a, b, c] = palette;
  const show3d = mode === "3d";
  return (
    <span aria-hidden className={cn("relative block aspect-square", className)}>
      {/* Halo */}
      <span
        className={cn(
          "absolute inset-[-18%] rounded-full opacity-60 blur-2xl transition-opacity duration-500 lite:blur-none",
          active && "opacity-100",
        )}
        style={{ backgroundImage: `radial-gradient(closest-side, ${b}, transparent)` }}
      />
      <span
        className={cn(
          "absolute inset-0 animate-orb-float motion-reduce:animate-none lite:animate-none",
          show3d && ready && "opacity-0",
        )}
      >
        <span
          className="absolute inset-[-6%] animate-orb-spin rounded-full opacity-80 blur-md motion-reduce:animate-none lite:animate-none lite:blur-none"
          style={{ backgroundImage: `conic-gradient(from 0deg, ${a}, ${b}, ${c}, ${a})` }}
        />
        <span
          className="absolute inset-0 rounded-full shadow-[inset_-12px_-18px_40px_rgb(0_0_0/0.45)]"
          style={{
            backgroundImage: `radial-gradient(circle at 32% 28%, rgb(255 255 255 / 0.85), ${a} 18%, ${b} 52%, ${c} 82%)`,
          }}
        />
      </span>
      {show3d && (
        <span
          className={cn(
            "absolute inset-[-22%] transition-opacity duration-700",
            ready ? "opacity-100" : "opacity-0",
          )}
        >
          <SceneBoundary onError={() => setReady(false)}>
            <Suspense fallback={null}>
              <AuraOrb palette={palette} active={active} onReady={() => setReady(true)} />
            </Suspense>
          </SceneBoundary>
        </span>
      )}
    </span>
  );
}
