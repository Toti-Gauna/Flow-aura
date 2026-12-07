# Arquitectura

Esqueleto de la Fase 1; se completa a medida que avanzan las fases.

## Principios

- **Server Components por defecto.** `"use client"` solo donde haya interacción, motion o WebGL.
- **Cache Components activado** (`cacheComponents` + `partialPrefetching` en `next.config.ts`): los datos son dinámicos por defecto y se cachea de forma explícita con `use cache`.
- **Plataforma desacoplada.** Ningún componente conoce el dispositivo: leen `useDeviceTier()` (`tv | mobile | desktop`) y `useCapability()` (`ultra | high | balanced | lite`) de `lib/device`. En la Fase 1 son stubs.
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
lib/gamification       definiciones de logros, misiones y pase (datos del seed)
```

`lib/aura/index.ts` no exporta `server.ts`: así ningún import del cliente arrastra sharp.

## Entorno

`lib/env.ts` valida las variables con zod. Todas son opcionales: sin ninguna, `pnpm dev` usa el catálogo mock y no necesita base de datos. `DATABASE_URL` hace falta para migrar, sembrar y (desde la fase 9) para cuentas y progreso.

## Notas de tooling

- ESLint está fijado en la 9.x: `eslint-plugin-import` (incluido en `eslint-config-next`) todavía no es compatible con ESLint 10.
- Prisma 7 no lee `.env` por su cuenta: `prisma.config.ts` carga `.env.local` y `.env` con `process.loadEnvFile`.
- `sharp` corre con sus binarios precompilados (`@img/sharp-*`); por eso figura en `ignoredBuiltDependencies`.
- Storybook usa `@tailwindcss/vite` (en `.storybook/main.ts`) porque Next procesa Tailwind con su propio loader.
