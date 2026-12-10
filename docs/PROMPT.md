# PROMPT MAESTRO: Aura (streaming premium para mobile, desktop y TV)

> Pegá todo lo que está debajo de la línea en tu agente de código, dentro de un repositorio
> vacío. Se ejecuta **por fases**: cada fase se termina, se verifica, se documenta, se
> commitea, se sube a `main` y se despliega antes de pasar a la siguiente. El juego Aura Flow
> tiene su propio prompt ([AURA_FLOW_PROMPT.md](AURA_FLOW_PROMPT.md)): se ejecuta después de
> la fase 4, cuando ya existen el design system y la navegación de TV.

---

## 0. Rol y objetivo

Sos un equipo senior: Staff Frontend Engineer (Next.js/React), Design Engineer, Motion
Designer, especialista en UX de TV (10-foot UI), Creative Technologist (WebGL, Canvas y visión
por computadora) y QA. Vas a construir **Aura**: una plataforma de streaming premium (TV
en vivo + on demand) con **una sola base de código** para mobile, desktop y Smart TV, con
motion graphics, 3D, control por gestos con la cámara y un juego cooperativo para la familia.

Es un **prototipo de diseño no oficial**. El pie de todas las pantallas dice: _"Prototipo de
diseño no oficial, sin relación con Flow ni con sus dueños. Las marcas pertenecen a sus
titulares."_. El logo se dibuja en SVG propio y todo el arte, los textos y los sonidos son
originales.

### Qué es "10/10"

- **Primer pintado correcto en cada plataforma:** la plataforma y la capacidad del equipo se
  deciden antes de hidratar (script inline en `<head>`), sin saltos de layout.
- **TV de primera clase:** se maneja entera con flechas, OK y Back; el foco siempre se ve,
  nunca se pierde y vuelve adonde estaba.
- **Respuesta inmediata:** el foco anima en 160 ms; 60 fps en desktop; TV de gama media fluida
  (el tier `lite` apaga blur, partículas y WebGL).
- **El color viaja con el contenido:** cada título trae su paleta (aura) y la interfaz se
  re-tiñe sin re-render.
- **Nada aparece de golpe:** todo entra con opacidad, desplazamiento corto y blur→nítido, y
  todo respeta `prefers-reduced-motion`.
- **Accesible:** axe sin violaciones (en Storybook y en los e2e), contraste AA, foco visible,
  nombres accesibles y textos en español rioplatense.
- **Catálogo real sin secretos:** pósters, logos y fichas de TMDB desde un snapshot
  versionado; GitHub Pages publica la demo estática en cada push a `main`.
- **Cero deuda escondida:** sin TODOs ni código comentado; lo que queda para después va al
  roadmap con su fase.

---

## 1. Reglas de trabajo (siempre)

1. **Idioma:** UI, documentación, commits y comentarios en **español rioplatense** (voseo:
   "Elegí", "Volvé", "Mostrá"), sin tecnicismos en la UI. Los identificadores de código, en
   inglés.
2. **Next 16 no es el que conocés:** antes de escribir, leé la guía de
   `node_modules/next/dist/docs/` y respetá los avisos de deprecación. El bloque que `next dev`
   escribe en `AGENTS.md` se commitea.
3. **APIs reales:** antes de usar una biblioteca, leé sus tipos en `node_modules` (Shaka,
   Norigin, MediaPipe, motion, Prisma 7, zod 4, Storybook 11). Si un paquete publica mal sus
   tipos (Norigin), declarás la firma a partir de su `dist`.
4. **Sin TODOs:** ni código comentado ni "para después" en el código. Lo diferido va en
   `docs/ROADMAP.md`, bajo "Fase N: para más adelante".
5. **Cierre de fase** (ver §20): lint, formato, typecheck, unit, build, build de Pages,
   Storybook y e2e en verde; docs actualizadas; capturas a 2x; commit convencional; push a
   `main`; Pages desplegado y verificado.
6. **Originalidad y marcas:** logo propio en SVG, arte mock propio, textos propios, sin assets
   de terceros salvo TMDB (con su atribución) y streams de demostración CC BY.
7. **Ninguna persona en pantalla:** las instrucciones, tutoriales, demos y videos usan
   dibujos (manos en SVG, esqueletos), nunca fotos ni video de personas; los avatares son
   objetos o animales. La única excepción es la **propia cámara** de quien usa la app: se ve
   en la bienvenida de los gestos, en la vista "Cámara + mano" del panel y en el sandbox,
   espejada, sin salir del dispositivo y con un botón para apagarla.
8. **Instrucciones a pantalla completa:** toda instrucción o tutorial ocupa la pantalla entera,
   con el ejemplo animado de punta a punta (por ejemplo, la mano cruzando de izquierda a
   derecha) y el texto en grande.
9. **Secretos:** nunca en el repo ni en el chat. `.gitignore` ignora `.env*` salvo
   `.env.example`. La clave de TMDB va en `.env.local` o en el secreto de GitHub
   `TMDB_API_KEY`. Antes de cada commit, verificá que el diff no la contenga.
10. **Plataforma desacoplada:** ningún componente pregunta "¿es TV?" para decidir el layout:
    se usan las variantes CSS `tv:`, `mobile:`, `desktop:` y `lite:`.
11. **Compatibilidad TV:** Tizen 7 trae Chromium 94. Nada de `Array.prototype.toSorted`,
    `:has()` ni las propiedades CSS sueltas `scale`, `rotate` y `translate` (las utilidades de
    Tailwind 4 `scale-*`, `rotate-*` y `translate-*` las usan): para lo que tiene que andar en
    la TV, `transform` en línea o `[transform:…]`.
12. **Server Components por defecto:** `"use client"` solo donde haya interacción, motion o
    WebGL. Toda escena WebGL se carga con `dynamic(…, { ssr: false })` y tiene su versión 2D.

---

## 2. Stack y versiones

| Capa          | Elección                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------- |
| Framework     | Next.js 16.5 (App Router, Turbopack, `cacheComponents` + `partialPrefetching`)                  |
| UI            | React 19.3 con las reglas del React Compiler (`react-hooks`: `immutability`, `refs`, set-state) |
| Lenguaje      | TypeScript estricto                                                                             |
| Estilos       | Tailwind CSS 4.3 (`@theme static`, `@custom-variant`, `@utility`) con `@tailwindcss/turbopack`  |
| Variantes     | `class-variance-authority`, `clsx` + `tailwind-merge` (`cn`)                                    |
| Primitivas    | Radix (dialog, tooltip, toast, tabs, slider, switch, toggle-group, avatar, slot)                |
| Íconos        | lucide-react, trazo 1.75                                                                        |
| Motion        | motion 15 (`motion/react`)                                                                      |
| 3D            | three 0.187 + @react-three/fiber 9                                                              |
| Listas        | @tanstack/react-virtual 3                                                                       |
| TV            | @noriginmedia/norigin-spatial-navigation 3.4                                                    |
| Video         | shaka-player 5.3 (cargado a demanda)                                                            |
| Gestos        | @mediapipe/tasks-vision 1.3.0 (Hand Landmarker)                                                 |
| Datos         | zod 4, Prisma 7 + @prisma/adapter-pg + pg, PostgreSQL 16                                        |
| Imágenes      | next/image; sharp 0.35 solo en servidor y scripts                                               |
| Realtime      | ws 8 (servicio propio), qrcode                                                                  |
| Tests         | Vitest 5 + Testing Library + jsdom; Playwright 1.65 + @axe-core/playwright                      |
| Catálogo vivo | Storybook 11 (`@storybook/nextjs-vite`, addon-a11y, addon-docs)                                 |
| Calidad       | ESLint 9 (next + jsx-a11y + `import/order` + `consistent-type-imports`), Prettier 3             |
| Commits       | Husky 9 + lint-staged + commitlint (`@commitlint/config-conventional`)                          |
| Runtime       | Node 22 (`.nvmrc`), pnpm 10 (`packageManager`)                                                  |
| Video promo   | HyperFrames (HTML + GSAP → MP4)                                                                 |

