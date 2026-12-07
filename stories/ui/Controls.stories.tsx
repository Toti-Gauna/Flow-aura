import { Grid2x2, List, Volume1, Volume2 } from "lucide-react";
import { useState } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import preview from "../../.storybook/preview";

const meta = preview.meta({ title: "Design System/Controles" });

export default meta;

const sections = [
  { value: "episodios", label: "Episodios" },
  { value: "similares", label: "Similares" },
  { value: "extras", label: "Tráilers y extras" },
  { value: "detalles", label: "Detalles" },
];

function SeriesTabs({ variant }: { variant: "underline" | "pill" }) {
  return (
    <Tabs defaultValue="episodios" variant={variant} className="max-w-2xl">
      <TabsList aria-label="Secciones de la serie">
        {sections.map((section) => (
          <TabsTrigger key={section.value} value={section.value}>
            {section.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {sections.map((section) => (
        <TabsContent key={section.value} value={section.value} className="text-text-secondary">
          Contenido de “{section.label}”.
        </TabsContent>
      ))}
    </Tabs>
  );
}

/** El indicador se desliza entre pestañas con un `layoutId` compartido. */
export const TabsSubrayado = meta.story({ render: () => <SeriesTabs variant="underline" /> });

export const TabsPildora = meta.story({ render: () => <SeriesTabs variant="pill" /> });

/** Flechas ← → mueven el foco; en TV el foco es grande y con glow. */
export const TabsFocoTV = meta.story({
  render: () => <SeriesTabs variant="underline" />,
  globals: { device: "tv" },
  play: async ({ userEvent }) => {
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
  },
});

const quality = [
  { value: "auto", label: "Auto" },
  { value: "hd", label: "HD" },
  { value: "4k", label: "4K" },
] as const;

export const Segmentado = meta.story({
  render: () => (
    <div className="flex flex-col items-start gap-6">
      <SegmentedControl label="Calidad de video" options={quality} defaultValue="auto" />
      <SegmentedControl
        label="Vista"
        size="sm"
        defaultValue="grid"
        options={[
          { value: "grid", label: "Grilla", icon: <Grid2x2 /> },
          { value: "list", label: "Lista", icon: <List /> },
        ]}
      />
      <SegmentedControl
        label="Idioma"
        defaultValue="es"
        options={[
          { value: "es", label: "Español" },
          { value: "en", label: "Inglés" },
          { value: "pt", label: "Portugués", disabled: true },
        ]}
      />
    </div>
  ),
});

export const Interruptores = meta.story({
  render: () => (
    <div className="flex max-w-sm flex-col gap-5">
      <Switch label="Reproducción automática" defaultChecked />
      <Switch
        label="Avances al navegar"
        description="Reproduce tráilers sin sonido en las fichas."
      />
      <Switch label="Control parental" disabled />
      <div className="flex items-center gap-3">
        <Switch aria-label="Sin etiqueta visible" defaultChecked />
        <Switch aria-label="Apagado" />
      </div>
    </div>
  ),
});

function VolumeSlider() {
  const [volume, setVolume] = useState([40]);
  const level = volume[0] ?? 0;
  const Icon = level > 50 ? Volume2 : Volume1;
  return (
    <div className="flex max-w-sm items-center gap-4">
      <Icon aria-hidden className="size-5 text-text-secondary" />
      <Slider
        label="Volumen"
        value={volume}
        onValueChange={setVolume}
        formatValue={(v) => `${v} %`}
      />
      <span className="w-10 text-right text-caption text-text-secondary tabular-nums">{level}</span>
    </div>
  );
}

export const Deslizadores = meta.story({
  render: () => (
    <div className="flex max-w-sm flex-col gap-8">
      <VolumeSlider />
      <Slider label="Duración" defaultValue={[20, 90]} formatValue={(v) => `${v} minutos`} />
      <Slider label="Brillo" defaultValue={[60]} disabled />
    </div>
  ),
});

export const FocoTV = meta.story({
  render: () => (
    <div className="flex max-w-xl flex-col gap-8">
      <Switch label="Reproducción automática" defaultChecked />
      <SegmentedControl label="Calidad de video" options={quality} defaultValue="hd" />
      <VolumeSlider />
    </div>
  ),
  globals: { device: "tv" },
  play: async ({ userEvent }) => {
    await userEvent.tab();
    await userEvent.tab();
  },
});
