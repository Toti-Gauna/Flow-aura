import { useState } from "react";
import { expect } from "storybook/test";

import { ProfileAvatar } from "@/components/accounts/profile-avatar";
import { TextField } from "@/components/accounts/text-field";
import { NumberPad, PinDots } from "@/components/tv";
import { AURA_PALETTES, AVATARS, paletteColors } from "@/lib/accounts";

import preview from "../../.storybook/preview";

/**
 * Piezas de las cuentas (fase 9): avatares de perfil (objetos y animales, ninguna persona) con
 * las ocho auras, el campo de texto de los formularios y el teclado numérico del PIN, que se
 * maneja con el mouse, el teclado o el control remoto.
 */
const meta = preview.meta({
  title: "Cuentas/Perfiles y PIN",
  component: ProfileAvatar,
});

export default meta;

export const AvataresYAuras = meta.story({
  name: "Avatares y auras",
  render: () => (
    <div className="flex flex-col gap-6">
      <ul className="grid grid-cols-4 gap-4 sm:grid-cols-8" aria-label="Avatares">
        {AVATARS.map((avatar, index) => (
          <li key={avatar.id} className="flex flex-col items-center gap-2">
            <ProfileAvatar
              name={avatar.label.es}
              avatar={avatar.id}
              palette={paletteColors(AURA_PALETTES[index % AURA_PALETTES.length]!.id)}
              className="size-16"
            />
            <span className="text-caption text-text-secondary">{avatar.label.es}</span>
          </li>
        ))}
      </ul>
      <ul className="flex flex-wrap gap-4" aria-label="Auras">
        {AURA_PALETTES.map((palette) => (
          <li key={palette.id} className="flex flex-col items-center gap-2">
            <ProfileAvatar
              name={palette.label.es}
              avatar="orbe"
              palette={palette.colors}
              className="size-12"
            />
            <span className="text-caption text-text-secondary">{palette.label.es}</span>
          </li>
        ))}
      </ul>
    </div>
  ),
});

export const Campos = meta.story({
  render: () => (
    <form className="flex max-w-sm flex-col gap-4" onSubmit={(event) => event.preventDefault()}>
      <TextField
        label="Email"
        type="email"
        defaultValue="ana@ejemplo"
        error="Ingresá un email válido."
      />
      <TextField label="Contraseña" type="password" hint="Al menos 8 caracteres." />
    </form>
  ),
  play: async ({ canvas }) => {
    const email = canvas.getByRole("textbox", { name: "Email" });
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(email).toHaveAccessibleDescription("Ingresá un email válido.");
  },
});

function PinPad() {
  const [value, setValue] = useState("");
  const [done, setDone] = useState(false);
  return (
    <div className="flex max-w-xs flex-col gap-4">
      <PinDots length={4} filled={value.length} />
      <NumberPad
        value={value}
        onChange={setValue}
        onSubmit={() => setDone(true)}
        maxLength={4}
        focusPrefix="story:pin"
      />
      <p aria-live="polite" className="text-center text-caption text-text-secondary">
        {done ? `PIN de ${value.length} dígitos listo` : "Elegí 4 dígitos"}
      </p>
    </div>
  );
}

export const TecladoDePin = meta.story({
  name: "Teclado de PIN",
  render: () => <PinPad />,
  play: async ({ canvas, userEvent }) => {
    for (const digit of "2468") {
      await userEvent.click(canvas.getByRole("button", { name: digit }));
    }
    await userEvent.click(canvas.getByRole("button", { name: "Confirmar" }));
    await expect(canvas.getByText("PIN de 4 dígitos listo")).toBeVisible();
  },
});
