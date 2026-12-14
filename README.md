# Aura

Plataforma de streaming premium (TV en vivo + on demand) para **mobile, desktop y TV**, con 3D, motion graphics y gamificación. Una sola base de código Next.js.

> Estado: plataforma con las **fases 1 a 11** completas (player propio, TV en vivo y guía; landing, perfiles, intro, Top 10 y cartas en 3D; cuentas con perfiles propios y activación de la TV por código; gamificación con niveles, racha, misiones, logros, pase y cartas en **Tu Aura**, **Watch Party** con reacciones y **Tu año en Aura**; app instalable que funciona sin conexión, en español e inglés, y auditada con axe) más un pulido premium (catálogo real de TMDB, logo e intro de marca, control por gestos con la cámara: inclinar la mano, modo puntero y un sandbox para jugar con las manos) y **Aura Flow** (juego TV + celulares) completo, G1 a G8. Ver [docs/ROADMAP.md](docs/ROADMAP.md).

Video promocional (24 s, vertical, hecho con HyperFrames): [docs/media/flow-aura-promo.mp4](docs/media/flow-aura-promo.mp4).
Reel con música y efectos (31 s, vertical, luz sobre negro): [docs/media/flow-aura-reel.mp4](docs/media/flow-aura-reel.mp4); guion y render en [video/flow-aura-reel](video/flow-aura-reel/STORYBOARD.md).
Spot con la app en celu, notebook y tele (63 s: capturas y tomas reales, gestos, juegos en familia y señas): [vertical 9:16](docs/media/flow-aura-trailer-9x16.mp4) y [horizontal 16:9](docs/media/flow-aura-trailer-16x9.mp4); guion y render en [video/flow-aura-trailer](video/flow-aura-trailer/STORYBOARD.md).

Prompt para reconstruir toda la plataforma desde cero, con el detalle de cada decisión:
[docs/PROMPT.md](docs/PROMPT.md).

Manual completo (cómo se usa, cómo se desarrolla y opera, y qué está verificado): [docs/MANUAL.md](docs/MANUAL.md).

> Prototipo de diseño no oficial, sin relación con Flow ni con sus dueños. Las marcas pertenecen a sus titulares.

## Stack

Next.js (App Router) · React 19 · TypeScript estricto · Tailwind CSS v4 · Vitest + Testing Library · Playwright · Storybook · ESLint + Prettier · Husky + commitlint.
Datos: PostgreSQL + Prisma 7, `ContentProvider` con catálogo mock o TMDB, paleta aura extraída con sharp.
Player con Shaka (HLS/DASH), 3D con three.js y @react-three/fiber cargados a demanda (con
versión 2D en cada escena: [docs/THREE.md](docs/THREE.md)). Cuentas propias con PBKDF2,
perfiles con PIN y activación de TV por código y QR: [docs/ACCOUNTS.md](docs/ACCOUNTS.md).
Un perfil con PIN se puede desbloquear en el dispositivo con la cara (reconocimiento facial con
prueba de vida, todo en el navegador) o con una contraseña de señas:
[docs/BIOMETRICS.md](docs/BIOMETRICS.md).

## Requisitos

- Node 20.9+ (ver `.nvmrc`)
- pnpm 10+

## Empezar

```bash
pnpm install
pnpm dev          # http://localhost:3000, sin variables de entorno
```

Variables opcionales en [`.env.example`](.env.example). Sin ninguna, el catálogo es el mock
local (120 títulos y 20 canales con arte propio). Con `TMDB_API_KEY` (o con el snapshot
versionado, `TMDB_SNAPSHOT=content/tmdb`, sin clave) se usa TMDB, y con `DATABASE_URL` se
puede migrar y sembrar Postgres: ver [docs/CONTENT.md](docs/CONTENT.md). Con `DATABASE_URL`,
las cuentas usan la API y se sincronizan entre dispositivos; sin base (y en GitHub Pages),
viven en el navegador. El control por gestos
está en [docs/GESTURES.md](docs/GESTURES.md) y los comandos de voz, en [docs/VOICE.md](docs/VOICE.md).

## Scripts

