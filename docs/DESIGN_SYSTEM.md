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
| `brand-teal`     | `#00ddb3` |
| `brand-violet`   | `#7b5cff` |
| `brand-magenta`  | `#e040fb` |
| `brand-cyan`     | `#22d3ee` |
| `success`        | `#34d399` |
| `warning`        | `#fbbf24` |
| `danger`         | `#f43f5e` |
| `live`           | `#ff3b5c` |

## Aura dinámica

`--aura-1`, `--aura-2`, `--aura-3` arrancan con los colores de marca y se reescriben en runtime con la paleta del título en foco (`components/aura`; detalle en [ARCHITECTURE.md](ARCHITECTURE.md#home-y-medios)). Están registradas con `@property` para que el cambio se interpole en 900 ms, y dentro del `AuraScope` `--gradient-aura` se arma con ellas. Los utilities `bg-aura-1`, `text-aura-2`, etc. y `shadow-glow-*` las consumen. `--gradient-aura` es el gradiente de marca (utilities `bg-aura` y `text-aura`).

## Radios y sombras

Radios `sm 6 · md 12 · lg 20 · xl 28` px. Sombras `glow-sm/md/lg` teñidas con el aura (sin sombras negras).

## Tipografía

Escala fluida con `clamp()`: `caption`, `body`, `lead`, `title`, `headline`, `display`. En TV (`html[data-device="tv"]`) el tamaño raíz sube al 150 %, de modo que el cuerpo parte de 24 px.

- Texto: **Inter** variable (`next/font/google`), variable CSS `--font-inter`.
- Display: **Outfit** variable (`next/font/google`), geométrica y redondeada como el wordmark de Aura. Expone `--font-display-loaded`, que alimenta `--font-display` (títulos, hero y Kids). Se suma en `app/[lang]/layout.tsx` y en `.storybook/preview.tsx`.

## Marca

- **Logo:** `components/brand/aura-logo.tsx` dibuja el wordmark "aura" (trazos redondeados; la primera "a" es el anillo con el play) y el isotipo en SVG propio, con degradé teal o en un solo color (`variant`, `tone`). La geometría vive en `AURA_LOGO` y la reusa la intro. `app/icon.svg` es el isotipo.
- **Paleta:** el teal `#00ddb3` es el color de marca; el aura por defecto es teal, cian y violeta (`defaultAura`).
- **Intro de entrada:** `AuraIntro` (ver [MOTION.md](MOTION.md#intro-de-marca)).
- **Aviso:** el pie aclara que es un prototipo de diseño no oficial, sin relación con Flow ni con sus dueños.

## Vidrio

Utility `glass`: fondo `surface-2` al 62 %, `backdrop-blur` 20 px + saturación, borde degradado de 1 px (capa `::before` enmascarada) e highlight interior. Bajo `data-capability="lite"` se convierte en una superficie opaca sin blur.

## Plataforma y capacidad

`<UIProvider>` (en `app/[lang]/layout.tsx` y en el decorator de Storybook) publica en `<html>`:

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

### Cards de medios

En `components/media` (stories en **Medios / Home**). Todas comparten `CardShell`: escala
1 → 1.08 con spring al enfocar o pasar el mouse, tilt 3D en desktop, glow del aura y contorno
de foco visible.

| Card                   | Uso                                                                 |
| ---------------------- | ------------------------------------------------------------------- |
| `PosterCard`           | Póster 2:3 con badges de calidad y estreno; `fluid` para grillas.   |
| `LandscapeCard`        | Backdrop 16:9 con el nombre.                                        |
| `Top10Card`            | Número gigante con contorno del aura detrás del póster.             |
| `ContinueWatchingCard` | Backdrop, barra de progreso y "Faltan 23 min" o el episodio.        |
| `ChannelCard`          | Canal en vivo: programa actual, horario y progreso que avanza solo. |
| `CollectionCard`       | Tres pósters en abanico sobre el degradado de la colección.         |
| `UpcomingCard`         | Póster, fecha de estreno y botón "Recordarme".                      |
| `GameCard`             | Acceso a un juego de la plataforma (Aura Flow).                     |

### Ficha, búsqueda y Kids

Stories en **Catálogo / Ficha, búsqueda y Kids**.

| Componente      | Uso                                                                                  |
| --------------- | ------------------------------------------------------------------------------------ |
| `EpisodeList`   | Selector de temporada con indicador animado (`layoutId`) y episodios con progreso.   |
| `CastRail`      | Elenco con avatar de iniciales; cada persona abre la búsqueda por su nombre.         |
| `TechSheet`     | Datos del título, idiomas, subtítulos y audiodescripción.                            |
| `Reactions`     | "No es para mí", "Me gusta", "Me encanta", con conteo.                               |
| `TrailerButton` | Abre el tráiler con sonido y controles en un diálogo.                                |
| `SearchBox`     | Combobox con sugerencias (flechas, Enter, Escape) y micrófono si hay Web Speech API. |
| `TvKeyboard`    | Teclado en pantalla para buscar con el control remoto.                               |
| `GenreExplorer` | Tarjetas de género que se inclinan en 3D con el puntero y tiñen el aura.             |
| `Mascot`        | Auri, la mascota de Kids: mira al puntero, parpadea y salta al tocarla.              |
| `ParentalGate`  | PIN o cuenta para adultos con teclado numérico (también responde al teclado físico). |

Kids usa su propio lenguaje: fondo violeta y azul, bordes de color por estante, esquinas de
1.75 rem y tipografía más grande. Con movimiento reducido, la mascota se queda quieta.