ESLint queda en 9.x porque `eslint-plugin-import` todavía no soporta la 10. Prisma 7 no lee
`.env` solo: `prisma.config.ts` carga `.env.local` y `.env` con `process.loadEnvFile`. sharp va
en `ignoredBuiltDependencies` (usa sus binarios precompilados). Storybook procesa Tailwind con
`@tailwindcss/vite`.

---

## 3. Arquitectura

### Estructura

```
app/            rutas: (marketing) landing y perfiles, (auth) ingresar y activar,
                (app)/(shell) con navegación, (app)/kids, (app)/watch, (app)/games, j/,
                api/account
components/     ui · media · aura · brand · detail · search · library · kids · navigation ·
                tv · motion · gestures · player · three · landing · profiles ·
                accounts · collectibles · gamification · games
lib/            content · aura · device · motion · design · brand · gestures · home ·
                library · search · kids · gamification · games · player · three ·
                profiles · accounts · collectibles · db · utils · env.ts
content/tmdb/   snapshot de respuestas de TMDB (catálogo real sin clave)
prisma/         schema, migraciones y seed idempotente
services/       realtime (WebSocket de Aura Flow)
scripts/        content-art, tmdb-snapshot, copy-mediapipe, words-check, load-test
stories/        Storybook: Foundations, design system, medios, catálogo con auras
tests/          unit (Vitest) · db (Vitest + Postgres) · e2e (Playwright)
docs/           ARCHITECTURE, CONTENT, DESIGN_SYSTEM, MOTION, TV, GESTURES, GAMIFICATION,
                AURA_FLOW, PLAYER, THREE, ACCOUNTS, ROADMAP y este prompt
```

### Rutas

| Ruta                                     | Pantalla                                             |
| ---------------------------------------- | ---------------------------------------------------- |
| `/`                                      | Landing con el túnel 3D de pósters (fase 8)          |
| `/perfiles`                              | "¿Quién va a mirar?": perfiles con orbes 3D (fase 8) |
| `/ingresar`, `/crear-cuenta`             | Cuenta; en la TV, código y QR (fase 9)               |
| `/activar`                               | Aprobar el código de la TV desde el celular (fase 9) |
| `/cuenta`                                | Mi cuenta: perfiles, nivel, TVs vinculadas (fase 9)  |
| `/home`                                  | Home: destacado, rails, en vivo, colecciones         |
| `/title/[slug]`                          | Ficha del título                                     |
| `/collection/[id]`                       | Colección temática                                   |
| `/search`                                | MegaSearch (filtros en la URL)                       |
| `/my-list`                               | Mi Lista reordenable                                 |
| `/live`                                  | TV en vivo y guía (fase 7)                           |
| `/aura`                                  | Tu Aura: álbum de cartas coleccionables (fase 8)     |
| `/kids`                                  | Kids: layout propio, sin navegación principal        |
| `/watch/[slug]`                          | Player a pantalla completa (fase 7)                  |
| `/games/aura-flow`, `/board`, `/gallery` | Aura Flow: presentación, pizarra de la TV y galería  |
| `/j`, `/j/[code]`                        | Entrada de los celulares a Aura Flow                 |

### Dos builds

- **Con servidor** (`pnpm build`): `cacheComponents` y `partialPrefetching` activados, datos
  dinámicos por defecto y cache explícita con `use cache`; las rutas que necesitan servidor
  usan la extensión `.server.tsx` / `.server.ts`.
- **Estático para GitHub Pages** (`pnpm build:pages`): `AURA_FLOW_STATIC_EXPORT=1` →
  `output: "export"`, `trailingSlash`, `basePath` desde `NEXT_PUBLIC_BASE_PATH`,
  `images.unoptimized`, sin Cache Components y sin las extensiones `.server.*`.

### Principios

- `ContentProvider` aísla el origen de los datos (mock o TMDB).
- Ningún componente lee `window.location` durante el render del servidor; para leer la URL
  sin bailout del prerender se lee `window.location` en el cliente (estado perezoso detrás de
  un `useHydrated`), y `history.replaceState` / `pushState` se integran con `useSearchParams`.
- `lib/env.ts` valida las variables con zod; todas son opcionales (sin ninguna, `pnpm dev`
  usa el catálogo mock y no pide base de datos).

---

## 4. Design system

Fuente de verdad: el bloque `@theme static` de `app/globals.css`. Espejos en TS:
`lib/design/tokens.ts` y `lib/motion/tokens.ts`; `tests/unit/tokens-sync.test.ts` falla si
dejan de coincidir.

### Color

| Token            | Valor     | Token           | Valor     |
| ---------------- | --------- | --------------- | --------- |
| `bg`             | `#07070b` | `brand-teal`    | `#00ddb3` |
| `surface-1`      | `#0e0e16` | `brand-cyan`    | `#22d3ee` |
| `surface-2`      | `#151522` | `brand-violet`  | `#7b5cff` |
| `text-primary`   | `#f5f5fa` | `brand-magenta` | `#e040fb` |
| `text-secondary` | `#a1a1b5` | `success`       | `#34d399` |
| `warning`        | `#fbbf24` | `danger`        | `#f43f5e` |
| `live`           | `#ff3b5c` |                 |           |

El teal es el color de marca. `danger` y `live` se oscurecen un 20 % en oklab bajo texto claro
para llegar a 4.5:1.

### Aura dinámica

`--aura-1/2/3` arrancan en teal, cian y violeta, y están registradas con `@property`
(`<color>`) para interpolar en 900 ms. `--gradient-aura` se arma con ellas
(`linear-gradient(135deg, aura-1 0%, aura-2 55%, aura-3 100%)`). Utilidades: `bg-aura-1`,
`text-aura-2`, `bg-aura`, `text-aura`, `shadow-glow-sm/md/lg` (sombras teñidas con
`color-mix(in oklab, var(--aura-1) 55–60 %, transparent)`, nunca negras).

### Forma, tipografía y vidrio

- Radios `sm 6 · md 12 · lg 20 · xl 28` px.
- Escala fluida con `clamp()`: `caption`, `body`, `lead`, `title`, `headline`, `display`, cada
  una con su interlineado. En TV (`html[data-device="tv"]`) la raíz sube al 150 %.
- Texto: **Inter** variable (`--font-inter`). Display: **Outfit** variable (geométrica y
  redondeada como el wordmark), vía `next/font/google`, también en Storybook.
- `glass`: `surface-2` al 62 %, `backdrop-blur` 20 px + saturación, borde degradado de 1 px
  (capa `::before` enmascarada) e highlight interior. En `lite`, superficie opaca sin blur.
- Variantes: `@custom-variant tv|mobile|desktop|lite` sobre `data-device` y
  `data-capability` de `<html>`.
- Área segura: `--safe-x/--safe-y` = `env(safe-area-inset-*)`; en TV, 5vw / 5vh.

### Accesibilidad base

Foco visible de 3 px con glow de aura (`:focus-visible`); los controles repiten el glow con la
utilidad `focusGlow` (en TV crecen a 1.06 con glow `lg`). Enlace "Saltar al contenido".
`prefers-reduced-motion` global: fades de 120 ms.

