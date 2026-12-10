import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { IconButton } from "@/components/ui/icon-button";

describe("Button", () => {
  it("es type=button por defecto y usa la variante primary (aura)", () => {
    render(<Button>Reproducir</Button>);
    const button = screen.getByRole("button", { name: "Reproducir" });
    expect(button).toHaveAttribute("type", "button");
    expect(button.className).toContain("bg-aura");
  });

  it("secondary es de vidrio", () => {
    expect(buttonVariants({ variant: "secondary" })).toContain("glass");
  });

  it("en carga marca aria-busy y no dispara clicks", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Guardando
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Guardando" });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("asChild aplica los estilos al hijo (un link)", () => {
    render(
      <Button asChild variant="ghost">
        <a href="#explorar">Explorar</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Explorar" });
    expect(link).toHaveAttribute("href", "#explorar");
    expect(link.className).toContain("hover:bg-white/6");
  });

  it("className del consumidor pisa al de la variante", () => {
    render(<Button className="min-h-20">Alto</Button>);
    const button = screen.getByRole("button", { name: "Alto" });
    expect(button.className).toContain("min-h-20");
    expect(button.className).not.toContain("min-h-12");
  });
});

describe("IconButton", () => {
  it("usa `label` como nombre accesible", () => {
    render(
      <IconButton label="Agregar a Mi lista">
        <svg />
      </IconButton>,
    );
    expect(screen.getByRole("button", { name: "Agregar a Mi lista" })).toBeInTheDocument();
  });
});

function ControlledChip() {
  const [on, setOn] = useState(false);
  return (
    <Chip selected={on} onSelectedChange={setOn}>
      Drama
    </Chip>
  );
}

describe("Chip", () => {
  it("alterna aria-pressed cuando es un filtro", async () => {
    render(<ControlledChip />);
    const chip = screen.getByRole("button", { name: "Drama" });
    expect(chip).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(chip).toHaveAttribute("data-selected", "true");
  });

  it("sin `selected` es una acción simple, sin aria-pressed", () => {
    render(<Chip>Recientes</Chip>);
    expect(screen.getByRole("button", { name: "Recientes" })).not.toHaveAttribute("aria-pressed");
  });
});

describe("Badge", () => {
  it("“En vivo” lleva el punto pulsante (decorativo)", () => {
    const { container } = render(<Badge variant="live">En vivo</Badge>);
    expect(screen.getByText("En vivo")).toBeInTheDocument();
    const dot = container.querySelector(".animate-ui-live-pulse");
    expect(dot).not.toBeNull();
    expect(dot?.closest("[aria-hidden]")).not.toBeNull();
  });

  it("los badges de calidad no llevan punto", () => {
    const { container } = render(<Badge variant="quality">4K</Badge>);
    expect(container.querySelector(".animate-ui-live-pulse")).toBeNull();
  });
});
