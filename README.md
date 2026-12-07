# Flow Aura

Plataforma de streaming premium (TV en vivo + on demand) para **mobile, desktop y TV**, con 3D, motion graphics y gamificación. Una sola base de código Next.js.

> Estado: **Fase 1 — Fundaciones**. Todavía no hay pantallas de producto; ver [docs/ROADMAP.md](docs/ROADMAP.md).

## Stack

Next.js (App Router) · React 19 · TypeScript estricto · Tailwind CSS v4 · Vitest + Testing Library · Playwright · Storybook · ESLint + Prettier · Husky + commitlint.
Las capas de motion, 3D, player, datos y auth se suman en las fases siguientes.

## Requisitos

- Node 20.9+ (ver `.nvmrc`)
- pnpm 10+

## Empezar

```bash
pnpm install
pnpm dev          # http://localhost:3000, sin variables de entorno
```

Variables opcionales en [`.env.example`](.env.example).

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
| `pnpm check`                             | lint + typecheck + test + build                  |
| `pnpm dev:realtime` / `dev:all`          | Servicio realtime de Aura Flow (solo / con Next) |
| `pnpm build:realtime` / `start:realtime` | Bundle y arranque del servicio realtime          |
| `pnpm build:pages`                       | Demo estática de Aura Flow en `out/` (Pages)     |

Los e2e levantan `next dev` en el puerto 3100. En un entorno con Chromium ya instalado, apuntalo con `PW_CHROMIUM_PATH=/ruta/a/chromium`; en local o CI usá `pnpm exec playwright install chromium`.

## Estructura

```
app/            rutas (marketing, auth, app, api)
components/     ui · media · player · three · motion · gamification · tv
lib/            content · device · motion · design · aura · gamification · utils
prisma/         esquema y seed (Fase 3)
services/       realtime (WebSocket de Aura Flow)
stories/        Storybook (Foundations y design system)
tests/          unit (Vitest) · e2e (Playwright)
docs/           arquitectura, design system, motion, TV, gamificación, roadmap
```

## Aura Flow

Juego cooperativo de dibujo y adivinanza: la TV es la pizarra y los celulares, los controles.
Vive en `lib/games/aura-flow/` (lógica compartida) y `services/realtime/` (servicio WebSocket).
Ver [docs/AURA_FLOW.md](docs/AURA_FLOW.md).

**Demo en GitHub Pages.** Cada push a `main` publica una demo estática con el workflow
`Pages`. No hay servidor de salas: la TV hospeda la partida y los "celulares" se abren como
ventanas del mismo navegador. Para jugar con celulares reales hace falta el servicio realtime
(`pnpm dev:all`).

## Tokens de diseño

La fuente de verdad es el bloque `@theme` de [`app/globals.css`](app/globals.css). `lib/design/tokens.ts` y `lib/motion/tokens.ts` los reflejan para uso en JS, y `tests/unit/tokens-sync.test.ts` falla si dejan de coincidir.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/), verificados por commitlint. Antes de cada commit se formatea y lintea lo modificado (Husky + lint-staged).

## Licencia

A definir. Mientras tanto el paquete es `UNLICENSED`.