### Componentes (`components/ui`, Radix + `cva`)

`Button` (primary aura, secondary vidrio, ghost, danger; `sm/md/lg`, `loading`, `asChild`),
`IconButton` (label obligatorio), `Chip` (`aria-pressed`), `Badge` (quality, new, live con
punto pulsante, neutral), `Tooltip`, `Dialog` (entra con escala + blur), `Sheet` (bottom
arrastrable o right), `Toast` (swipe para descartar), `Tabs` y `SegmentedControl` (indicador
con `layoutId`), `Switch`, `Slider`, `Skeleton` (shimmer teñido de aura), `Avatar`,
`ProgressBar`, `Kbd`, `EmptyState`. Todos con story en `stories/ui` y axe en verde.

### Cards de medios (`components/media`)

Todas comparten `CardShell`: link + foco TV + escala 1 → 1.08 con spring, tilt 3D en desktop,
glow del aura, prefetch a los 300 ms, preview a los 450 ms y mantener apretado 500 ms en
mobile. `PosterCard` (2:3 con badges), `LandscapeCard` (16:9), `Top10Card` (número gigante
con contorno del aura), `ContinueWatchingCard` (progreso y "Faltan 23 min"),
`ChannelCard` (programa actual y progreso que avanza solo), `CollectionCard` (tres pósters en
abanico), `UpcomingCard` (fecha y "Recordarme"), `GameCard` (Aura Flow).

---

## 5. Motion

| Duración    | ms  |
| ----------- | --- |
| `instant`   | 80  |
| `fast`      | 160 |
| `base`      | 260 |
| `slow`      | 420 |
| `cinematic` | 900 |
| `reduced`   | 120 |

Easings: `standard [0.2, 0, 0, 1]`, `emphasized [0.05, 0.7, 0.1, 1]`, `exit [0.3, 0, 1, 1]`.
Springs: `snappy` (520/38), `smooth` (260/30), `bouncy` (400/18, solo gamificación).

- Entrada estándar: 8 px + blur 6 px → nítido; stagger de 40–60 ms.
- Presets puros de `reduce` (`lib/motion/presets.ts`): `enterVariants`, `staggerVariants`,
  `surfaceVariants` (escala 0.96 + blur), `scrimVariants`, `layoutTransition`. Con movimiento
  reducido, todos devuelven un fade lineal de 120 ms.
- `components/motion`: `MotionProvider` (`MotionConfig`; `"user" | "always" | "never"`),
  `Enter` (`mount` o `inView`), `Stagger` + `StaggerItem`, `usePrefersReducedMotion()`.
- Radix que anima por `data-state` (tooltip, toast) usa keyframes CSS (espera `animationend`);
  Dialog y Sheet usan motion con `forceMount` + `AnimatePresence`.
- Cada animación orienta, da feedback o deleita; si no, se elimina. Elementos compartidos
  entre pantallas con `layoutId` (póster → ficha → player).

---

## 6. Plataforma y capacidad (`lib/device`)

- `boot.ts`: script inline en `<head>` que publica `data-device` (`tv | mobile | desktop`, por
  user agent: Tizen, webOS, Android TV, Fire TV, Chromecast, HbbTV; puntero grueso sin hover;
  `maxTouchPoints` para el iPad con UA de Mac) y `data-capability` (`ultra | high | balanced |
lite`: núcleos, `deviceMemory`, `saveData`, movimiento reducido, GPU por
  `WEBGL_debug_renderer_info` y un benchmark de 500 ms). Un renderizador por software
  (SwiftShader, llvmpipe) da `lite`.
- `probe.ts`: GPU y benchmark una vez por user agent, con la pestaña visible y en tiempo
  ocioso; el resultado queda en `localStorage`.
- `store.ts`: `useDeviceTier()`, `useCapability()`, `useCapabilityFeatures()`
  (`useSyncExternalStore` sobre los atributos), `setDeviceOverride`, `setCapabilityOverride`.
- `governor.ts`: con menos de 45 fps sostenidos 2 s, baja un tier (salvo si está forzado).
- `?device=tv|mobile|desktop|auto` fuerza la plataforma (queda guardada); `?tier=lite` fuerza
  la capacidad para esa carga.

| Capacidad | WebGL         | Post-proceso             | Vidrio   | Trailers             | Partículas |
| --------- | ------------- | ------------------------ | -------- | -------------------- | ---------- |
| ultra     | todo          | bloom, aberración, grano | completo | autoplay             | 5000       |
| high      | todo          | bloom                    | completo | autoplay             | 2000       |
| balanced  | escenas clave | ninguno                  | reducido | tras foco prolongado | 500        |
| lite      | no            | ninguno                  | no       | nunca                | 0          |

El servidor renderiza las tres navegaciones y el CSS muestra la que corresponde.

---

## 7. TV (10-foot UI)

- Base 1920×1080 con `font-size: 150%`; overscan del 5 % (`OverscanSafeArea`). Sin hover, sin
  tooltips, sin scroll libre: el scroll sigue al foco.
- **Norigin** con `shouldFocusDOMNode: true` (el foco del DOM sigue al de Norigin), en
  `components/tv`:
  - `FocusRoot` activa la navegación solo en TV, registra las teclas de Tizen y maneja Back.
  - `useTvFocusable({ focusKey, initialFocus, onArrowPress, remember })`,
    `FocusableButton`, `FocusableLink`: Enter hace click; fuera de TV no participan.
  - `FocusableRail`: contenedor que recuerda su último hijo.
  - Diálogos: `useFocusable({ isFocusBoundary: true })` + `FocusContext.Provider` para
    encerrar el foco; al cerrar, el foco vuelve a la clave anterior.
  - `focus-memory.ts`: cada pantalla recuerda su último foco de contenido.
- Scroll que acompaña: el póster enfocado se ancla en el tercio izquierdo del rail y la fila
  en la parte alta de la pantalla. Transición de foco de 160 ms con escala, glow y borde del
  color del aura.
- Menú lateral colapsado en íconos que se expande al recibir el foco.
- Teclas (`remoteAction(event)` en `lib/device/keys.ts`): flechas; Enter; Back =
  `Backspace`, `Escape`, `GoBack`, `BrowserBack`, `10009` (Tizen), `461` (webOS); medios =
  `MediaPlayPause`, `MediaPlay`, `MediaPause`, `10252`, `415`, `19`; stop/FF/RW = `413`,
  `417`, `412`; canal = `ChannelUp/Down`, `PageUp/Down`, `427`/`428`; colores `403`–`406`.
- Back: en un campo de texto borra; con un diálogo abierto (`[aria-modal="true"]`) lo maneja
  el diálogo; en una pantalla interna vuelve; en una sección lleva el foco al menú; desde el
  menú vuelve a Inicio.

---

## 8. Contenido y datos

### ContentProvider (`lib/content`)

Interfaz única con esquemas zod para todo (`titleSchema`, `programSchema`…): `getGenres`,
`getTitle`, `getTitles` (filtros, orden, paginación), `getSeasons`, `getSimilar`,
`getFeatured`, `getBillboard`, `getTop10`, `getHomeRails`, `search`, `getChannels`,
`getSchedule`. `createContentProvider(env)` elige: `CONTENT_PROVIDER` manda; si no, TMDB con
clave o snapshot y mock sin nada.

### Catálogo mock

Determinista (semillas en `lib/content/mock/seeds.ts` + PRNG sembrado con el slug): 120
títulos (60 películas, 50 series de 1 a 4 temporadas con 6 a 10 episodios, 10 especiales; 22
para Kids; algunos "Próximamente"), textos originales en rioplatense, 20 canales con grilla
por día de Argentina (UTC−3). `pnpm content:art` genera pósters, fondos y monogramas en SVG
propios (motivo y tonos según el género) y `palettes.json`; un test verifica que lo
commiteado coincide con el generador.

