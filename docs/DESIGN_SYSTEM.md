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

## Vidrio

Utility `glass`: fondo `surface-2` al 62 %, `backdrop-blur` 20 px + saturación, borde degradado de 1 px (capa `::before` enmascarada) e highlight interior. Bajo `data-capability="lite"` se convierte en una superficie opaca sin blur.

## Plataforma y capacidad

`<UIProvider>` (en `app/layout.tsx` y en el decorator de Storybook) publica en `<html>`:

- `data-capability`: `ultra | high | balanced | lite`. Variante Tailwind `lite:` (sin blur, sin shimmer).
- `data-device`: `tv | mobile | desktop`. Variante `tv:` (UI de 10 pies). El layout lo fija en `desktop`; el provider solo lo pisa si recibe `device` (Storybook, tests).

Además configura `motion` (`MotionProvider`), el trazo de los íconos Lucide (1.75), tooltips y toasts.

## Accesibilidad base

Foco visible de 3 px con glow de aura (`:focus-visible`), enlace "Saltar al contenido" y `prefers-reduced-motion` global (fades de 120 ms). Los controles repiten el glow con `focusGlow` (la sombra de la capa base pierde contra sus `shadow-*`) y en TV crecen (escala 1.06) con glow `lg`. Todas las stories pasan axe; los rojos `danger` y `live` se oscurecen un 20 % en oklab bajo texto claro para llegar a 4.5:1.

## Componentes

Viven en `components/ui` (barrel `components/ui/index.ts`), con Radix como primitivas sin estilo y `cva` + `cn` para las variantes. Stories en `stories/ui` (`Design System/*`).

| Componente         | Notas                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `Button`           | `primary` (aura), `secondary` (vidrio), `ghost`, `danger`; `sm/md/lg`, `loading`, `asChild`. |
| `IconButton`       | Circular, `label` obligatorio como nombre accesible.                                         |
| `Chip`             | Filtro con `aria-pressed` si recibe `selected`; acción simple si no.                         |
| `Badge`            | `quality` (4K, HDR, Dolby Atmos), `new`, `live` (punto pulsante), `neutral`.                 |
| `Tooltip`          | Vidrio; abre con hover y con foco.                                                           |
| `Dialog`           | Título obligatorio; entra con escala + blur; Esc y la X cierran.                             |
| `Sheet`            | `bottom` (arrastrable desde la manija) o `right`; misma API que `Dialog`.                    |
| `Toast`            | `useToast()({ title, description, tone, action })`; swipe a la derecha descarta.             |
| `Tabs`             | `underline` o `pill`; indicador con `layoutId`.                                              |
| `SegmentedControl` | Selección exclusiva que nunca queda vacía; thumb con `layoutId`.                             |
| `Switch`           | Con `label` y `description` asociados.                                                       |
| `Slider`           | `label` y `formatValue` para lectores; dos valores = rango.                                  |
| `Skeleton`         | `rect`, `text`, `circle`, `poster`, `backdrop`; shimmer teñido de aura.                      |
| `Avatar`           | Imagen con fallback a iniciales; `active` agrega anillo aura.                                |
| `ProgressBar`      | `thin/md/lg`, determinada o indeterminada.                                                   |
| `Kbd`              | Teclas y botones del control remoto.                                                         |
| `EmptyState`       | Ícono, título, descripción y acciones; entra con `Enter`.                                    |
