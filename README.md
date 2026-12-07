# Flow Aura

Plataforma de streaming premium (TV en vivo + on demand) para **mobile, desktop y TV**, con 3D, motion graphics y gamificación. Una sola base de código Next.js.

> Estado: plataforma en **Fase 3 — Capa de datos** (fases 1 a 3 completas) y **Aura Flow** (juego TV + celulares) completo, G1 a G8. Ver [docs/ROADMAP.md](docs/ROADMAP.md).

## Stack

Next.js (App Router) · React 19 · TypeScript estricto · Tailwind CSS v4 · Vitest + Testing Library · Playwright · Storybook · ESLint + Prettier · Husky + commitlint.
Datos: PostgreSQL + Prisma 7, `ContentProvider` con catálogo mock o TMDB, paleta aura extraída con sharp.
Las capas de 3D, player y auth se suman en las fases siguientes.

## Requisitos

- Node 20.9+ (ver `.nvmrc`)
- pnpm 10+

## Empezar

```bash
pnpm install
pnpm dev          # http://localhost:3000, sin variables de entorno
```

Variables opcionales en [`.env.example`](.env.example). Sin ninguna, el catálogo es el mock
local (120 títulos y 20 canales con arte propio). Con `TMDB_API_KEY` se usa TMDB, y con
`DATABASE_URL` se puede migrar y sembrar Postgres: ver [docs/CONTENT.md](docs/CONTENT.md).

## Scripts

| Script                                   | Qué hace                                         |
| ---------------------------------------- | ------------------------------------------------ |
| `pnpm dev` / `build` / `start`           | Next.js                                          |
| `pnpm lint` / `lint:fix`                 | ESLint                                           |
| `pnpm format` / `format:check`           | Prettier                                         |
| `pnpm typecheck`                         | `tsc --noEmit`                                   |
| `pnpm test` / `test:watch`               | Vitest                                           |
| `pnpm e2e`                               | Playwright (proyectos `mobile`, `desktop`, `tv`) |
| `pnpm storybook` / `build-storybook`     | Storybook                                        |
| `pnpm check`                             | lint + typecheck + palabras + test + build       |
| `pnpm dev:realtime` / `dev:all`          | Servicio realtime de Aura Flow (solo / con Next) |
| `pnpm build:realtime` / `start:realtime` | Bundle y arranque del servicio realtime          |
| `pnpm build:pages`                       | Sitio estático de Aura Flow en `out/` (Pages)    |
| `pnpm words:check`                       | Valida los packs de palabras de Aura Flow        |
| `pnpm load:test`                         | Prueba de carga del servicio realtime            |
| `pnpm db:migrate` / `db:deploy`          | Migraciones de Prisma (desarrollo / producción)  |
| `pnpm db:seed` / `db:studio`             | Seed idempotente / explorador de datos           |
| `pnpm content:art`                       | Regenera el arte mock y sus paletas aura         |

Los e2e levantan `next dev` en el puerto 3100. En un entorno con Chromium ya instalado, apuntalo con `PW_CHROMIUM_PATH=/ruta/a/chromium`; en local o CI usá `pnpm exec playwright install chromium`.

## Estructura

```
app/            rutas (marketing, auth, app, api)
components/     ui · media · player · three · motion · gamification · tv
lib/            content · device · motion · design · aura · gamification · utils
prisma/         esquema, migraciones y seed
services/       realtime (WebSocket de Aura Flow)
stories/        Storybook (Foundations, design system y catálogo con auras)
tests/          unit (Vitest) · e2e (Playwright)
docs/           arquitectura, contenido, design system, motion, TV, gamificación, roadmap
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