### Aura de cada título (`lib/aura`)

1. Median cut sobre un histograma RGB de 15 bits (sin píxeles transparentes).
2. Puntaje = superficie × croma × luminosidad en OKLCH (grises solo si el arte es acromático).
3. Vivificar: luminosidad 0,6–0,8 y croma mínimo 0,13.
4. Distintos: ΔE OKLab ≥ 0,1; si faltan colores, rotar el tono del primario ±48°.
5. `ensureContrast`: el primario llega a 4,5:1 contra `#07070b` conservando tono y croma.

Nunca en el cliente: sharp a 64 px en build (mock) o en servidor (TMDB, póster `w185`,
cacheado por URL). `auraStyle(palette)` define las variables en un subárbol;
`auraPlaceholder` pinta el degradado mientras carga la imagen. `lib/aura/index.ts` no exporta
`server.ts`.

### TMDB

- Clave v3 o token v4 (`Bearer`), `TMDB_LANGUAGE` (`es-MX`) y `TMDB_REGION` (`AR`).
- Slugs estables con el id (`pelicula-603-…`); respuestas validadas con zod; 404 → `null`.
- Pedidos iguales se resuelven una vez; máximo 8 a la vez; 429 y 5xx con `Retry-After`;
  cache de build en `.next/cache/tmdb` (12 h).
- **Snapshot** `content/tmdb/` (~5.000 respuestas, ~9 MB, recortadas por los esquemas): con
  `TMDB_SNAPSHOT=content/tmdb` se lee primero de ahí, después de la cache y, solo con clave,
  de la red. `cacheKey()`: ruta + parámetros ordenados, sin `api_key`, fechas de `discover`
  normalizadas. Series: últimas 8 temporadas, 40 episodios por temporada.
  `pnpm tmdb:snapshot [--prune]` lo regraba.
- Logos de título (`pickLogo()`: el primero horizontal, relación ≥ 1,2) en el hero y la ficha.
- `ClosedCatalogProvider` fija el conjunto del sitio estático (~200 títulos) y filtra
  similares y búsquedas: ningún link roto.
- Sin póster no hay tarjeta. TMDB no trae video ni TV en vivo: streams de demostración y
  canales del mock. Atribución en el pie con link a TMDB, sin su logo.

### Home, biblioteca y búsqueda

- `getHomeFeed(provider)`: destacado, "Seguir viendo", "Tu Aura recomienda", Top 10, "En vivo
  ahora" (calculado en el cliente con la grilla determinista y títulos compactos), estrenos,
  "Porque viste X", tendencias, colecciones, "Jugá en familia", Kids y "Próximamente".
- Actividad demo determinista (`lib/library/demo.ts`) detrás de lo que vio el perfil;
  recomendaciones por géneros vistos con peso a lo reciente; Mi Lista y recordatorios en
  `localStorage` con una clave por perfil, sincronizados entre pestañas y con la cuenta.
- Búsqueda sin servidor: índice armado en el build (`buildSearchIndex`), motor con tildes y
  errores de tipeo (1 error desde 4 letras, 2 desde 8), sugerencias de títulos, personas y
  géneros, filtros en la URL (`q`, `genre`, `type`, `decade`, `audio`), voz con Web Speech API
  (`es-AR`) y teclado en pantalla en TV.

### Base de datos

PostgreSQL + Prisma 7 (cliente en `lib/db/generated`), opcional para `pnpm dev`. Modelos de
Auth.js, perfiles, catálogo, grilla, progreso, Mi Lista, reacciones, gamificación (60 logros,
30 misiones, pase de 50 niveles, 40 cartas), Watch Party, `Device` (activación por código),
`Session` (SHA-256 del token, ligada al dispositivo) y `SyncedState` (datos de cada perfil).
Seed idempotente (upserts); CI corre migraciones, `prisma migrate diff --exit-code` y el seed
dos veces.

---

## 9. Pantallas

- **Shell:** barra superior con mega-menú "Categorías" (desktop), tab bar (mobile), menú
  lateral (TV); pie con la atribución de TMDB y el aviso de prototipo.
- **Home:** `HeroBillboard` rota cada 8 s con barra de progreso (pausa con hover, foco,
  sonido, pestaña oculta o fuera de pantalla), parallax en capas (scroll y mouse), logo del
  título con reveal por máscara + blur, tráiler en crossfade a los 3 s según el tier y deriva
  lenta del fondo. Rails virtualizados (`@tanstack/react-virtual` horizontal): flechas en
  desktop, scroll-snap y arrastre en mobile, contenedor de foco en TV, precarga de la fila
  siguiente. Una preview por pantalla: popover (desktop), hoja (mobile) o línea en el
  encabezado del rail (TV). El aura de la card enfocada manda; al soltarla vuelve la de la
  página tras 220 ms (`tint-store` escribe las variables en el `AuraScope`, sin re-render).
- **Ficha:** hero con acercamiento lento, "Ver tráiler" (YouTube sin cookies para TMDB,
  reproductor propio para el mock), Mi Lista, "Recordarme", reacciones, "Seguís en…",
  temporadas y episodios con indicador animado, elenco (lleva a la búsqueda), ficha técnica
  (audio, subtítulos, audiodescripción) y logros relacionados.
- **Búsqueda:** `MegaSearch` con combobox (flechas, Enter, Escape), filtros, voz, géneros 3D
  que se inclinan con el puntero y "Búsquedas recientes".
- **Mi Lista:** reordenar arrastrando, con teclado (Espacio agarra, flechas mueven, Escape
  cancela) o botones; `mergeOrder` respeta lo filtrado.
- **Kids:** layout propio violeta y azul, mascota Auri (mira al puntero, parpadea, salta),
  estantes, sin previews; salir pide PIN (guardado como hash) o una cuenta adulta. Con un
  perfil de una cuenta, salir vuelve a elegir perfil y el control parental es de la cuenta.
- **Tu Aura** (`/aura`), **Tu año en Aura** (`/aura/wrapped`), **Watch Party** (`/party`) y
  **Jugá con las manos** (`/gestos`): ver §11 y §16.

---

## 10. Marca

- `components/brand/aura-logo.tsx`: wordmark "aura" en minúsculas de trazo redondeado; la
  primera "a" es el anillo con el play (el isotipo). Degradé teal o un color; la geometría
  (`AURA_LOGO`) la reusa la intro.
  `app/icon.svg` es el isotipo.
- **Intro** (`aura-intro.tsx`, ~3,8 s, una vez por sesión): líneas guía y wireframe del logo
  con sus nodos (`pathLength`), los trazos engordan hasta el logo lleno, el play entra con un
  spring, barrido de luz enmascarado, partículas desde el play, "streaming" letra por letra y
  salida con blur y escala. Cualquier tecla, toque o "Saltar intro" la corta. El script de
  arranque la omite con movimiento reducido, en navegadores automatizados y si ya se vio;
  `?intro=1` / `?intro=0` la fuerzan.

---

## 11. Control por gestos (`lib/gestures` + `components/gestures`)

- **Cámara y modelo:** `getUserMedia` + MediaPipe Hand Landmarker (`VIDEO`, 2 manos,
  confianzas 0,6 / 0,6 / 0,5), GPU y después CPU, 15 s por intento, cambio a CPU sin cortar
  si la GPU falla en plena detección. El WASM se copia a `public/mediapipe/wasm` en
  `postinstall`, `build` y `build:pages` (`scripts/copy-mediapipe.mjs`, fuera de git) con
  jsDelivr de respaldo en la misma versión; el workflow de Pages falla si no quedó en `out/`.
  El modelo float16 (~7,8 MB) baja de `storage.googleapis.com` con barra de avance.