| Script                                   | Qué hace                                         |
| ---------------------------------------- | ------------------------------------------------ |
| `pnpm dev` / `build` / `start`           | Next.js                                          |
| `pnpm lint` / `lint:fix`                 | ESLint                                           |
| `pnpm format` / `format:check`           | Prettier                                         |
| `pnpm typecheck`                         | `tsc --noEmit`                                   |
| `pnpm test` / `test:watch`               | Vitest                                           |
| `pnpm test:db`                           | API de cuentas contra Postgres (`DATABASE_URL`)  |
| `pnpm e2e`                               | Playwright (proyectos `mobile`, `desktop`, `tv`) |
| `pnpm storybook` / `build-storybook`     | Storybook                                        |
| `pnpm check`                             | lint + typecheck + palabras + test + build       |
| `pnpm dev:realtime` / `dev:all`          | Servicio realtime de Aura Flow (solo / con Next) |
| `pnpm build:realtime` / `start:realtime` | Bundle y arranque del servicio realtime          |
| `pnpm build:pages`                       | Sitio estático en `out/` (GitHub Pages)          |
| `pnpm words:check`                       | Valida los packs de palabras de Aura Flow        |
| `pnpm load:test`                         | Prueba de carga del servicio realtime            |
| `pnpm db:migrate` / `db:deploy`          | Migraciones de Prisma (desarrollo / producción)  |
| `pnpm db:seed` / `db:studio`             | Seed idempotente / explorador de datos           |
| `pnpm content:art`                       | Regenera el arte mock y sus paletas aura         |
| `pnpm tmdb:snapshot [--prune]`           | Graba las respuestas de TMDB en `content/tmdb`   |
| `pnpm e2e:pwa`                           | Service worker y modo sin conexión sobre `out/`  |
| `pnpm budget`                            | Presupuesto de JavaScript por ruta sobre `out/`  |
| `pnpm pwa:icons`                         | Genera los íconos de la PWA desde el logo        |

Los e2e levantan `next dev` en el puerto 3100. En un entorno con Chromium ya instalado, apuntalo con `PW_CHROMIUM_PATH=/ruta/a/chromium`; en local o CI usá `pnpm exec playwright install chromium`.

## Estructura

```
app/            rutas por idioma en app/[lang] (marketing, auth, app), api y manifest
components/     ui · media · brand · gestures · player · three · motion · gamification · party · tv
lib/            content · device · i18n · pwa · accounts · profiles · library · player · motion · aura · gestures · gamification · party · utils
content/tmdb/   snapshot de respuestas de TMDB (catálogo real sin clave)
prisma/         esquema, migraciones y seed
services/       realtime (WebSocket de Aura Flow y relay de Watch Party)
stories/        Storybook (Foundations, design system y catálogo con auras)
tests/          unit (Vitest) · db (Vitest + Postgres) · e2e (Playwright) · pwa (Playwright sobre out/)
docs/           arquitectura, contenido, idiomas, PWA, accesibilidad, performance, cuentas, gamificación, Watch Party, design system, motion, TV, gestos, roadmap, prompt
```

## Aura Flow

Juego **cooperativo** de dibujo y adivinanza para la familia: la TV es la pizarra y los
celulares, los controles. Una persona dibuja en su celular, el resto adivina en equipo y
todos suman el mismo Aura. Hasta 8 jugadores, sin cuentas ni apps: se entra escaneando un QR.

| TV: sala de espera                                   | TV: se dibuja en vivo                                   |
| ---------------------------------------------------- | ------------------------------------------------------- |
| ![Lobby con QR](docs/images/aura-flow/tv-lobby.webp) | ![Pizarra](docs/images/aura-flow/tv-dibujo.webp)        |
| **TV: ¡lo tenemos!**                                 | **TV: resultados, timelapse y votación**                |
| ![Acierto](docs/images/aura-flow/tv-acierto.webp)    | ![Resultados](docs/images/aura-flow/tv-resultados.webp) |

| Celular: dibujar                                         | Celular: adivinar                                        | Celular: votar el mejor dibujo                     |
| -------------------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------- |
| ![Pad de dibujo](docs/images/aura-flow/celular-pad.webp) | ![Adivinar](docs/images/aura-flow/celular-adivinar.webp) | ![Votar](docs/images/aura-flow/celular-votar.webp) |

- **Jugar en casa:** `pnpm dev:all`, abrir `http://localhost:3000/games/aura-flow/board` en la
  TV o la compu y escanear el QR con los celulares (misma red Wi-Fi).
- **Demo en GitHub Pages:** cada push a `main` publica el sitio estático con el workflow
  `Pages`. Sin servicio realtime es una demo en un solo navegador (los "celulares" son
  ventanas); con la variable `AURA_FLOW_REALTIME_URL` del repositorio, se juega con celulares de verdad.
- **Producción:** el servicio realtime se despliega en Fly.io con
  [`services/realtime/Dockerfile`](services/realtime/Dockerfile) y el workflow
  `Deploy realtime` (si existe el secreto `FLY_API_TOKEN`).

Código en `lib/games/aura-flow/` (lógica compartida) y `services/realtime/` (servicio
WebSocket). Arquitectura, protocolo, seguridad, despliegue y pruebas en
[docs/AURA_FLOW.md](docs/AURA_FLOW.md).

## Tokens de diseño

La fuente de verdad es el bloque `@theme` de [`app/globals.css`](app/globals.css). `lib/design/tokens.ts` y `lib/motion/tokens.ts` los reflejan para uso en JS, y `tests/unit/tokens-sync.test.ts` falla si dejan de coincidir.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/), verificados por commitlint. Antes de cada commit se formatea y lintea lo modificado (Husky + lint-staged).

## Licencia

A definir. Mientras tanto el paquete es `UNLICENSED`.
