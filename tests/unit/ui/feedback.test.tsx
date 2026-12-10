import { render, screen } from "@testing-library/react";
import { Inbox } from "lucide-react";
import { describe, expect, it } from "vitest";

import { Avatar, initials } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Kbd } from "@/components/ui/kbd";
import { clampProgress, ProgressBar } from "@/components/ui/progress-bar";
import { Skeleton } from "@/components/ui/skeleton";

import { renderUI } from "./render";

describe("ProgressBar", () => {
  it("expone el progreso redondeado y acotado", () => {
    render(
      <ProgressBar label="Progreso del episodio" value={42.6} valueText="Quedan 20 minutos" />,
    );
    const bar = screen.getByRole("progressbar", { name: "Progreso del episodio" });
    expect(bar).toHaveAttribute("aria-valuenow", "43");
    expect(bar).toHaveAttribute("aria-valuetext", "Quedan 20 minutos");
  });

  it("sin valor es indeterminada", () => {
    render(<ProgressBar label="Cargando" />);
    expect(screen.getByRole("progressbar", { name: "Cargando" })).not.toHaveAttribute(
      "aria-valuenow",
    );
  });

  it("clampProgress limita a 0–100", () => {
    expect(clampProgress(-5)).toBe(0);
    expect(clampProgress(140)).toBe(100);
    expect(clampProgress(Number.NaN)).toBe(0);
  });
});

describe("Avatar", () => {
  it("iniciales de hasta dos palabras", () => {
    expect(initials("caro díaz")).toBe("CD");
    expect(initials("  Ana  ")).toBe("A");
    expect(initials("María José Pérez")).toBe("MJ");
    expect(initials("")).toBe("");
  });

  it("el fallback anuncia el nombre completo", () => {
    const { container } = render(<Avatar name="Beto Ruiz" />);
    expect(screen.getByText("Beto Ruiz")).toHaveClass("sr-only");
    // Las iniciales son decorativas: se pintan con CSS y no forman parte del nombre.
    expect(container.querySelector("[data-text='BR']")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("Skeleton, Kbd y EmptyState", () => {
  it("el skeleton es decorativo", () => {
    const { container } = render(<Skeleton shape="poster" />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });

  it("Kbd usa <kbd>", () => {
    render(<Kbd>OK</Kbd>);
    expect(screen.getByText("OK").tagName).toBe("KBD");
  });

  it("EmptyState muestra título, descripción y acción", () => {
    renderUI(
      <EmptyState
        icon={Inbox}
        title="Tu lista está vacía"
        description="Guardá títulos para después."
        action={<Button>Explorar</Button>}
      />,
    );
    expect(screen.getByRole("heading", { name: "Tu lista está vacía" })).toBeInTheDocument();
    expect(screen.getByText("Guardá títulos para después.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Explorar" })).toBeInTheDocument();
  });
});