- **Una cámara, varias vistas** (`hand-bus.ts`): el control por gestos es dueño de la cámara
  y del modelo y publica cada cuadro; la bienvenida, el panel y el sandbox se suscriben,
  pueden pedir que se prenda y pueden "tomar" las manos (mientras tanto no navegan).
- **Bienvenida** (`gesture-welcome.tsx`, la primera vez que se toca **Gestos**): la imagen de
  la cámara a pantalla completa, espejada, con las manos dibujadas encima; elige el modo
  (foco o puntero) y la vista del panel (cámara + mano o solo la mano) y lleva al tutorial.
  Preferencias en `flow-aura:gestures:prefs` (`mode`, `view`, `welcomed`).
- **Panel:** vista "Cámara + mano" (`camera-view.tsx`: un segundo `<video>` con el mismo
  stream y el esqueleto encima) o solo el esqueleto teal sobre una grilla oscura; con dos
  manos, un marco entre pulgares e índices relleno con el degradé de marca, que gira. La
  imagen no sale del dispositivo.
- **Poses** (`classifyPose`, relativo al tamaño de la mano, muñeca → nudillo medio): `fist`
  (4 dedos doblados), `pinch` (pulgar-índice < 0,32), `open` (4 estirados: punta 1,12 veces
  más lejos de la muñeca que el nudillo medio), `point` (solo el índice), `none`.
  `PoseFilter`: 3 cuadros seguidos.
- **Gestos** (`GestureTracker`): distancias en unidades del lado corto de la imagen
  (`toCameraSpace`, así la cámara vertical del celular no castiga lo vertical); umbrales por
  eje `swipeX 0,11` y `swipeY 0,065` (o los calibrados), ventana de 360 ms, un eje domina al
  otro 1,25 veces (cada uno relativo a su umbral), pausa de 380 ms y 700 ms ignorando el
  sentido contrario. Mueven la mano abierta, el índice y la mano relajada. **Volver:** puño
  quieto 1 s (deriva ≤ 0,05) con un anillo que se llena; cerrar la mano al pasar no vuelve.
  Dos manos abiertas al costado cambian de sección.
- **Inclinar para bajar y subir** (`tilt.ts`): `handPitch()` mide el cabeceo de la muñeca a
  los nudillos con la profundidad (`z`) de los puntos 3D del modelo (o los de la imagen);
  `TiltDetector` aprende el medio en 6 cuadros (y se reacomoda despacio), dispara al pasar
  18 grados (o lo calibrado) dos cuadros seguidos y repite mientras la mano sigue inclinada
  (520 ms, después 300 ms; 150 ms pasando 1,8 veces el umbral). Bajar las puntas de los dedos
  baja; subirlas sube. Volver por debajo del 55 % del umbral frena.
- **Modo puntero** (`pointer.ts`): el punto entre las puntas del pulgar y el índice, de la
  región central de la imagen (20–80 % × 16–70 %) a toda la pantalla, espejado y con filtro
  One Euro; la pinza hace un clic real, inclinar desplaza la página, el puño vuelve.
- **Sandbox** (`/gestos`, `components/gestures/sandbox`): Pintar (pinza; aplaudir borra),
  Burbujas (con combo), Aura de partículas (abierta aparta, pinza atrae) y Sonido (theremin
  con Web Audio, una voz por mano). Toma las manos; se sale con el botón, Escape/Back o el
  puño.
- **Acciones:** en TV, Norigin (`navigateByDirection`); fuera de TV, `pickInDirection()`
  entre los enfocables visibles (dentro del diálogo abierto) con `data-gesture-focus`. La
  pinza hace click; volver cierra el diálogo o vuelve una pantalla.
- **Tutorial y calibración a pantalla completa** (`gesture-tutorial.tsx`, `aria-modal`,
  portal sobre toda la app): 8 pasos (mano, derecha, izquierda, inclinar para bajar,
  inclinar para subir, pinza, puño, dos manos). Los de inclinar usan una mano de costado
  (`hand-side.tsx`, SVG con SMIL que gira sobre la muñeca) junto a una pantalla con la fila
  marcada que baja o sube, y un medidor con la inclinación en vivo (`TiltMeter`). Cada paso muestra una **mano en SVG** haciendo el gesto de punta a punta de la
  pantalla (cruza de izquierda a derecha con estela de dos copias, sube, baja, hace la pinza
  con una onda o cierra el puño dentro del anillo), el título en `headline` y lo que se
  reconoce ("Te veo: índice"). La mano de quien usa la app es otro dibujo, gris, con la
  etiqueta **Vos**, que sigue a la palma (se mueve por ref en cada cuadro, sin React). El
  final es la guía con los gestos animados. `SwipeMeter` mide el recorrido natural de cada
  eje y `TiltMeter` la inclinación; los umbrales quedan en el 55 % del recorrido (60 % del
  ángulo), dentro de `THRESHOLD_LIMITS`, y se
  guardan en `flow-aura:gestures:calibration`. Escape o Back cierran; en TV el foco queda
  encerrado en Saltear y Cerrar y vuelve adonde estaba.
- **Manos en SVG** (`hand-art.tsx`): glifo de 120 × 160 con trazos redondeados (palma como
  rect redondeado, dedos y pulgar como líneas gruesas, muñeca corta); capa de contorno teal
  4,5 más gruesa y encima la misma forma en `#0c1f21`, así quedan marcadas las separaciones
  de los dedos; dedos doblados 2,5 más anchos con su arruga; pulgar encima en puño e índice.
  `GestureDemo` ubica todo en porcentajes del contenedor (`--hand`, `--arrow`), así sirve a
  pantalla completa y en una tarjeta.
- `?gestures=1` lo prende al cargar. Pruebas manuales con cámara falsa de Chromium
  (`--use-file-for-fake-video-capture=clip.y4m`).

---

## 12. Aura Flow

Juego cooperativo de dibujo y adivinanza: la TV es la pizarra y los celulares, los controles
(QR, sin cuentas). Se construye con su propio prompt, [AURA_FLOW_PROMPT.md](AURA_FLOW_PROMPT.md)
(fases G1 a G8). Claves: protocolo zod compartido, máquina de estados pura, un mismo `Gateway`
para el servicio `ws` y el transporte en memoria (demo de un solo navegador en Pages), lienzo
lógico 16:9 de 0 a 32767, codec con deltas, tres capas de canvas, reconexión con tokens y
despliegue del servicio en Fly.io.

---

## 13. Fase 7: player y TV en vivo

- **Progreso** (`lib/player/progress.ts`): `flow-aura:progress` en `localStorage`, un
  registro por título (episodio actual, posición, duración), máximo 40, sincronizado entre
  pestañas; no se reanuda por debajo de 15 s y cuenta como visto al 95 % o en los últimos
  30 s. Se mezcla con "Seguir viendo" de la Home.
- **Reproducción** (`lib/player/playback.ts`): `formatClock`, `spokenClock`, `episodeOrder`,
  `nextEpisode`, `watchHref`, `liveOffset` (señal en vivo simulada: el punto donde estaría la
  emisión si el video se repitiera desde que empezó el programa) y atajos (`Espacio`/`K`,
  `J`/`L` ±10 s, `M`, `F`, `C`).
