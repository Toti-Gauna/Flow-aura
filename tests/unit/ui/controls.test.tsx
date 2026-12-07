import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { renderUI } from "./render";

function SeriesTabs({ onValueChange }: { onValueChange?: (value: string) => void }) {
  return (
    <Tabs defaultValue="episodios" onValueChange={onValueChange}>
      <TabsList aria-label="Secciones">
        <TabsTrigger value="episodios">Episodios</TabsTrigger>
        <TabsTrigger value="similares">Similares</TabsTrigger>
      </TabsList>
      <TabsContent value="episodios">Lista de episodios</TabsContent>
      <TabsContent value="similares">Títulos similares</TabsContent>
    </Tabs>
  );
}

describe("Tabs", () => {
  it("cambia de panel y mueve el indicador a la pestaña activa", async () => {
    const onValueChange = vi.fn();
    const { container } = renderUI(<SeriesTabs onValueChange={onValueChange} />);
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Lista de episodios");

    await userEvent.click(screen.getByRole("tab", { name: "Similares" }));

    expect(onValueChange).toHaveBeenCalledWith("similares");
    expect(screen.getByRole("tab", { name: "Similares" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Títulos similares");
    const indicators = container.querySelectorAll('[role="tab"] > span[aria-hidden]');
    expect(indicators).toHaveLength(1);
    expect(indicators[0]?.closest('[role="tab"]')).toHaveTextContent("Similares");
  });

  it("se navega con flechas", async () => {
    renderUI(<SeriesTabs />);
    await userEvent.tab();
    expect(screen.getByRole("tab", { name: "Episodios" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Similares" })).toHaveFocus();
  });
});

describe("SegmentedControl", () => {
  const options = [
    { value: "auto", label: "Auto" },
    { value: "hd", label: "HD" },
  ] as const;

  it("selecciona y nunca queda vacío", async () => {
    const onValueChange = vi.fn();
    renderUI(
      <SegmentedControl
        label="Calidad"
        options={options}
        defaultValue="auto"
        onValueChange={onValueChange}
      />,
    );
    const group = screen.getByRole("radiogroup", { name: "Calidad" });
    expect(group).toBeInTheDocument();
    const hd = screen.getByRole("radio", { name: "HD" });
    await userEvent.click(hd);
    expect(onValueChange).toHaveBeenLastCalledWith("hd");
    expect(hd).toHaveAttribute("aria-checked", "true");

    await userEvent.click(hd);
    expect(hd).toHaveAttribute("aria-checked", "true");
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });
});

describe("Switch", () => {
  it("la etiqueta visible es el nombre y la descripción se asocia", async () => {
    renderUI(<Switch label="Subtítulos" description="Español (Latinoamérica)" />);
    const control = screen.getByRole("switch", { name: "Subtítulos" });
    expect(control).toHaveAccessibleDescription("Español (Latinoamérica)");
    expect(control).toHaveAttribute("aria-checked", "false");
    await userEvent.click(screen.getByText("Subtítulos"));
    expect(control).toHaveAttribute("aria-checked", "true");
  });
});

describe("Slider", () => {
  it("cada manija tiene nombre y texto de valor", async () => {
    renderUI(<Slider label="Volumen" defaultValue={[40]} formatValue={(v) => `${v} %`} />);
    const thumb = screen.getByRole("slider", { name: "Volumen" });
    expect(thumb).toHaveAttribute("aria-valuenow", "40");
    expect(thumb).toHaveAttribute("aria-valuetext", "40 %");
    thumb.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(thumb).toHaveAttribute("aria-valuenow", "41");
    expect(thumb).toHaveAttribute("aria-valuetext", "41 %");
  });

  it("como rango nombra mínimo y máximo", () => {
    renderUI(<Slider label="Duración" defaultValue={[20, 90]} />);
    expect(screen.getByRole("slider", { name: "Duración mínimo" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Duración máximo" })).toBeInTheDocument();
  });
});
