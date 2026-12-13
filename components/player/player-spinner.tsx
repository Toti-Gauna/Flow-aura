import { cn } from "@/lib/utils/cn";

/**
 * Indicador de carga del player: un aro fino con un arco del degradé del aura que gira sobre
 * un halo tenue. Con movimiento reducido el arco queda quieto y late la opacidad. Decorativo:
 * el nombre accesible lo pone quien lo usa (`role="status"`).
 */
export function PlayerSpinner({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("relative grid size-20 place-items-center", className)}>
      <span
        className="absolute -inset-6 rounded-full opacity-60 lite:hidden"
        style={{
          backgroundImage:
            "radial-gradient(closest-side, color-mix(in oklab, var(--aura-1) 32%, transparent), transparent)",
        }}
      />
      <svg viewBox="0 0 48 48" className="absolute inset-0 size-full">
        <circle
          cx="24"
          cy="24"
          r="20"
          fill="none"
          stroke="rgb(255 255 255 / 0.14)"
          strokeWidth="2.5"
        />
      </svg>
      <svg
        viewBox="0 0 48 48"
        className="absolute inset-0 size-full animate-spin [animation-duration:900ms] motion-reduce:animate-pulse"
      >
        <defs>
          <linearGradient id="player-spinner-arc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--aura-1)" />
            <stop offset="1" stopColor="var(--aura-2)" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        <circle
          cx="24"
          cy="24"
          r="20"
          fill="none"
          stroke="url(#player-spinner-arc)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="78 126"
        />
      </svg>
    </span>
  );
}