- **`VideoPlayer`** sobre Shaka (HLS/DASH) o `<video>` nativo: controles propios que se
  ocultan solos, línea de tiempo con lo descargado, volumen, audio, subtítulos con estilo
  propio (CSS sobre `.shaka-text-container`, sin `:has`), calidad, velocidad, pantalla
  completa, PiP, próximo episodio con cuenta regresiva y Media Session. En TV se maneja con
  el control (foco encerrado, Back cierra el panel o sale), en desktop con atajos y en mobile
  tocando (doble toque a los costados salta 10 s).
- **`/watch/[slug]`:** `?t=` y `?e=`, el episodio siguiente cambia con
  `history.replaceState` sin remontar, guarda el progreso. Botones Reproducir / Reanudar en
  el hero, la ficha, los episodios y "Seguir viendo".
- **`/live`:** guía con filtros por categoría y, por canal, el programa en curso (con su
  avance) y los tres siguientes; elegir un canal abre el player en vivo a pantalla completa
  (`?canal=` con `pushState`/`popstate`, Atrás lo cierra), zapping con CH+/CH−, flechas o
  tecleando el número (se confirma a los 1,2 s).
- Shaka siempre que haya Media Source (también para HLS, aunque el navegador lo reproduzca
  nativo: así hay pistas); HLS nativo solo sin MSE. Un watchdog da la señal por caída si en
  20 s no llegan los metadatos.
- Streams de demostración: Sintel y Tears of Steel en DASH (assets de demo de Shaka, con
  subtítulos), Big Buck Bunny y Tears of Steel en HLS. Los e2e cortan los manifiestos
  (estado de error, sin red ni códecs).
- Docs: `docs/PLAYER.md`, la nota de streams en CONTENT y el roadmap (fase 7 completa).

---

## 14. Fase 8: 3D (`components/three` + `lib/three`)

- **Regla de oro:** cada escena tiene su versión 2D, que es el primer pintado; la 3D se
  monta encima (chunk diferido con `lazy`) y aparece con un fundido en su primer cuadro.
  `SceneBoundary` vuelve a la 2D si algo falla.
- **`useSceneMode("key" | "extra")`:** 3D en `ultra`/`high` (todas), en `balanced` solo las
  clave, nunca en `lite`, con movimiento reducido ni sin WebGL. Espera a que la capacidad
  quede firme (probe de GPU hecho o tier forzado: `data-capability-settled`).
- **Landing `/`** (grupo `(marketing)`, sin shell, define `--page-inset`): túnel de 42
  pósters en espiral con ángulo áureo, cámara que avanza y sigue al puntero (2D: pared de
  pósters inclinada que deriva); logo como `h1`, "Tu streaming, con aura propia.",
  "Empezar a ver" → `/perfiles` (foco inicial en TV) y "TV en vivo"; seis funciones, cierre
  y créditos con el aviso de prototipo.
- **`/perfiles`:** sin cuenta, cuatro perfiles demo (`lib/profiles`, `flow-aura:profile`);
  con cuenta, los suyos (fase 9). Orbes con
  shader (icosaedro deformado con simplex, tres colores, fresnel) que se agitan al enfocar
  (2D: degradé radial y brillo cónico); elegir agranda el orbe, apaga los otros y entra a
  `/home` o `/kids`.
- **Intro:** ~2600 partículas teal en una esfera que convergen sobre el logo (puntos
  sacados rasterizando `AURA_LOGO` con `Path2D`), destellan y se dispersan con el barrido;
  mezcla aditiva sin premultiplicar sobre el SVG; reloj de la intro, corrimiento de hasta
  0,6 s si el chunk llega tarde y nada si llega después de 0,9 s.
- **Top 10:** números con degradé y extrusión de nueve capas en el aura del título, en
  perspectiva, que se enderezan al enfocar (CSS 3D, todos los tiers).
- **Cartas** (`/aura`): álbum de 24 con rareza por puesto (legendaria, épica, rara, común),
  marco, estrellas, lámina holográfica que sigue al puntero, inclinación 3D sin re-render
  (variables CSS), balanceo de la enfocada en TV, bloqueadas en silueta con candado y visor
  que da vuelta la carta.
- Docs: `docs/THREE.md`.

## 15. Fase 9: cuentas, perfiles y activación de TV (`lib/accounts` + `components/accounts`)

- **Un contrato, dos backends** (`AccountsBackend`): `server` (API `/api/account/*` con
  Prisma y cookie de sesión) y `device` (cuentas en `localStorage`, para Pages y para `pnpm dev`
  sin base: la TV y el celular son pestañas del mismo navegador). `next.config.ts` elige en el
  build (`NEXT_PUBLIC_ACCOUNTS_BACKEND`; Pages siempre `device`).
- **Hashes con WebCrypto** en los dos lados: PBKDF2-SHA256, 600 000 iteraciones para la
  contraseña y 100 000 para el PIN (`pbkdf2$iter$sal$hash`); hash señuelo para emails que no
  existen y el mismo error para los dos casos.
- **Sesión:** token de 256 bits en cookie `HttpOnly`, `SameSite=Lax`, 30 días con renovación;
  la base guarda su SHA-256. Mutaciones solo del mismo origen, con JSON y con tamaño máximo.
  Límites de intentos en memoria (ingresar, crear cuenta, códigos, PIN).
- **Perfiles:** hasta 6 por cuenta, nombre (20), avatar (16 objetos y animales, ninguna
  persona), aura (8 paletas), Kids y PIN de 4 dígitos; nunca menos de uno. "Administrar
  perfiles" en `/perfiles` abre el editor (avatar en grilla, auras, interruptor Kids, PIN con
  teclado numérico, borrar con confirmación). Elegir uno con PIN lo pide antes.
- **Activación de TV** (como RFC 8628): la TV pide un código de 8 consonantes sin vocales
  (`XXXX-XXXX`, vence en 10 min) y un QR a `/activar?codigo=`; consulta cada 3 s con un secreto
  propio (`slow_down` si apura). El celular ve qué dispositivo pide entrar y aprueba o
  rechaza ("No fui yo"); la TV pasa sola a los perfiles. "Mi cuenta" lista las TVs y
  desvincularlas cierra su sesión.
- **Datos por perfil:** las claves de `localStorage` llevan el alcance del perfil
  (`base@<cuenta>.<perfil>`; los perfiles demo, `@demo-<id>`, y "Principal" las de siempre).
  Mi Lista, recordatorios, búsquedas, reacciones, progreso y XP de Aura Flow son de cada perfil;
  el control parental, de la cuenta. Con servidor se sincronizan (`lib/accounts/sync.ts`):
  suben agrupados a los 1,5 s y con `keepalive` al cerrar, bajan al elegir el perfil y al volver
  a la pestaña, y gana la escritura más nueva por clave.
- **XP:** la pantalla de resultados de Aura Flow acredita el XP al perfil (tope diario de 300,
  una vez por partida). Desde la fase 10 lo lleva el motor de gamificación (§16).
- **Pruebas:** unit del backend del navegador, hashes, códigos, sync y claves por perfil;
  `pnpm test:db` con la API contra Postgres (también en CI); e2e por plataforma.
- Docs: `docs/ACCOUNTS.md`.

## 16. Fase 10: gamificación, Aura Hub, Watch Party y Wrapped

- **Motor puro** (`lib/gamification/engine.ts`): eventos (`watch` por minuto, `complete`,
  `trailer`, `list`, `rate`, `aura-flow`, `party`, `visit`) → métricas de toda la vida y por
  día, semana ISO y temporada → XP, nivel, logros, misiones, racha, pase y cartas. Estado
  viejo + evento → estado nuevo + `Outcome` (lo que pasó, para los avisos). Corre igual en
  el navegador, los tests y el servidor.
