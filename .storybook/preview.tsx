import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/nextjs-vite";

import { UIProvider } from "../components/ui/provider";
import type { Capability, DeviceTier } from "../lib/device";
import { fontDisplay, fontSans } from "../lib/fonts";

import "../app/globals.css";

// Mismas variables de fuente que app/layout.tsx.
document.documentElement.classList.add(fontSans.variable, fontDisplay.variable);
document.documentElement.lang = "es-AR";

export default definePreview({
  addons: [addonDocs(), addonA11y()],
  globalTypes: {
    device: {
      description: "Plataforma (variantes tv:)",
      toolbar: {
        title: "Plataforma",
        icon: "mobile",
        items: [
          { value: "desktop", title: "Desktop" },
          { value: "mobile", title: "Mobile" },
          { value: "tv", title: "TV (10 pies)" },
        ],
        dynamicTitle: true,
      },
    },
    capability: {
      description: "Capacidad gráfica (lite apaga el vidrio)",
      toolbar: {
        title: "Capacidad",
        icon: "lightning",
        items: [
          { value: "high", title: "High" },
          { value: "lite", title: "Lite" },
        ],
        dynamicTitle: true,
      },
    },
    motion: {
      description: "Movimiento",
      toolbar: {
        title: "Movimiento",
        icon: "transfer",
        items: [
          { value: "user", title: "Según el sistema" },
          { value: "always", title: "Reducido" },
          { value: "never", title: "Completo" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    backgrounds: { value: "bg" },
    device: "desktop",
    capability: "high",
    motion: "user",
  },
  decorators: [
    (Story, { globals }) => (
      <UIProvider
        device={globals.device as DeviceTier}
        capability={globals.capability as Capability}
        reducedMotion={globals.motion as "user" | "always" | "never"}
      >
        <Story />
      </UIProvider>
    ),
  ],
  parameters: {
    layout: "padded",
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: {
      options: {
        bg: { name: "Flow Aura · bg", value: "#07070b" },
        surface1: { name: "Surface 1", value: "#0e0e16" },
        surface2: { name: "Surface 2", value: "#151522" },
      },
    },
    viewport: {
      options: {
        mobile: {
          name: "Mobile 390×844",
          styles: { width: "390px", height: "844px" },
          type: "mobile",
        },
        desktop: {
          name: "Desktop 1440×900",
          styles: { width: "1440px", height: "900px" },
          type: "desktop",
        },
        tv: {
          name: "TV 1920×1080",
          styles: { width: "1920px", height: "1080px" },
          type: "desktop",
        },
      },
    },
    a11y: { test: "todo" },
  },
});
