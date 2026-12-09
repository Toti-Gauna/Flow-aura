# tests/e2e

Tests end-to-end con Playwright (mobile, desktop y TV).

- `mobile-*`, `desktop-*` y `tv-*` corren solo en su proyecto; el resto, en los tres.
- `aura-flow-*` va en `multi-device` (cada test abre sus contextos de TV y celulares).
- `aura-flow-performance` va en `performance`, que depende de todos los demás: mide fps
  reales y necesita la máquina libre.
- `*-accounts` (fase 9) corren contra `next dev` sin base de datos: las cuentas viven en el
  navegador (backend `device`), y en `tv-accounts` la TV y el celular son dos pestañas del mismo
  contexto. Cada test crea su cuenta con un email único (`accounts-helpers.ts`). La API con
  Postgres se prueba aparte con `pnpm test:db` (`tests/db/`).
