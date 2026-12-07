# TV (10-foot UI)

La TV es una plataforma de primera clase: misma app, mismo código, otro layout y navegación por foco con el control remoto. El empaquetado (Android TV con Capacitor, Tizen, webOS) llega en la fase 12.

## Base

- Resolución base 1920×1080 con `font-size: 150%` en `html[data-device="tv"]`: todo lo que usa `rem` escala para leerse a 3 metros. En 4K el navegador de la TV escala el viewport.
- Área segura de overscan del 5 % (`--safe-x: 5vw`, `--safe-y: 5vh`). `OverscanSafeArea` (en `components/tv`) aplica ese padding; el `AppShell` ya lo respeta.
- Sin hover, sin tooltips y sin scroll libre: el scroll lo mueve el foco.
- Soporte: televisores con un motor Chromium moderno (Tizen 6.5+, webOS 22+, Android TV / Google TV con WebView actual). Next 16 compila para navegadores modernos; los modelos más viejos quedan fuera.

## Detección de plataforma y capacidad

Un script inline en `<head>` (`deviceBootScript()` en `lib/device/boot.ts`) decide antes del primer pintado y publica dos atributos en `<html>`:

- `data-device`: `tv | mobile | desktop`, por user agent (Tizen, webOS, Android TV, Fire TV, Chromecast, HbbTV, etc.), puntero grueso sin hover y `maxTouchPoints` (iPad con UA de Mac).
- `data-capability`: `ultra | high | balanced | lite`, con núcleos, `deviceMemory`, `saveData`, `prefers-reduced-motion`, la GPU (`WEBGL_debug_renderer_info`) y un benchmark de cuadros de 500 ms.

La GPU y el benchmark se miden una sola vez por user agent, con la pestaña visible y cuando el navegador está ocioso (`probeCapability`); el resultado queda en `localStorage` y el script lo usa en las cargas siguientes. Un renderizador por software (SwiftShader, llvmpipe) da `lite`: por eso Chromium headless arranca en `lite`.

Las variantes de Tailwind `tv:`, `mobile:`, `desktop:` y `lite:` salen de esos atributos, así que el layout correcto llega con el HTML (sin saltos ni dependencia de la hidratación). En React se leen con `useDeviceTier()`, `useCapability()` y `useCapabilityFeatures()` de `lib/device`.

| Capacidad | WebGL         | Post-proceso             | Vidrio   | Trailers             | Partículas |
| --------- | ------------- | ------------------------ | -------- | -------------------- | ---------- |
| ultra     | todo          | bloom, aberración, grano | completo | autoplay             | 5000       |
| high      | todo          | bloom                    | completo | autoplay             | 2000       |
| balanced  | escenas clave | ninguno                  | reducido | tras foco prolongado | 500        |
| lite      | no            | ninguno                  | no       | nunca                | 0          |

### Regulador de FPS

`useFpsGovernor()` mide los cuadros mientras hay una escena animada: con menos de 45 fps sostenidos durante 2 s baja un tier (`downgradeCapability()`). Una capacidad forzada no se degrada.

### Forzar plataforma o capacidad

- `?device=tv` (o `mobile`, `desktop`) fuerza la plataforma y queda guardada; `?device=auto` vuelve a la detección.
- `?tier=lite` (o cualquier tier) fuerza la capacidad solo para esa carga.
- `setDeviceOverride()` y `setCapabilityOverride()` (de `lib/device`) son la API para la pantalla de Ajustes.

## Navegación espacial

Usa [`@noriginmedia/norigin-spatial-navigation`](https://github.com/NoriginMedia/Norigin-Spatial-Navigation). Las piezas están en `components/tv`:

- `FocusRoot`: activa los listeners de teclado solo en TV, registra las teclas del control en Tizen y maneja Back.
- `FocusableRail`: cada rail es un contenedor de foco que recuerda su último hijo enfocado. Al entrar o salir del rail, el foco vuelve al mismo póster.
- `useTvFocusable` / `FocusableLink`: cualquier elemento navegable. Enter hace click (links y botones funcionan igual que con mouse). Fuera de TV no participan y el elemento sigue andando con mouse, touch y Tab.
- `OverscanSafeArea`: padding del área segura.

Comportamiento:

- El scroll sigue al foco: el póster enfocado se ancla cerca del borde izquierdo del rail (tercio izquierdo) y la fila se ubica en la parte alta de la pantalla. Con movimiento reducido, sin animación.
- La transición de foco (escala, glow y borde con el color del aura del título) dura 160 ms (`--duration-fast`).
- Menú lateral: colapsado en íconos; se expande cuando recibe el foco (← desde el contenido) y entra por la sección activa. → vuelve al último póster enfocado de la pantalla.
- Cada pantalla recuerda su último foco de contenido mientras dura la sesión (`focus-memory.ts`): Back desde una ficha deja el foco en el póster de origen.

### Teclas

| Acción       | Teclas                                                                         |
| ------------ | ------------------------------------------------------------------------------ |
| Mover foco   | Flechas                                                                        |
| OK           | Enter                                                                          |
| Back         | `Backspace`, `Escape`, `GoBack`, `BrowserBack`, `10009` (Tizen), `461` (webOS) |
| Play / Pausa | `MediaPlayPause`, `MediaPlay`, `MediaPause`, `10252`, `415`, `19`              |
| Stop, FF, RW | `MediaStop`, `MediaFastForward`, `MediaRewind`, `413`, `417`, `412`            |
| Canal +/-    | `ChannelUp/Down`, `PageUp/Down`, `427`/`428`                                   |
| Colores      | `ColorF0Red`…`ColorF3Blue`, `403`–`406`                                        |

`remoteAction(event)` (en `lib/device/keys.ts`) traduce un `KeyboardEvent` a una acción. Las teclas de medios, canal y colores se usan desde el player (fase 7).

### Back

1. En un campo de texto, `Backspace` borra (no navega). Con un diálogo abierto, Back lo maneja el diálogo (lo cierra).
2. En una pantalla que no es sección (una ficha): vuelve a la anterior.
3. En una sección con el foco en el contenido: lleva el foco al menú.
4. Con el foco en el menú: vuelve a Inicio. En Inicio no hace nada (salir de la app es parte del empaquetado, fase 12).

## Tests

- Unitarios: detección con user agents reales, script de arranque, teclas, probe, scroll y memoria de foco (`tests/unit/device`, `tests/unit/tv`).
- e2e: el proyecto `tv` de Playwright corre en 1920×1080, sin touch, con user agent de Tizen y solo teclado (`tests/e2e/tv-navigation.spec.ts`).
