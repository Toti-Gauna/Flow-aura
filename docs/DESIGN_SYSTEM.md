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

`--aura-1`, `--aura-2`, `--aura-3` arrancan con los colores de marca y se reescriben en runtime con la paleta del título en foco (`components/aura`; detalle en [ARCHITECTURE.md](ARCHITECTURE.md#home-y-medios)). Están registradas con `@property` para que el cambio se interpole en 900 ms, y dentro del `AuraScope` `--gradient-aura` se arma con ellas. Los utilities `bg-aura-1`, `text-aura-2`, `ring-aura-1`, etc. y `aura-light` las consumen. `--gradient-aura` es el gradiente de marca (utilities `bg-aura` y `text-aura`).

## Dirección visual

Lienzo casi negro con una malla de luz ambiente (`aura-mesh`: tres halos del aura activa). El arte del contenido es el protagonista y todo el cromo (navegación, paneles, controles) es vidrio. La identidad es propia: teal de marca y la re-tinción de la página con la paleta del título en foco.

## Radios y profundidad (sin sombras)

Radios `sm 6 · md 12 · lg 20 · xl 28` px, con un uso fijo:

| Radio          | Dónde                                                                             |
| -------------- | --------------------------------------------------------------------------------- |
| `rounded-sm`   | Teclas (`Kbd`), marcas mínimas.                                                   |
| `rounded-md`   | Ítems dentro de un panel (opciones de menú, miniaturas, celdas, teclas).          |
| `rounded-lg`   | Tarjetas de medios, filas de lista, toasts, tarjetas dentro de una grilla.        |
| `rounded-xl`   | Paneles: diálogos, sheets, mega-menú, tarjetas de auth, secciones de vidrio.      |
| `rounded-full` | Todo lo pulsable: botones, chips, badges, campos de texto, cápsula de navegación. |

No se usan `rounded-2xl` ni `rounded-3xl` (son de la escala por defecto de Tailwind y no encajan en la propia).

**No hay sombras en la interfaz.** Ni `box-shadow` de profundidad, ni glow, ni `text-shadow`, ni `drop-shadow`. El tema anula las escalas de Tailwind (`--shadow-*`, `--inset-shadow-*`, `--drop-shadow-*`, `--text-shadow-*: initial`), así que `shadow-lg`, `drop-shadow-md` o `text-shadow-sm` no generan nada, y no se escriben sombras arbitrarias (`shadow-[…]`, `boxShadow` en `style`). `tests/unit/tokens-sync.test.ts` lo verifica en el CSS y en `components/ui`, `brand`, `landing`, `motion` y `sound`.

La profundidad se hace con luz:

| Recurso                  | Cómo                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------ |
| Borde y anillo fino      | `ring-1 ring-white/10`, `inset-ring inset-ring-white/14`, `ring-aura-1/60` para lo activo.             |
| Filo de luz arriba       | `inset-shadow-[0_1px_0_rgb(255_255_255/0.5)]`: una línea de 1 px sin desenfoque (CTA, badges, vidrio). |
| Borde especular degradé  | El `::before` de los `glass*` y `card-edge`.                                                           |
| Escalones de luminancia  | `surface-1/2/3`, `bg-white/8 → /14`, `hover:brightness-110`.                                           |
| Halo detrás del elemento | `aura-light` en un hermano absoluto con `-z-10` (degradé radial, sin blur): tarjetas de auth, hero.    |

El único `box-shadow` que queda en el CSS es el que compone ese filo interior y los anillos (`ring-*`, `inset-ring-*`) con las variables de Tailwind. El `shadowBlur` de los dibujos dentro de un `<canvas>` no es interfaz y puede quedar.

## Tipografía

Escala fluida con `clamp()`: `caption`, `body`, `lead`, `title`, `headline`, `display`. En TV (`html[data-device="tv"]`) el tamaño raíz sube al 150 %, de modo que el cuerpo parte de 24 px.

- Texto: **Inter** variable (`next/font/google`), variable CSS `--font-inter`.
- Display: **Outfit** variable (`next/font/google`), geométrica y redondeada como el wordmark de Aura. Expone `--font-display-loaded`, que alimenta `--font-display` (títulos, hero y Kids). Se suma en `app/[lang]/layout.tsx` y en `.storybook/preview.tsx`.

## Marca

- **Logo:** `components/brand/aura-logo.tsx` dibuja el wordmark "flow aura" en SVG propio: minúsculas de trazo redondeado sobre una misma altura de x, "flow" liviana (trazo 16) y clara, "aura" más pesada (trazo 22) con el degradé de marca teal → cian → violeta; la primera "a" de "aura" es la marca, un anillo con el play. El kerning está resuelto en las coordenadas. `variant="mark"` es el isotipo (el anillo con el play y dos arcos de luz, su aura); `tone="solid"` lo pinta en `currentColor`; `animated` suma un barrido de luz recortado a las letras (solo `transform`; apagado con movimiento reducido y en `lite`). Se lee nítido a 20 px de alto y a tamaño hero. El nombre accesible es "Flow Aura". La geometría vive en `AURA_LOGO` y la reusan la intro y sus partículas 3D. `app/icon.svg` es el isotipo.
- **Paleta:** el teal `#00ddb3` es el color de marca; el aura por defecto es teal, cian y violeta (`defaultAura`).
- **Pantalla de carga:** `AuraIntro`, en cada carga completa (ver [MOTION.md](MOTION.md#intro-de-marca)).
- **Sonido:** la interfaz suena bajito (foco, selección, diálogos); ver [MOTION.md](MOTION.md#sonidos-de-la-interfaz).
- **Aviso:** el pie aclara que es un prototipo de diseño no oficial, sin relación con Flow ni con sus dueños.

## Vidrio

Todo el cromo sale de cinco utilities de `app/globals.css`. Comparten anatomía: tinte translúcido, velo de luz arriba, borde especular degradado de 1 px (capa `::before` enmascarada que termina en el color del aura) y un filo de luz interior arriba. Sin sombra: se despegan del lienzo por luminancia y borde.

| Utility        | Blur  | Uso                                                                                            |
| -------------- | ----- | ---------------------------------------------------------------------------------------------- |
| `glass-subtle` | 12 px | Controles chicos sobre arte: botón secundario, metadatos del billboard, selector de temporada. |
| `glass`        | 24 px | Paneles y tarjetas destacadas: auth, buscador, barra del player, bloques de la landing.        |
| `glass-strong` | 40 px | Lo que flota sobre contenido: navegación, diálogos, sheets, menús, toasts, tooltips, previews. |
| `glass-flat`   | no    | Ítems que se repiten (filas, grillas, chips): mismo borde y highlight, sin `backdrop-filter`.  |
| `card-edge`    | no    | Solo el borde especular, por encima del arte de una tarjeta (el host necesita `relative`).     |

Reglas:

- El vidrio pone `position: relative`, `isolation` y usa `::before`; `fixed`/`absolute`/`sticky` lo pisan sin problema. No uses `before:` en un elemento de vidrio.
- El filo interior usa las variables componibles de Tailwind: `ring-*`, `inset-ring-*` e `inset-shadow-[…]` se suman al vidrio sin pisarlo.
- Pocas capas con blur a la vez: una por zona (la cápsula, un panel, un overlay). Para listas y grillas, `glass-flat`. No anides vidrio con blur dentro de vidrio con blur: el hijo solo desenfoca al padre. Si un panel de vidrio lleva un menú de vidrio, el vidrio del padre va en una capa hermana (`<span aria-hidden className="glass-strong absolute inset-0 -z-10 rounded-full" />`), como en `TopNav`.
- El velo de los overlays (`Scrim`) no desenfoca: el blur lo pone el panel.
- Estado activo o seleccionado sobre vidrio: `bg-aura-1/24 text-text-primary inset-ring inset-ring-aura-1/70` (chips, filtros) o `bg-white/12 inset-ring inset-ring-white/18` (navegación).
- Capacidad: en `balanced` el blur baja (y `glass-subtle` lo pierde); en `lite` y con `prefers-reduced-transparency: reduce` todos los niveles son superficies opacas sin `backdrop-filter`.

Otros utilities de composición:

| Utility         | Uso                                                                                  |
| --------------- | ------------------------------------------------------------------------------------ |
| `aura-mesh`     | Luz ambiente del lienzo (la usan `AuraScope`, la portada, auth y el 404).            |
| `aura-light`    | Halo radial del aura para una capa detrás de un elemento (reemplaza al glow).        |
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

- Desktop (`TopNav`): cápsula flotante de vidrio. Arriba ocupa el ancho de la página con vidrio liviano; al scrollear se condensa (68 rem) y pasa a `glass-strong`. La sección activa es una píldora con anillo interior. El contenido deja `pt-20` y los héroes sangran con `-mt-20`.
- Mobile (`BottomTabBar`): dock flotante `glass-strong`; una píldora con anillo interior se desliza a la pestaña activa.
- TV (`TvSideNav`): riel de vidrio (opaco en `lite`) que se expande con el foco.

## Plataforma y capacidad

`<UIProvider>` (en `app/[lang]/layout.tsx` y en el decorator de Storybook) publica en `<html>`:

- `data-capability`: `ultra | high | balanced | lite`. Variante Tailwind `lite:` (sin blur, sin shimmer).
- `data-device`: `tv | mobile | desktop`. Variante `tv:` (UI de 10 pies). El layout lo fija en `desktop`; el provider solo lo pisa si recibe `device` (Storybook, tests).

Además configura `motion` (`MotionProvider`), el trazo de los íconos Lucide (1.75), tooltips y toasts.

## Accesibilidad base

Foco visible: contorno de 3 px del color del aura separado 3 px (`:focus-visible`), sin sombra ni glow; enlace "Saltar al contenido" y `prefers-reduced-motion` global (fades de 120 ms). Los controles lo repiten con `focusRing` (`components/ui/focus.ts`; `focusGlow` queda como alias obsoleto). En TV el contorno es de 4 px separado 4 px, vale también para el foco del control remoto (`[data-focused="true"]`, regla base de `globals.css`) y los controles crecen (escala 1.06). Todas las stories pasan axe; los rojos `danger` y `live` se oscurecen un 20 % en oklab bajo texto claro para llegar a 4.5:1.

## Componentes

Viven en `components/ui` (barrel `components/ui/index.ts`), con Radix como primitivas sin estilo y `cva` + `cn` para las variantes. Stories en `stories/ui` (`Design System/*`).

| Componente         | Notas                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------ |
| `Button`           | Píldora. `primary` (aura), `secondary` (vidrio), `ghost`, `danger`; `sm/md/lg`, `loading`. |
| `SoundToggle`      | (`components/sound`) Enciende o silencia los sonidos de la interfaz.                       |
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
(`card-edge`), un anillo fino del aura cuando está activa (sin sombras) y contorno de foco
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
| `EpisodeList`   | Pestañas de temporada (subrayado con `layoutId`) y lista de episodios con progreso.  |
| `About`         | "Acerca de": bajada, elenco (`CastList`), logros y ficha técnica, solo texto.        |
| `CastList`      | Elenco en texto; cada persona abre la búsqueda por su nombre.                        |
| `Synopsis`      | Sinopsis de hasta tres líneas; "Más" la despliega si no entra.                       |
| `TechSheet`     | Datos del título, idiomas, subtítulos y audiodescripción.                            |
| `Reactions`     | "No es para mí", "Me gusta", "Me encanta", con conteo; `compact` deja los íconos.    |
| `TrailerButton` | Abre el tráiler con sonido y controles en un diálogo.                                |
| `SearchBox`     | Combobox con sugerencias (flechas, Enter, Escape) y micrófono si hay Web Speech API. |
| `TvKeyboard`    | Teclado en pantalla para buscar con el control remoto.                               |
| `GenreExplorer` | Tarjetas de género que se inclinan en 3D con el puntero y tiñen el aura.             |
| `Mascot`        | Auri, la mascota de Kids: mira al puntero, parpadea y salta al tocarla.              |
| `ParentalGate`  | PIN o cuenta para adultos con teclado numérico (también responde al teclado físico). |

La ficha es simple: arte arriba fundido al lienzo, título, una línea de metadatos, sinopsis,
"Reproducir" y las acciones secundarias como íconos (`detailAction`: en TV llevan el texto a la
vista); después episodios, "Más como esto" y "Acerca de". Sin paneles ni tarjetas de vidrio.

Kids usa su propio lenguaje: fondo violeta y azul, bordes de color por estante, esquinas de
1.75 rem y tipografía más grande. Con movimiento reducido, la mascota se queda quieta.
