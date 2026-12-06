# Design system

Fuente de verdad: bloque `@theme static` de `app/globals.css`. Espejo en TS: `lib/design/tokens.ts`. Verificado por `tests/unit/tokens-sync.test.ts`.

## Color

| Token            | Valor     |
| ---------------- | --------- |
| `bg`             | `#07070b` |
| `surface-1`      | `#0e0e16` |
| `surface-2`      | `#151522` |
| `text-primary`   | `#f5f5fa` |
| `text-secondary` | `#a1a1b5` |
| `brand-violet`   | `#7b5cff` |
| `brand-magenta`  | `#e040fb` |
| `brand-cyan`     | `#22d3ee` |
| `success`        | `#34d399` |
| `warning`        | `#fbbf24` |
| `danger`         | `#f43f5e` |
| `live`           | `#ff3b5c` |

## Aura dinámica

`--aura-1`, `--aura-2`, `--aura-3` arrancan con los colores de marca y se reescriben en runtime con la paleta del título en foco. Los utilities `bg-aura-1`, `text-aura-2`, etc. y `shadow-glow-*` las consumen. `--gradient-aura` es el gradiente de marca (utilities `bg-aura` y `text-aura`).

## Radios y sombras

Radios `sm 6 · md 12 · lg 20 · xl 28` px. Sombras `glow-sm/md/lg` teñidas con el aura (sin sombras negras).

## Tipografía

Escala fluida con `clamp()`: `caption`, `body`, `lead`, `title`, `headline`, `display`. En TV (`html[data-device="tv"]`) el tamaño raíz sube al 150 %, de modo que el cuerpo parte de 24 px.

- Texto: **Inter** variable (`next/font/google`), variable CSS `--font-inter`.
- Display: **pendiente.** General Sans / Clash Display (Fontshare) no pudo descargarse desde el entorno de desarrollo. Mientras tanto `--font-display` cae a Inter. Para activarla:
  1. Descargar General Sans (variable o Medium/Semibold) desde Fontshare a `public/fonts/`.
  2. En `lib/fonts.ts` exportar `fontDisplay = localFont({ src: "../public/fonts/GeneralSans-Variable.woff2", variable: "--font-display-loaded", display: "swap" })`.
  3. En `app/layout.tsx` sumar `fontDisplay.variable` al `className` de `<html>` (y en `.storybook/preview.tsx`).

## Accesibilidad base

Foco visible de 3 px con glow de aura (`:focus-visible`), enlace "Saltar al contenido" y `prefers-reduced-motion` global (fades de 120 ms).
