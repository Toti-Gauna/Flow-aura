# tests/e2e

Tests end-to-end con Playwright (mobile, desktop y TV).

- `mobile-*`, `desktop-*` y `tv-*` corren solo en su proyecto; el resto, en los tres.
- `aura-flow-*` va en `multi-device` (cada test abre sus contextos de TV y celulares).
- `aura-flow-performance` va en `performance`, que depende de todos los demás: mide fps
  reales y necesita la máquina libre.