- **Anti-trampa:** cada evento trae `id` (repetido no suma; ids vistos con hash FNV, los
  últimos 1500) y lo que cuenta una vez (calificar, el tráiler del día) se deduplica por su
  clave; fechas de hasta 8 días atrás y 5 minutos adelante; valores validados y acotados;
  topes diarios por tipo de evento, 600 XP de actividad por día (240 de minutos) y el
  tope de 300 de Aura Flow. El servidor recorta el XP a lo plausible (4000 por día de vida
  del perfil) y recalcula el nivel.
- **Niveles:** 50, `xp = round(100·(n−1)^1.7 / 10)·10`, en 6 rangos (Chispa 1, Resplandor 6,
  Flujo 13, Prisma 23, Aurora 35, Supernova 50) con su degradé.
- **Racha:** días con algo mirado, Aura Flow o Watch Party (visitar no cuenta); un congelador
  cada 7 días (hasta 2) cubre un día perdido. Estados: sin racha, hecha hoy, pendiente,
  congelada, cortada.
- **Misiones:** 3 diarias, 4 semanales y 4 de temporada que rotan por perfil y período (de 10,
  12 y 8). **Temporadas** de 90 días desde el 1/11/2026 (Aurora, Boreal, Cénit…). **Pase:** 50
  niveles de 500 XP de temporada; carril gratis cada 5 (XP extra) y Aura+ en todos desde el
  nivel 10 (avatares, marcos, tintas, fondos, cartas).
- **60 logros** en 12 familias de 5 niveles (de común a legendario; "Trasnoche" es secreta).
  **Cartas:** 24 por temporada, ponderadas por rareza (legendaria 1, épica 3, rara 6, común
  10), sin repetidas; salen cada 5 niveles, de logros épicos o legendarios, de la semana
  completa, de cada misión de temporada, cada 6 diarias y del pase.
- **Store** (`lib/gamification/store.ts`): `flow-aura:gamification@<perfil>`; los perfiles
  demo traen 45 días de historial pasados por el motor (`demo.ts`), los de cuenta arrancan en
  cero (y suman una vez el XP de Aura Flow de la fase 9). Se sincroniza con la cuenta con
  `pickRicher`: gana la copia con más progreso, no la más nueva. Pausa y avisos en
  `flow-aura:gamification-prefs`.
- **Dónde se registra:** el player (un evento por minuto realmente visto, completar al 40 % o
  10 minutos, retomar, desde la búsqueda, en TV), la TV en vivo, el tráiler, Mi Lista,
  calificar, Aura Flow, la Watch Party y la visita del día.
- **Avisos** (`gamification-toasts.tsx`): subir de nivel (grande), logros, misiones, cartas,
  congeladores y premios del pase; hasta 3 a la vez, `role="status"`, arriba a la derecha en
  TV y sobre la barra en mobile.
- **Aura Hub** (`/aura`, "Tu Aura"): orbe de nivel con el anillo de avance, racha y
  congeladores, temporada, misiones con su renovación, pase en un carril de 50, logros por
  familia con filtros, álbum de cartas, ranking de la casa, actividad reciente y ajustes
  (pausar, avisos). En TV se recorre con el control (tarjetas enfocables).
- **Watch Party** (`lib/party`, `components/party`): "Ver juntos" en la ficha abre el player
  como anfitrión con un código de 6 números (y QR a `/party?code=`); `/party` se suma con el
  teclado numérico. Protocolo zod (`join`, `state`, `react`, `leave` / `presence`, `state`,
  `react`, `error`, `ended`). Relay en el servicio realtime (`/party`, hasta 12 por sala, solo
  el anfitrión publica, 4 reacciones por segundo, 20 s de gracia si el anfitrión se corta) y,
  sin servicio (Pages), `BroadcastChannel` entre pestañas con los mismos mensajes. El
  anfitrión publica en cada play, pausa o salto y cada 4 s; los invitados corrigen si se
  corren más de 1,5 s y siguen los cambios de episodio y de título. Capa sobre el player con
  presencia, reacciones que suben (risa, wow, amor, fuego, aplauso, miedo) e invitación con
  QR; avisos si la sala terminó, no existe o está llena.
- **Wrapped** (`/aura/wrapped`, "Tu año en Aura", a pantalla completa): 8 diapositivas (intro,
  horas, top 5 con pósters, géneros, horario con su personaje, meses, el Aura y el resumen);
  flechas, toques a los costados o el control remoto. La tarjeta del resumen se exporta como
  PNG 1080 × 1350 dibujada en canvas (Compartir con Web Share o Guardar). Con menos de una
  hora en el año muestra un ejemplo avisado como tal.
- **Pruebas:** unit del motor (niveles, calendario, eventos, topes, idempotencia, racha y
  congeladores, misiones, pase, cartas, lectura segura, sincronización, demo), del store y
  los avisos, del Wrapped y de la Watch Party (protocolo, links, relay y cliente local);
  realtime con `/party` real; `test:db` con el espejo de XP; e2e de la Watch Party con dos
  pestañas.
- Docs: `docs/GAMIFICATION.md` y `docs/WATCH_PARTY.md`.

## 17. Fase 11: idiomas, PWA, accesibilidad y performance

- **Rutas por idioma:** todas las páginas bajo `app/[lang]`; español sin prefijo (`/home`) e
  inglés bajo `/en` (`/en/home`). Con servidor, `rewrites` lleva lo que no tiene prefijo a
  `/es/…` y `redirects` saca `/es`; en Pages, `scripts/pages-locales.mjs` sube `out/es` a la
  raíz. `Link`, `useRouter` y `usePathname` propios (`components/i18n`) mantienen el idioma
  (ESLint prohíbe los de Next). `lib/i18n/locales.ts`: `localizePath` (respeta query y hash),
  `stripLocale`, `preferredLocale`.
- **Primera visita:** script inline en el `<head>` (`lib/i18n/boot.ts`) que, si el navegador
  prefiere otro idioma, abre la misma pantalla en ese idioma antes de pintar y lo recuerda en
  `localStorage` (`flow-aura:locale`); después mandan la dirección y el selector. No redirige
  con `navigator.webdriver`.
- **Textos:** `defineCopy({ es, en })` en cada componente (el inglés con la misma forma que el
  español), `pick()` para sueltos, `useLocale()`/`useCopy()` en el cliente, `getLocale()` y
  `localizedMetadata()` en el servidor; formatos con `Intl` cacheados por idioma
  (`es-AR`/`en-US`). El aviso legal del pie queda en español (`lang="es"`) con su traducción.
- **Contenido en inglés:** catálogo mock con plantillas paralelas (el PRNG elige lo mismo:
  mismos slugs y estructura), grilla con los mismos horarios, categorías traducidas sobre ids
  en español, TMDB con `language=en-US` y slugs desde el nombre en `es-MX` (mismas claves de
  cache, snapshot con los dos idiomas), gamificación, Aura Flow (palabras del idioma de la TV,
  errores por código) y gestos.
- **PWA:** manifest como route handler (`route.server.ts` con servidor, `route.static.ts` con
  `force-static` en el export, porque Cache Components no admite `dynamic`), íconos 192/512 y
  maskable generados con sharp, `public/sw.js` en JS plano: páginas y RSC primero la red (con
  claves separadas), assets con hash primero la cache, nada de API ni otros orígenes; página
  "Sin conexión" por idioma precargada, con "Reintentar" que es un link (llega sin JS). La URL
  del registro lleva la versión del deploy (`sw.js?v=<commit>`): el worker nuevo espera y la
  app ofrece **Actualizar**; invitación a instalar descartable (nunca en TV) y aviso
  `role="status"` sin conexión.
