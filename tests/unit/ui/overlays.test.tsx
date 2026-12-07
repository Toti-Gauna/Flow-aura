import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { UIProvider } from "@/components/ui/provider";
import { Sheet, SheetContent, SheetTrigger, shouldDismissSheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";

import { renderUI } from "./render";

describe("Dialog", () => {
  function Confirm({ description }: { description?: string }) {
    return (
      <Dialog>
        <DialogTrigger asChild>
          <Button>Eliminar</Button>
        </DialogTrigger>
        <DialogContent title="¿Eliminar el perfil?" description={description}>
          <DialogClose asChild>
            <Button variant="ghost">Cancelar</Button>
          </DialogClose>
        </DialogContent>
      </Dialog>
    );
  }

  it("abre con el título como nombre accesible y cierra con Esc", async () => {
    renderUI(<Confirm description="No se puede deshacer." />);
    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    const dialog = screen.getByRole("dialog", { name: "¿Eliminar el perfil?" });
    expect(dialog).toHaveAccessibleDescription("No se puede deshacer.");
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Eliminar" })).toHaveFocus();
  });

  it("sin descripción no deja un aria-describedby colgado", async () => {
    renderUI(<Confirm />);
    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(screen.getByRole("dialog")).not.toHaveAttribute("aria-describedby");
  });

  it("DialogContent fuera de <Dialog> avisa con un error claro", () => {
    expect(() => render(<DialogContent title="Suelto" />)).toThrow(/dentro de su raíz/);
  });
});

describe("Sheet", () => {
  it("cierra al soltar lejos o rápido hacia abajo", () => {
    expect(shouldDismissSheet(40, 100)).toBe(false);
    expect(shouldDismissSheet(160, 0)).toBe(true);
    expect(shouldDismissSheet(30, 900)).toBe(true);
    expect(shouldDismissSheet(-20, 900)).toBe(false);
  });

  it("abre como diálogo con manija de arrastre decorativa", async () => {
    const { baseElement } = renderUI(
      <Sheet>
        <SheetTrigger asChild>
          <Button>Opciones</Button>
        </SheetTrigger>
        <SheetContent title="Reproducción">Contenido</SheetContent>
      </Sheet>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Opciones" }));
    const sheet = screen.getByRole("dialog", { name: "Reproducción" });
    expect(sheet).toHaveAttribute("data-side", "bottom");
    expect(baseElement.querySelector(".cursor-grab")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("Tooltip", () => {
  it("aparece con el foco de teclado", async () => {
    renderUI(
      <Tooltip content="Agregar a Mi lista">
        <Button>+</Button>
      </Tooltip>,
    );
    await userEvent.tab();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Agregar a Mi lista");
  });
});

describe("Toast", () => {
  function Notify() {
    const toast = useToast();
    return (
      <Button onClick={() => toast({ title: "Agregado a Mi lista", tone: "success" })}>
        Guardar
      </Button>
    );
  }

  it("useToast() muestra el aviso", async () => {
    renderUI(<Notify />);
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("Agregado a Mi lista")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Descartar" })).toBeInTheDocument();
  });

  it("useToast() sin provider falla con un mensaje útil", () => {
    expect(() => render(<Notify />)).toThrow(/ToastProvider/);
  });
});

describe("UIProvider", () => {
  it("publica la capacidad y, si se fuerza, la plataforma en <html>", () => {
    const root = document.documentElement;
    root.dataset.device = "desktop";
    const { unmount } = render(
      <UIProvider capability="lite">
        <span>hola</span>
      </UIProvider>,
    );
    expect(root.dataset.capability).toBe("lite");
    expect(root.dataset.device).toBe("desktop");
    unmount();

    render(
      <UIProvider device="tv" capability="high">
        <span>hola</span>
      </UIProvider>,
    );
    expect(root.dataset.device).toBe("tv");
    expect(root.dataset.capability).toBe("high");
  });
});
