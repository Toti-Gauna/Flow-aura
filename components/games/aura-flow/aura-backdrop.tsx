/**
 * Fondo ambiental: un halo de aura que gira muy lento detrás de todo. Orienta la mirada
 * hacia el centro y da vida a la pantalla en espera; sin movimiento si se pide reducirlo.
 */
export function AuraBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute top-1/2 left-1/2 aspect-square w-[130vmax] -translate-x-1/2 -translate-y-1/2">
        <div className="size-full animate-aura-drift rounded-full bg-[conic-gradient(from_0deg,var(--aura-1),transparent_25%,var(--aura-2)_45%,transparent_65%,var(--aura-3)_85%,var(--aura-1))] opacity-[0.13] blur-[120px] motion-reduce:animate-none" />
      </div>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,var(--color-bg)_75%)]" />
    </div>
  );
}
