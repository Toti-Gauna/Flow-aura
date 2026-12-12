# Design system

Fuente de verdad: bloque `@theme static` de `app/globals.css`. Espejo en TS: `lib/design/tokens.ts`. Verificado por `tests/unit/tokens-sync.test.ts`.

## Color

| Token            | Valor     |
| ---------------- | --------- |
| `bg`             | `#07070b` |
| `surface-1`      | `#0e0e16` |
| `surface-2`      | `#151522` |
| `surface-3`      | `#1e1e30` |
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

## Dirección visual

Lienzo casi negro con una malla de luz ambiente (`aura-mesh`: tres halos del aura activa). El arte del contenido es el protagonista y todo el cromo (navegación, paneles, controles) es vidrio. La identidad es propia: teal de marca y la re-tinción de la página con la paleta del título en foco.

## Radios y sombras

Radios `sm 6 · md 12 · lg 20 · xl 28` px, con un uso fijo:

| Radio          | Dónde                                                                             |
| -------------- | --------------------------------------------------------------------------------- |
| `rounded-sm`   | Teclas (`Kbd`), marcas mínimas.                                                   |
| `rounded-md`   | Ítems dentro de un panel (opciones de menú, miniaturas, celdas, teclas).          |
| `rounded-lg`   | Tarjetas de medios, filas de lista, toasts, tarjetas dentro de una grilla.        |
| `rounded-xl`   | Paneles: diálogos, sheets, mega-menú, tarjetas de auth, secciones de vidrio.      |
| `rounded-full` | Todo lo pulsable: botones, chips, badges, campos de texto, cápsula de navegación. |

No se usan `rounded-2xl` ni `rounded-3xl` (son de la escala por defecto de Tailwind y no encajan en la propia).

Sombras:

- `shadow-depth-sm/md/lg`: profundidad (negro suave) que despega el vidrio y las tarjetas del lienzo.
- `shadow-lift`: tarjeta levantada con hover o foco (profundidad + halo del aura).
- `shadow-glow-sm/md/lg`: halo teñido con el aura (CTA, foco, ítem activo).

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

Todo el cromo sale de cinco utilities de `app/globals.css`. Comparten anatomía: tinte translúcido, velo de luz arriba, borde especular degradado de 1 px (capa `::before` enmascarada que termina en el color del aura), highlight interior y sombra de profundidad.

| Utility        | Blur  | Uso                                                                                            |
| -------------- | ----- | ---------------------------------------------------------------------------------------------- |
| `glass-subtle` | 12 px | Controles chicos sobre arte: botón secundario, metadatos del billboard, selector de temporada. |
| `glass`        | 24 px | Paneles y tarjetas destacadas: auth, buscador, barra del player, bloques de la landing.        |
| `glass-strong` | 40 px | Lo que flota sobre contenido: navegación, diálogos, sheets, menús, toasts, tooltips, previews. |
| `glass-flat`   | no    | Ítems que se repiten (filas, grillas, chips): mismo borde y highlight, sin `backdrop-filter`.  |
| `card-edge`    | no    | Solo el borde especular, por encima del arte de una tarjeta (el host necesita `relative`).     |

Reglas:

- El vidrio pone `position: relative`, `isolation` y usa `::before`; `fixed`/`absolute`/`sticky` lo pisan sin problema. No uses `before:` en un elemento de vidrio.
- La sombra usa las variables componibles de Tailwind: `shadow-*`, `ring-*`, `inset-ring-*` e `inset-shadow-*` se suman al vidrio (el highlight interior no se pierde con `shadow-glow-md`).
- Pocas capas con blur a la vez: una por zona (la cápsula, un panel, un overlay). Para listas y grillas, `glass-flat`. No anides vidrio con blur dentro de vidrio con blur: el hijo solo desenfoca al padre. Si un panel de vidrio lleva un menú de vidrio, el vidrio del padre va en una capa hermana (`<span aria-hidden className="glass-strong absolute inset-0 -z-10 rounded-full" />`), como en `TopNav`.
- El velo de los overlays (`Scrim`) no desenfoca: el blur lo pone el panel.
- Estado activo o seleccionado sobre vidrio: `bg-aura-1/24 text-text-primary shadow-glow-sm inset-ring inset-ring-aura-1/70` (chips, filtros) o `bg-white/12 inset-ring inset-ring-white/18 shadow-glow-sm` (navegación).
- Capacidad: en `balanced` el blur baja (y `glass-subtle` lo pierde); en `lite` y con `prefers-reduced-transparency: reduce` todos los niveles son superficies opacas sin `backdrop-filter`.

Otros utilities de composición:

