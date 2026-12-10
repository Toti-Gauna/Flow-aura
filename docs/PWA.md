# PWA y modo sin conexión

Aura se instala como app (escritorio y celular) y sigue mostrando lo que ya se abrió cuando se
corta la conexión.

## Piezas

| Pieza                                      | Qué hace                                                                    |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| `lib/pwa/manifest.ts`                      | Manifest: nombre, colores, íconos (incluido el maskable) y accesos directos |
| `app/manifest.webmanifest/route.server.ts` | Lo sirve en el build con servidor                                           |
| `app/manifest.webmanifest/route.static.ts` | Lo genera en el sitio estático (`dynamic = "force-static"`)                 |
| `public/sw.js`                             | Service worker, en JavaScript plano (corre en las TV con Chromium 94)       |
| `components/pwa/pwa-root.tsx`              | Registro del worker, aviso sin conexión, actualizar e instalar              |
| `app/[lang]/(marketing)/offline/page.tsx`  | Página "Sin conexión" de cada idioma                                        |
| `scripts/pwa-icons.ts` (`pnpm pwa:icons`)  | Genera los íconos PNG desde el logo                                         |

El manifest es un route handler (no `app/manifest.ts`) porque el export estático exige
`dynamic = "force-static"` y Cache Components no lo admite: cada build toma su archivo por la
extensión (`.server.ts` con servidor, `.static.ts` en el sitio estático; ver
`next.config.ts`). El `<link rel="manifest">` lo pone el layout (`MANIFEST_URL`).

## Estrategia de cache

- **Páginas** (navegación y datos RSC): primero la red. Cada respuesta buena se guarda en
  `aura-pages` (hasta 80 entradas, las más viejas se van). Sin red, la última copia guardada;
  si la página nunca se abrió, la página "Sin conexión" del idioma (precargada al instalar).
- **Archivos que no cambian** (`_next/static` con hash, fuentes, arte local en `content/`,
  íconos): primero la cache (`aura-assets`, hasta 400).
- **Directo a la red**: la API, otros orígenes (pósters de TMDB, videos), pedidos por rangos
  y todo lo que no es GET.

La página "Sin conexión" puede llegar sin su JavaScript (el worker la sirve en cualquier ruta
que no estaba guardada), así que "Reintentar" es un link a la misma dirección y funciona igual.

## Versiones y actualización

La URL del registro lleva la versión del deploy: `sw.js?v=<commit>&s=<1 si las rutas terminan
en "/">` (`NEXT_PUBLIC_APP_VERSION` en `next.config.ts`: el commit en CI, la hora del build en
local). Cada deploy registra otra URL, el navegador instala el worker nuevo y lo deja
esperando; la app muestra "Hay una versión nueva de Aura" con **Actualizar** (le pide al
worker `SKIP_WAITING` y recarga cuando toma el control) o **Ahora no**. Nada cambia solo en
medio de una película. Al activarse, el worker borra la cache de la versión anterior.

En desarrollo el worker no se registra (los archivos cambian todo el tiempo).

## Instalar

Donde el navegador ofrece instalar (`beforeinstallprompt`), la app muestra una invitación
discreta abajo a la izquierda. "Ahora no" la guarda en `aura:pwa:install-dismissed` y no
vuelve. En la TV nunca aparece.

## Sin conexión

Mientras el navegador está offline, un aviso (`role="status"`) dice que se ve lo guardado en
el dispositivo. Mi Lista, el progreso, la gamificación y los perfiles demo viven en el
dispositivo y funcionan igual; las cuentas con servidor sincronizan al volver la red.

## Pruebas

- `pnpm e2e:pwa` (`playwright.pwa.config.ts`, `tests/pwa`): sirve `out/` con el mismo base
  path que GitHub Pages (`scripts/serve-out.mjs`) y prueba el worker de producción: lo
  abierto se sigue viendo sin red (también navegando dentro de la app), lo no abierto muestra
  "Sin conexión" en su idioma, "Reintentar" vuelve a la pantalla, una versión nueva ofrece
  actualizar y la invitación a instalar se puede rechazar. Corre en el workflow de Pages
  después del build.
- `tests/e2e/desktop-pwa.spec.ts`: manifest e íconos en el servidor de desarrollo.
- `tests/unit/pwa`: URL del worker y manifest.
