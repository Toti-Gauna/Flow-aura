import { useState } from "react";

import { AuraIntro } from "@/components/brand/aura-intro";
import { AuraLogo } from "@/components/brand/aura-logo";
import { Button } from "@/components/ui/button";

import preview from "../../.storybook/preview";

const meta = preview.meta({
  title: "Marca/Logo e intro",
  component: AuraLogo,
  args: { variant: "wordmark", tone: "gradient", title: "Aura", className: "h-24 w-auto" },
  argTypes: {
    variant: { control: "inline-radio", options: ["wordmark", "mark"] },
    tone: { control: "inline-radio", options: ["gradient", "solid"] },
  },
});

export default meta;

/** Wordmark con el degradé teal de marca. */
export const Wordmark = meta.story({});

/** Isotipo (el anillo con el play) para íconos y la barra lateral de la TV. */
export const Isotipo = meta.story({ args: { variant: "mark", className: "size-24" } });

export const Variantes = meta.story({
  render: () => (
    <div className="flex flex-wrap items-center gap-10">
      <AuraLogo className="h-20 w-auto" title="Aura" />
      <AuraLogo className="h-20 w-auto" tone="solid" title="Aura" />
      <AuraLogo className="size-20" variant="mark" title="Aura" />
      <AuraLogo className="size-20" variant="mark" tone="solid" title="Aura" />
    </div>
  ),
});

function IntroDemo() {
  const [run, setRun] = useState(0);
  return (
    <div className="grid min-h-60 place-items-center">
      <Button
        onClick={() => {
          // Al terminar, la intro se marca como vista ("done"): se vuelve a habilitar.
          document.documentElement.dataset.intro = "play";
          setRun((n) => n + 1);
        }}
      >
        Repetir intro
      </Button>
      <AuraIntro key={run} />
    </div>
  );
}

/**
 * La intro de entrada a pantalla completa. En la app la habilita el script de arranque una
 * vez por sesión; acá se fuerza. Cualquier tecla o toque la saltea.
 */
export const Intro = meta.story({
  beforeEach: () => {
    const html = document.documentElement;
    html.dataset.intro = "play";
    return () => {
      delete html.dataset.intro;
    };
  },
  parameters: { layout: "fullscreen" },
  render: () => <IntroDemo />,
});
