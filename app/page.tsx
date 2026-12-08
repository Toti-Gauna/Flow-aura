import Link from "next/link";

import { FlowLogo } from "@/components/brand/flow-logo";
import { buttonVariants } from "@/components/ui/button";
import { color, radius } from "@/lib/design/tokens";
import { duration } from "@/lib/motion/tokens";
import { cn } from "@/lib/utils/cn";

const swatches = Object.entries(color);

export default function Home() {
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-12 px-6 py-16 sm:px-10"
    >
      <header className="flex flex-col gap-4">
        <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">
          En construcción
        </p>
        <h1 className="w-fit">
          <FlowLogo title="Flow Aura" className="h-20 w-auto sm:h-28" />
        </h1>
        <p className="max-w-2xl text-lead text-text-secondary">
          En construcción. Esta página es un smoke test visual de los tokens de diseño, la
          tipografía y el movimiento.
        </p>
        <div className="h-2 w-full max-w-md rounded-full bg-aura shadow-glow-md" aria-hidden />
        <div className="flex flex-wrap gap-3">
          <Link href="/home" className={cn(buttonVariants({ variant: "primary" }), "w-fit")}>
            Explorar el catálogo
          </Link>
          <Link
            href="/games/aura-flow"
            className={cn(buttonVariants({ variant: "secondary" }), "w-fit")}
          >
            Jugar Aura Flow
          </Link>
        </div>
      </header>

      <section aria-labelledby="colors" className="flex flex-col gap-4">
        <h2 id="colors" className="font-display text-title font-semibold">
          Color
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {swatches.map(([name, value]) => (
            <li
              key={name}
              className="flex items-center gap-3 rounded-md border border-white/5 bg-surface-1 p-3"
            >
              <span
                className="size-10 shrink-0 rounded-sm border border-white/10"
                style={{ backgroundColor: value }}
                aria-hidden
              />
              <span className="flex flex-col">
                <span className="text-body font-medium">{name}</span>
                <span className="font-mono text-caption text-text-secondary">{value}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="radii" className="flex flex-col gap-4">
        <h2 id="radii" className="font-display text-title font-semibold">
          Radios y glow
        </h2>
        <ul className="flex flex-wrap gap-4">
          {Object.entries(radius).map(([name, px]) => (
            <li
              key={name}
              className="flex size-24 items-center justify-center border border-white/10 bg-surface-2 text-caption text-text-secondary shadow-glow-sm"
              style={{ borderRadius: px }}
            >
              {name} · {px}px
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="type" className="flex flex-col gap-3">
        <h2 id="type" className="font-display text-title font-semibold">
          Tipografía
        </h2>
        <p className="font-display text-headline font-semibold">Headline fluido</p>
        <p className="text-lead">Lead: el contenido es protagonista y emana luz.</p>
        <p className="text-body text-text-secondary">
          Body: Inter variable con escala fluida. En TV el cuerpo parte de 24 px.
        </p>
        <p className="text-caption text-text-secondary">
          Caption · duraciones:{" "}
          {Object.entries(duration)
            .map(([name, ms]) => `${name} ${ms}ms`)
            .join(" · ")}
        </p>
      </section>
    </main>
  );
}
