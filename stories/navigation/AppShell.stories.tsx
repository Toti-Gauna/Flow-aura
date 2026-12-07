import { expect, waitFor } from "storybook/test";

import { AppShell } from "@/components/navigation";
import { FocusableLink, FocusableRail, RailItem } from "@/components/tv";
import { auraStyle } from "@/lib/aura";
import { catalog } from "@/lib/content/mock/catalog";

import preview from "../../.storybook/preview";

/**
 * Estructura de la app por plataforma: barra superior (desktop), tab bar inferior (mobile)
 * y menú lateral que se expande con el foco (TV). Cambiá la plataforma desde la barra de
 * herramientas; en TV se navega con las flechas.
 */
const meta = preview.meta({
  title: "Navegación/Estructura de la app",
  component: AppShell,
  parameters: {
    layout: "fullscreen",
    nextjs: { appDirectory: true, navigation: { pathname: "/home" } },
  },
});

export default meta;

const titles = catalog().map((entry) => entry.title);
const base = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`;
const rails = [
  { id: "top10", title: "Top 10 en Argentina hoy", items: titles.slice(0, 10) },
  { id: "new", title: "Nuevos estrenos", items: titles.slice(10, 20) },
  { id: "trending", title: "Tendencias", items: titles.slice(20, 30) },
];

/** Póster de muestra: el arte va de fondo para no depender del optimizador de imágenes. */
function Rails() {
  return (
    <div className="flex flex-col gap-8 tv:gap-10">
      <h1 className="sr-only">Inicio</h1>
      {rails.map((rail, railIndex) => (
        <FocusableRail key={rail.id} id={rail.id} title={rail.title}>
          {rail.items.map((title, index) => (
            <RailItem key={title.slug}>
              <FocusableLink
                href={`/title/${title.slug}`}
                focusKey={`rail-${rail.id}:${title.slug}`}
                initialFocus={railIndex === 0 && index === 0}
                aria-label={title.name}
                style={{
                  ...auraStyle(title.palette),
                  backgroundImage: `url(${base(title.images.poster)})`,
                }}
                className="block aspect-[2/3] w-32 rounded-lg bg-surface-2 bg-cover bg-center transition-transform duration-(--duration-fast) data-[focused=true]:scale-[1.08] data-[focused=true]:outline-3 data-[focused=true]:outline-offset-3 data-[focused=true]:outline-(--aura-1) sm:w-40 tv:w-52 desktop:w-44"
              />
            </RailItem>
          ))}
        </FocusableRail>
      ))}
    </div>
  );
}

export const Desktop = meta.story({
  render: () => (
    <AppShell>
      <Rails />
    </AppShell>
  ),
  globals: { device: "desktop" },
});

export const Mobile = meta.story({
  ...Desktop.input,
  globals: { device: "mobile", viewport: { value: "mobile" } },
});

export const TV = meta.story({
  ...Desktop.input,
  globals: { device: "tv" },
});

/** En TV, ← desde el primer póster abre el menú lateral con foco en la sección activa. */
export const TVMenuExpandido = meta.story({
  ...Desktop.input,
  globals: { device: "tv" },
  play: async ({ canvas, userEvent }) => {
    const first = await canvas.findByRole("link", { name: titles[0]!.name });
    await waitFor(() => expect(first).toHaveAttribute("data-focused", "true"));
    await userEvent.keyboard("{ArrowLeft}");
    const nav = canvas.getByRole("navigation", { name: "Principal" });
    await waitFor(() => expect(nav).toHaveAttribute("data-expanded", "true"));
  },
});
