# Performance

## Presupuesto de JavaScript

`pnpm budget` (`scripts/js-budget.mjs`) suma, comprimido con gzip, el JavaScript que cada
pantalla baja antes de poder usarse (cada `<script src>` del HTML exportado en `out/`) y falla
si una ruta pasa su tope. Corre en el workflow de Pages después de `pnpm build:pages`. Los
topes son lo medido al cerrar la fase 11 con un margen de ~7 %: frenan regresiones.

| Ruta                      | Medido (gzip) | Tope   |
| ------------------------- | ------------- | ------ |
| `/` (landing)             | 336 KB        | 360 KB |
| `/perfiles/`              | 357 KB        | 385 KB |
| `/home/` y `/en/home/`    | 433 KB        | 465 KB |
| `/title/…/`               | 424 KB        | 455 KB |
| `/search/`                | 412 KB        | 440 KB |
| `/live/`                  | 423 KB        | 455 KB |
| `/my-list/`               | 402 KB        | 430 KB |
| `/aura/`                  | 419 KB        | 450 KB |
| `/watch/…/`               | 387 KB        | 415 KB |
| `/games/aura-flow/board/` | 353 KB        | 380 KB |
| `/offline/`               | 327 KB        | 350 KB |

Lo que pesa en todas: React DOM (~70 KB), Next y su router, `motion` (~35–50 KB según la
pantalla), `zod` (~30 KB: valida lo que se guarda en el dispositivo y lo que llega de la API),
el foco espacial de la TV y la capa de cuentas y gamificación que arranca en el layout. Three.js
(la escena de la landing y los perfiles) y MediaPipe (gestos) se cargan aparte, cuando hacen
falta, y no cuentan en el presupuesto.

Bajar de verdad estos números (la meta original era ~170 KB) pide cambios de fondo que quedan
en el [roadmap](ROADMAP.md#fase-11-para-más-adelante): `LazyMotion` con `m.*` en vez de
`motion.*`, `zod/mini` y diferir lo que el layout arranca para todas las pantallas.

## Ya hecho

- Imágenes con `next/image`, tamaños por breakpoint (`CARD_SIZES`) y placeholder de aura;
  solo el arte visible al entrar se precarga.
- Rails virtualizados, previews y fichas que se precargan con foco o hover sostenido.
- Formateadores de `Intl` creados una vez por idioma (`lib/i18n/format.ts`).
- Tiers de dispositivo (`lite`, `data-capability`): menos blur, sombras y animaciones en
  equipos modestos y TV.
- Three.js y MediaPipe con carga diferida y fallback 2D.
- Service worker: lo ya abierto vuelve de la cache (ver [PWA.md](PWA.md)).