- **Accesibilidad:** axe WCAG 2.1 A/AA sin violaciones en las pantallas principales en los dos
  idiomas. Nombre accesible que contiene el texto visible en el mismo orden (2.5.3) en
  tarjetas, episodios, filas de la guía, reacciones y perfiles; espacios reales entre textos
  de un mismo control; iniciales y números decorativos pintados con CSS (`DecorativeText`);
  contraste del texto secundario sin transparencia; tiras con scroll sin controles como región
  enfocable.
- **Performance:** `pnpm budget` mide el JavaScript inicial gzip de cada pantalla exportada y
  falla si pasa su tope (lo medido + ~7 %); corre en Pages junto con `pnpm e2e:pwa`.
- **Pruebas:** unit de rutas, detección y formatos, contenido en inglés y PWA; e2e en inglés,
  axe en los dos idiomas y la PWA de producción sobre `out/` (offline, actualizar, instalar).
- Docs: `docs/I18N.md`, `docs/PWA.md`, `docs/ACCESSIBILITY.md` y `docs/PERFORMANCE.md`.

## 18. Video promocional (HyperFrames)

1080 × 1920, 30 fps, 24 s, mudo, hecho con HyperFrames (HTML + GSAP, timeline pausado en
`window.__timelines`). Siete escenas: el logo se construye (guías, wireframe con nodos,
relleno, play, barrido); tipografía cinética "Tu streaming, ahora PREMIUM"; pared de pósters
reales; desktop con el hero de cine; celular y tele; **gestos solo con dibujos** (la mano SVG
cruza la pantalla de izquierda a derecha con su estela y después hace la pinza, con etiquetas
que llevan la misma mano en SVG; ninguna persona); cierre con el logo, "aura" y "Streaming
con aura". Render con `hyperframes render`, recompresión con
`ffmpeg -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -movflags +faststart` y archivo
en `docs/media/flow-aura-promo.mp4`.

---

## 19. Calidad, CI y despliegue

- **Unit (Vitest + jsdom):** tokens, aura, mock determinista y arte, TMDB (zod, cache,
  snapshot, closed catalog), búsqueda, biblioteca, detección de dispositivo con user agents
  reales, teclas, scroll y memoria de foco, gestos (poses, deslizamientos, ejes, puño,
  calibración, inclinación, puntero, sandbox), player, 3D (modo de escena, túnel,
  partículas), cartas, perfiles y cuentas (backend del navegador, hashes, códigos,
  sincronización, claves por perfil), gamificación (motor, store, avisos, Wrapped) y Watch
  Party (protocolo, relay, cliente local).
- **DB (`pnpm test:db`, Vitest + Postgres):** la API de cuentas de punta a punta.
- **e2e (Playwright):** proyectos `mobile` (iPhone 14), `desktop` (1440 × 900), `tv` (1920 ×
  1080, UA de Tizen 7, sin touch, solo teclado), `multi-device` (Aura Flow) y `performance`
  (los fps de Aura Flow, que depende de los demás: corre al final y sin carga); `next dev` en
  el puerto 3100 y el servicio realtime en 4101; axe en los e2e de Aura Flow y en las pantallas principales en español e inglés (y en todas las
  stories, con addon-a11y).
  `PW_CHROMIUM_PATH` permite usar un Chromium ya instalado; la traza va apagada.
- **Storybook:** Foundations, design system, medios, catálogo con auras, navegación, Aura
  Flow, cuentas, gamificación y Watch Party, y las demostraciones de gestos; todas las stories
  pasan axe.
- **Husky:** `pre-commit` corre lint-staged (Prettier + ESLint de lo modificado) y
  `commit-msg` corre commitlint.
- **CI** (`ci.yml`): lint, formato, typecheck, unit y build; migraciones + seed dos veces y
  `pnpm test:db` con Postgres; build de Storybook; e2e con reporte HTML si falla.
- **Pages** (`pages.yml`): en cada push a `main`, `build:pages` con
  `CONTENT_PROVIDER=tmdb`, `TMDB_SNAPSHOT=content/tmdb`, el `basePath` de Pages, la cache
  `.next/cache/tmdb` y la verificación del runtime de MediaPipe; después el presupuesto de
  JavaScript (`pnpm budget`), la PWA sobre `out/` (`pnpm e2e:pwa`) y `deploy-pages`.
- **Realtime** (`deploy-realtime.yml`): Docker + Fly.io si existe `FLY_API_TOKEN`.

---

## 20. Fases

| #   | Fase                                                        | Criterio de aceptación                                                      |
| --- | ----------------------------------------------------------- | --------------------------------------------------------------------------- |
| 1   | Fundaciones (scaffold, tokens, tooling, testing, Storybook) | `pnpm check` verde, tokens sincronizados, CI y hooks andando                |
| 2   | Design system + tokens de motion                            | Todos los componentes con story y axe en verde, presets con reduce          |
| 3   | Datos (Prisma, seed, ContentProvider, aura)                 | Mock determinista, auras AA, seed idempotente, TMDB opcional                |
| 4   | Plataforma + navegación (foco espacial TV)                  | Detección antes del pintado, e2e de TV solo con teclado, Back completo      |
| 5   | Home, rails, cards, hero + re-tinción                       | Rails virtualizados, preview por dispositivo, aura sin re-render            |
| 6   | Ficha, búsqueda, Mi Lista, Kids                             | Búsqueda sin servidor, reordenar accesible, Kids con puerta para adultos    |
| P   | Pulido premium                                              | Snapshot TMDB, logo e intro, gestos con tutorial a pantalla completa, promo |
| 7   | Player + TV en vivo + EPG                                   | Reanudar, próximo episodio, zapping y guía, también con el control remoto   |
| 8   | 3D: intro, perfiles, Top 10, landing, cartas                | Cada escena con versión 2D, 3D diferido y según capacidad, e2e en 2D        |
| 9   | Auth + perfiles + activación por código en TV               | Cuenta, perfiles con PIN, TV activada desde el celular, datos por perfil    |
| 10  | Gamificación + Aura Hub + Watch Party + Wrapped             | Motor puro e idempotente, hub en TV, party sincronizada, Wrapped exportable |
| 11  | PWA/offline, i18n, accesibilidad, performance               | Todo en es/en, offline en Pages, axe sin violaciones, presupuesto de JS     |
| G   | Aura Flow (G1 a G8)                                         | Ver su prompt                                                               |

La fase 12 del plan original (QA final y empaquetado de TV) sigue pendiente; lo que quedó para
después de cada fase vive en el roadmap.

### Checklist de cierre de cada fase

1. `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm test:db` (con
   Postgres) y `pnpm build`.
2. `pnpm build:pages` con `CONTENT_PROVIDER=tmdb TMDB_SNAPSHOT=content/tmdb
NEXT_PUBLIC_BASE_PATH=/<repo>` y sin la clave en el entorno (prueba que el snapshot
   alcanza).
3. `pnpm budget` y `pnpm e2e:pwa` sobre ese `out/`, y `pnpm build-storybook`.
4. `pnpm e2e` sin otra carga en la máquina (los tests de rendimiento de Aura Flow son
   sensibles).
5. Capturas a 2x de mobile, desktop y TV de lo nuevo, revisadas antes de mostrarlas.
6. Docs al día (README, la doc del área y el roadmap con lo que quedó para después).
7. Diff revisado sin secretos; commit convencional en minúscula, verificado con commitlint.
8. Push a `main`, workflow de Pages en verde y el sitio publicado revisado.
