# Arquitectura

Esqueleto de la Fase 1; se completa a medida que avanzan las fases.

Manual de uso y operación, con el índice de todos los documentos: [MANUAL.md](MANUAL.md).

## Principios

- **Server Components por defecto.** `"use client"` solo donde haya interacción, motion o WebGL.
- **Cache Components activado** (`cacheComponents` + `partialPrefetching` en `next.config.ts`): los datos son dinámicos por defecto y se cachea de forma explícita con `use cache`.
- **Plataforma desacoplada.** Ningún componente detecta el dispositivo: el layout cambia con las variantes `tv:`, `mobile:`, `desktop:` y `lite:`, y la lógica lee `useDeviceTier()` (`tv | mobile | desktop`) y `useCapability()` (`ultra | high | balanced | lite`) de `lib/device`. Detalle en [Dispositivo y navegación](#dispositivo-y-navegación).
- **3D con fallback.** Toda escena WebGL se carga con `dynamic(..., { ssr: false })` y tiene un equivalente 2D con el mismo layout.
- **Contenido desacoplado.** Un `ContentProvider` (mock local o TMDB) aísla el origen de datos. Detalle en [CONTENT.md](CONTENT.md).
- **El color viaja con el contenido.** Cada título trae su paleta aura, extraída del arte con sharp en servidor o en build; el cliente solo la aplica con `auraStyle()`. En TV no se decodifican imágenes para sacar colores.

## Capas de datos

```
UI (Server Components)
  └─ lib/content        ContentProvider: tipos + esquemas zod
       ├─ mock/          catálogo local determinista, arte SVG y grilla EPG
       └─ tmdb/          cliente TMDB (zod) + adaptador; TV en vivo vía mock
lib/aura               color (OKLab/OKLCH), contraste AA, extracción, gradientes
  └─ server.ts           sharp: imagen → paleta (solo servidor / scripts)
lib/db                 cliente Prisma (driver adapter pg), generado en lib/db/generated
prisma/                schema, migraciones y seed idempotente
lib/gamification       motor puro: niveles, racha, misiones, logros, pase, cartas y Wrapped
  └─ store.ts            estado por perfil (useGamification), eventos y avisos
lib/party              Watch Party: protocolo zod, códigos, links y clientes (WebSocket o BroadcastChannel)
lib/home               feed de la Home (secciones tipadas) a partir del ContentProvider
lib/library            actividad demo, recomendaciones y Mi Lista/recordatorios (por perfil)
lib/accounts           cuentas: contrato AccountsBackend, hashes, códigos de TV, validación
  ├─ device-backend.ts   cuentas en el navegador (Pages y dev sin base)
  ├─ server-backend.ts   fetch a /api/account con cookie de sesión
  ├─ server/             servicio con Prisma, rutas, cookies y límites de intentos
  ├─ store.ts            sesión en el cliente (useAccount) y acciones
  └─ sync.ts             sube y baja los datos de cada perfil (gana el más nuevo)
lib/profiles           perfil activo, clave de localStorage por perfil (scope.ts), XP y niveles
lib/i18n               idiomas: rutas, detección de la primera visita, textos ({ es, en }) y formatos Intl
lib/pwa                manifest de la PWA (el service worker es public/sw.js)
```

Idiomas: [I18N.md](I18N.md). PWA y modo sin conexión: [PWA.md](PWA.md). Accesibilidad:
[ACCESSIBILITY.md](ACCESSIBILITY.md). Presupuesto de JavaScript: [PERFORMANCE.md](PERFORMANCE.md).

Cuentas, perfiles, activación de TV y sincronización: [ACCOUNTS.md](ACCOUNTS.md).

`lib/aura/index.ts` no exporta `server.ts`: así ningún import del cliente arrastra sharp.

## Dispositivo y navegación

```
lib/device             plataforma y capacidad
  ├─ detect.ts           funciones puras (user agent, núcleos, memoria, GPU, benchmark)
  ├─ boot.ts             script inline en <head>: publica data-device / data-capability
  ├─ store.ts            hooks (useSyncExternalStore sobre esos atributos) y overrides
  ├─ probe.ts            GPU + benchmark de 500 ms, una vez por user agent
  ├─ governor.ts         baja un tier con menos de 45 fps durante 2 s
  └─ keys.ts             teclas del control remoto → acciones
components/tv          navegación espacial (Norigin): FocusRoot, FocusableRail, OverscanSafeArea
components/navigation  AppShell: barra superior (desktop), tab bar (mobile), menú lateral (TV)
app/[lang]                     idioma de la ruta (es sin prefijo, en bajo /en): ver I18N.md
app/[lang]/(marketing)        presentación (/conoce), selector de perfiles (/perfiles) y "Sin conexión" (/offline)
app/[lang]/(auth)             / (entrada: ingreso o perfiles), /ingresar, /crear-cuenta y /activar (código de la TV), sin navegación
app/[lang]/(app)/(shell)      pantallas con la navegación principal: /home, /live, /search, /aura, /my-list, /cuenta, /title/[slug], /party, /gestos, /senas
app/[lang]/(app)/aura/wrapped Tu año en Aura: historias a pantalla completa, sin navegación principal
app/[lang]/(app)/kids         Kids: layout propio, sin navegación principal (se sale con PIN o una cuenta)
app/manifest.webmanifest      manifest de la PWA (route handler por build: ver PWA.md)
```

## Home y medios

```
components/media       Rail (virtualizado), cards, CardShell, preview, hero, trailers
  ├─ card-shell.tsx      link + foco TV + escala con spring, tilt 3D (desktop), glow del aura,
  │                      prefetch a los 300 ms y preview a los 450 ms
  ├─ rail.tsx            @tanstack/react-virtual horizontal; flechas en desktop, scroll-snap y
  │                      arrastre en mobile, contenedor de foco en TV; precarga la fila siguiente
  ├─ preview/            una preview por pantalla: popover (desktop), hoja (mobile, mantener
  │                      apretado) o línea de info en el encabezado del rail (TV)
  ├─ hero/               billboard rotativo, parallax en capas y reveal del título
  └─ trailer-video.tsx   mp4/webm nativo; HLS/DASH con Shaka Player cargado a demanda
components/aura        AuraScope y la tienda de tinte: foco > página > marca
components/home        secciones de la Home y su skeleton
components/detail      ficha: tráiler, episodios por temporada, elenco, ficha técnica, reacciones, logros
components/search      MegaSearch: campo con sugerencias y voz, filtros, teclado de TV, géneros 3D
components/library     Mi Lista reordenable (Reorder de motion + botones para TV)
components/kids        Kids: mascota, estantes, puerta para adultos y control parental
lib/search             motor de búsqueda sin servidor, índice armado en el build, URL de filtros
lib/kids               control parental de la cuenta o del dispositivo (PIN como hash, límite de edad)
components/brand       logo Aura en SVG propio (wordmark e isotipo) e intro de entrada
lib/brand              script de arranque de la intro (en cada carga) y partículas
components/three       escenas 3D diferidas (túnel, orbes, partículas de la intro) y su modo 3D/2D
lib/three              decisión de escena por capacidad, geometría del túnel y de las partículas
components/landing     landing: héroe con el túnel 3D o la pared de pósters 2D
components/profiles    "¿Quién va a mirar?" con orbes de aura: perfiles de la cuenta o demo
components/accounts    ingresar, crear cuenta, activación de TV (código + QR), editor de perfil, PIN, Mi cuenta
components/collectibles cartas coleccionables 3D y el álbum de Tu Aura (lib/collectibles: rarezas)
lib/gestures           poses, gestos, inclinación, puntero, sandbox y vecino espacial (lógica pura)
components/gestures    cámara + MediaPipe Hand Landmarker, bienvenida, panel, vista cámara + mano, sandbox y acciones sobre el foco
components/gamification Tu Aura (hub), orbe de nivel, avisos, seguimiento de lo que se mira y Wrapped
components/party       botón "Ver juntos", unión por código y capa de la Watch Party sobre el player
```

La intro se decide como la plataforma: un script inline publica `data-intro` en `<html>` antes
del primer pintado (no corre con movimiento reducido, en tests ni si ya se vio en la sesión).
El control por gestos está en [GESTURES.md](GESTURES.md); la gamificación en
[GAMIFICATION.md](GAMIFICATION.md) y la Watch Party en [WATCH_PARTY.md](WATCH_PARTY.md).

El aura se re-tiñe sin re-render: `components/aura/tint-store.ts` escribe `--aura-1/2/3` en el
`AuraScope` del shell y CSS las interpola (registradas con `@property`). La card enfocada o con
hover manda; al soltarla vuelve el aura de la página (la del destacado o la del título) tras
220 ms, así recorrer un rail no parpadea. En `lite` el cambio es instantáneo.

Los avances se reproducen según la capacidad (`features.trailers`): automáticos en `cinematic`
y `balanced`, solo con foco largo en `lite` y nunca con movimiento reducido.

La plataforma se decide antes del primer pintado y vive en atributos de `<html>`: el servidor renderiza las tres navegaciones y el CSS muestra la que corresponde, sin salto de layout. Detalle de TV, teclas y Back en [TV.md](TV.md).

## Entorno

`lib/env.ts` valida las variables con zod. Todas son opcionales: sin ninguna, `pnpm dev` usa el catálogo mock y no necesita base de datos. `DATABASE_URL` hace falta para migrar, sembrar y para que las cuentas usen la API y se sincronicen entre dispositivos (sin base, viven en el navegador: [ACCOUNTS.md](ACCOUNTS.md)).

## Notas de tooling

- ESLint está fijado en la 9.x: `eslint-plugin-import` (incluido en `eslint-config-next`) todavía no es compatible con ESLint 10.
- Prisma 7 no lee `.env` por su cuenta: `prisma.config.ts` carga `.env.local` y `.env` con `process.loadEnvFile`.
- `sharp` corre con sus binarios precompilados (`@img/sharp-*`); por eso figura en `ignoredBuiltDependencies`.
- Storybook usa `@tailwindcss/vite` (en `.storybook/main.ts`) porque Next procesa Tailwind con su propio loader.