| Utility         | Uso                                                                                  |
| --------------- | ------------------------------------------------------------------------------------ |
| `aura-mesh`     | Luz ambiente del lienzo (la usan `AuraScope`, la portada, auth y el 404).            |
| `scrim-canvas`  | Fundido del arte hacia el lienzo: abajo, a la izquierda y arriba (billboard, ficha). |
| `eyebrow`       | Sobretítulo en mayúsculas espaciadas; con `text-aura-1` sobre un título de sección.  |
| `section-title` | Título de rail o de bloque (un escalón debajo de `text-title`).                      |

### Jerarquía tipográfica

- `text-display`: solo el título del billboard, de la ficha y de Kids.
- `text-headline`: título de página (`h1`) y titulares de la landing.
- `text-title`: título de diálogo, sheet, estado vacío y bloques con sobretítulo.
- `section-title`: rails y secciones de una pantalla.
- `text-lead` / `text-body` / `text-caption`: bajada, cuerpo y metadatos.

### Navegación

- Desktop (`TopNav`): cápsula flotante de vidrio. Arriba ocupa el ancho de la página con vidrio liviano; al scrollear se condensa (68 rem) y pasa a `glass-strong`. La sección activa es una píldora con halo. El contenido deja `pt-20` y los héroes sangran con `-mt-20`.
- Mobile (`BottomTabBar`): dock flotante `glass-strong`; una píldora con halo se desliza a la pestaña activa.
- TV (`TvSideNav`): riel de vidrio (opaco en `lite`) que se expande con el foco.

## Plataforma y capacidad

`<UIProvider>` (en `app/[lang]/layout.tsx` y en el decorator de Storybook) publica en `<html>`:

- `data-capability`: `ultra | high | balanced | lite`. Variante Tailwind `lite:` (sin blur, sin shimmer).
- `data-device`: `tv | mobile | desktop`. Variante `tv:` (UI de 10 pies). El layout lo fija en `desktop`; el provider solo lo pisa si recibe `device` (Storybook, tests).

Además configura `motion` (`MotionProvider`), el trazo de los íconos Lucide (1.75), tooltips y toasts.

## Accesibilidad base

Foco visible de 3 px con glow de aura (`:focus-visible`), enlace "Saltar al contenido" y `prefers-reduced-motion` global (fades de 120 ms). Los controles repiten el glow con `focusGlow` (la sombra de la capa base pierde contra sus `shadow-*`) y en TV crecen (escala 1.06) con glow `lg`. Todas las stories pasan axe; los rojos `danger` y `live` se oscurecen un 20 % en oklab bajo texto claro para llegar a 4.5:1.

## Componentes

Viven en `components/ui` (barrel `components/ui/index.ts`), con Radix como primitivas sin estilo y `cva` + `cn` para las variantes. Stories en `stories/ui` (`Design System/*`).

| Componente         | Notas                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------ |
| `Button`           | Píldora. `primary` (aura), `secondary` (vidrio), `ghost`, `danger`; `sm/md/lg`, `loading`. |
| `IconButton`       | Circular, `label` obligatorio como nombre accesible.                                       |
| `Chip`             | Filtro con `aria-pressed` si recibe `selected`; acción simple si no.                       |
| `Badge`            | `quality` (4K, HDR, Dolby Atmos), `new`, `live` (punto pulsante), `neutral`.               |
| `Tooltip`          | Vidrio fuerte; abre con hover y con foco.                                                  |
| `Dialog`           | Panel `glass-strong`; título obligatorio; entra con escala + blur; Esc y la X cierran.     |
| `Sheet`            | `bottom` (arrastrable desde la manija) o `right`; misma API que `Dialog`.                  |
| `Toast`            | `useToast()({ title, description, tone, action })`; swipe a la derecha descarta.           |
| `Tabs`             | `underline` o `pill`; indicador con `layoutId`.                                            |
| `SegmentedControl` | Selección exclusiva que nunca queda vacía; thumb con `layoutId`.                           |
| `Switch`           | Con `label` y `description` asociados.                                                     |
| `Slider`           | `label` y `formatValue` para lectores; dos valores = rango.                                |
| `Skeleton`         | `rect`, `text`, `circle`, `poster`, `backdrop`; shimmer teñido de aura.                    |
| `Avatar`           | Imagen con fallback a iniciales; `active` agrega anillo aura.                              |
| `ProgressBar`      | `thin/md/lg`, determinada o indeterminada.                                                 |
| `Kbd`              | Teclas y botones del control remoto.                                                       |
| `EmptyState`       | Ícono, título, descripción y acciones; entra con `Enter`.                                  |

### Cards de medios

En `components/media` (stories en **Medios / Home**). Todas comparten `CardShell`: escala
1 → 1.08 con spring al enfocar o pasar el mouse, tilt 3D en desktop, borde especular
(`card-edge`), sombra de profundidad que pasa a `shadow-lift` (halo del aura) y contorno de foco
visible.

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
