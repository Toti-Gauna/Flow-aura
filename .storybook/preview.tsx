import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/nextjs-vite";

import { fontSans } from "../lib/fonts";

import "../app/globals.css";

// Mismas variables de fuente que app/layout.tsx.
document.documentElement.classList.add(fontSans.variable);
document.documentElement.lang = "es-AR";

export default definePreview({
  addons: [addonDocs(), addonA11y()],
  initialGlobals: {
    backgrounds: { value: "bg" },
  },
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
