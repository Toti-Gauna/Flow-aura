# Arquitectura

Esqueleto de la Fase 1; se completa a medida que avanzan las fases.

## Principios

- **Server Components por defecto.** `"use client"` solo donde haya interacción, motion o WebGL.
- **Cache Components activado** (`cacheComponents` + `partialPrefetching` en `next.config.ts`): los datos son dinámicos por defecto y se cachea de forma explícita con `use cache`.
- **Plataforma desacoplada.** Ningún componente conoce el dispositivo: leen `useDeviceTier()` (`tv | mobile | desktop`) y `useCapability()` (`ultra | high | balanced | lite`) de `lib/device`. En la Fase 1 son stubs.
- **3D con fallback.** Toda escena WebGL se carga con `dynamic(..., { ssr: false })` y tiene un equivalente 2D con el mismo layout.
- **Contenido desacoplado.** Un `ContentProvider` (mock local o TMDB) aísla el origen de datos (Fase 3).

## Entorno

`lib/env.ts` valida las variables con zod. Todas son opcionales en la Fase 1.

## Notas de tooling

- ESLint está fijado en la 9.x: `eslint-plugin-import` (incluido en `eslint-config-next`) todavía no es compatible con ESLint 10.
- Storybook usa `@tailwindcss/vite` (en `.storybook/main.ts`) porque Next procesa Tailwind con su propio loader.
