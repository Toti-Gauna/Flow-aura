# Motion

Tokens en `lib/motion/tokens.ts` (espejo de las variables CSS `--duration-*` y `--ease-*`).

| Duración    | ms  |
| ----------- | --- |
| `instant`   | 80  |
| `fast`      | 160 |
| `base`      | 260 |
| `slow`      | 420 |
| `cinematic` | 900 |
| `reduced`   | 120 |

Easings: `standard [0.2, 0, 0, 1]`, `emphasized [0.05, 0.7, 0.1, 1]`, `exit [0.3, 0, 1, 1]`, `spring [0.34, 1.36, 0.64, 1]` (resorte suave en CSS, `ease-(--ease-spring)`: hover, foco y press de los controles).
Springs: `snappy` (520/38), `smooth` (260/30), `bouncy` (400/18, solo gamificación).

Entrada estándar (`enter`): desplazamiento de 8 px y blur de 6 px → nítido. Stagger: 40–60 ms.

## Presets y primitivas

Los presets son funciones puras de `reduce` en `lib/motion/presets.ts`; con movimiento reducido todas devuelven un fade lineal de 120 ms.

| Preset                       | Uso                                                             |
| ---------------------------- | --------------------------------------------------------------- |
| `enterVariants(reduce, opt)` | Entrada estándar (eje, offset y retardo configurables).         |
| `staggerVariants(reduce, g)` | Contenedor que escalona a sus hijos (`delayChildren: stagger`). |
| `surfaceVariants(reduce)`    | Superficies flotantes (dialog): escala 0.96 + blur.             |
| `scrimVariants(reduce)`      | Velo detrás de overlays: siempre fade.                          |
| `layoutTransition(reduce)`   | Indicadores con `layoutId`: spring `snappy`, o salto si reduce. |

Componentes en `components/motion`:

- `<MotionProvider reducedMotion>`: `MotionConfig` con la transición por defecto de los tokens. `"user"` respeta el sistema; `"always"`/`"never"` lo fuerzan (Storybook, tests).
- `<Enter trigger="mount" | "inView">`: entrada estándar.
- `<Stagger gap>` + `<StaggerItem>`: coreografía de filas y grillas.
- `usePrefersReducedMotion()`: combina la preferencia del sistema con la que fuerce el provider.

Los overlays de Radix que animan por `data-state` (tooltip, toast) usan keyframes CSS (`animate-ui-*` en `globals.css`): Radix espera el `animationend` antes de desmontar. Dialog y Sheet usan motion con `forceMount` + `AnimatePresence`.

## Principios

- Todo entra con opacidad + desplazamiento corto + leve blur→nítido; nada aparece de golpe.
- Coreografía con stagger de 40–60 ms.
- Los elementos compartidos entre pantallas usan `layoutId` (póster → hero de detalle → player).
- Cada animación orienta, da feedback o deleita; si no cumple ninguna, se elimina.
- `prefers-reduced-motion`: desplazamientos reemplazados por fades de 120 ms, sin parallax, partículas ni autoplay.

## Fluidez

- Se anima solo `transform`, `opacity` y color (más los anillos, que son `box-shadow` sin desenfoque). Nada de `width`, `height`, `top`/`left` ni márgenes: no hay reflow por cuadro.
- Hover, foco y press de los controles (`pressable` en `components/ui/button.tsx`) usan `--ease-spring` en 160 ms; el press baja a escala 0.96 en 80 ms. Los indicadores compartidos (`layoutId`) usan el spring `snappy`; diálogos y sheets, `surfaceVariants` y el spring `smooth`.
- En `lite` (TVs de gama baja) no hay blur, barridos de luz ni transiciones de pantalla.

### Transiciones entre pantallas

`<RouteTransition>` (`components/motion/route-transition.tsx`) usa `<ViewTransition>` de React, que Next 16 activa en cada navegación sin configuración (`node_modules/next/dist/docs/app/guides/view-transitions.md`). Envuelve el contenido de los layouts `(shell)`, `(auth)` y `(marketing)`: la pantalla anterior se funde (160 ms) y la nueva entra subiendo 10 px (420 ms, `emphasized`); la navegación del shell queda afuera del recorte y no se mueve.

- `Link` y `useRouter` de `@/components/i18n/*` marcan cada navegación con el tipo `route` (`transitionTypes`); las actualizaciones que no son una navegación (Suspense, `router.refresh()`) no animan. Atrás y adelante del navegador tampoco (así lo define Next).
- Con `prefers-reduced-motion`, un fundido de 120 ms. En `lite` y en TV no se pide la transición. Sin soporte del navegador, la navegación funciona igual, sin animar.
- El CSS está en `globals.css` (`::view-transition-old(.route)` / `::view-transition-new(.route)`).

## Intro de marca

`components/brand/aura-intro.tsx`, montada en el layout raíz: es la pantalla de carga y aparece en **cada carga completa** de la página (también al recargar), sobre cualquier pantalla.

| Versión | Cuándo                               | Duración |
| ------- | ------------------------------------ | -------- |
| `full`  | Primera carga de la sesión           | ~2,4 s   |
| `short` | Cargas y recargas siguientes         | ~1,1 s   |
| `still` | Con `prefers-reduced-motion`         | ~1 s     |
| `skip`  | Tests, `?intro=0`, `flow-aura:intro` | no corre |

1. "flow" se escribe trazo por trazo (`pathLength`); el anillo de "aura" se cierra y sus letras se escriben con el degradé de marca.
2. El play entra con un spring y un barrido de luz enmascarado recorre el wordmark.
3. Salida: fundido y una leve escala hacia la app.

La versión corta es la misma coreografía comprimida; con movimiento reducido el logo aparece quieto y se funde. Detrás hay degradés radiales (sin blur ni sombras). En equipos con WebGL, la versión completa suma las partículas 3D de `components/three/intro-particles`.

- **Scroll bloqueado:** mientras está visible, `html[data-intro="play"]` tiene `overflow: hidden` y `scrollbar-gutter: stable`: la página de atrás no se scrollea y, como el lugar de la barra queda reservado, nada se corre al soltarlo. En una página corta (sin barra) esa reserva se quita cuando la capa todavía tapa todo.
- **Saltar:** cualquier tecla, toque o el botón "Saltar intro" (salida de 250 ms como mucho). La tecla no llega a la app.
- **Decisión:** la toma el script de arranque (`lib/brand/intro.ts`) antes del primer pintado y la publica en `<html>` (`data-intro`, `data-intro-kind`). `sessionStorage` `flow-aura:intro = "1"` marca que ya se vio completa en la sesión. `?intro=1` fuerza la completa y `?intro=0` la saltea.
- **Tests:** no corre en navegadores automatizados (`navigator.webdriver`) ni si `localStorage` tiene `flow-aura:intro = "off"` (para capturas o herramientas que no son webdriver). Si la capa no llega a montarse, a los 8 s el script destraba la página.
- **Sonido:** la versión completa dispara la firma `intro` (solo suena si el navegador ya permite audio).

## Sonidos de la interfaz

`lib/sound` sintetiza todos los sonidos con WebAudio (osciladores y ruido filtrado; **no hay archivos de audio**) y `components/sound` los cablea.

```ts
import { playSound } from "@/lib/sound";

playSound("coin"); // devuelve si sonó
```

| Nombre    | Cuándo                                              |
| --------- | --------------------------------------------------- |
| `tick`    | El foco se mueve (teclado o control remoto)         |
| `select`  | Se activa un control (botón, link, pestaña, switch) |
| `back`    | Escape / Back                                       |
| `open`    | Se abre un diálogo o un sheet                       |
| `close`   | Se cierra                                           |
| `success` | Toast `success`; logros, guardados                  |
| `error`   | Toast `danger`                                      |
| `coin`    | Puntos, XP, monedas (juegos)                        |
| `whoosh`  | Barridos grandes (cartas, cambios de pantalla)      |
| `intro`   | Firma de la intro de marca                          |

- **Cableado central:** `<SoundProvider>` (layout raíz) escucha en `window`: el primer gesto habilita el audio (política de autoplay; antes de eso `playSound` no hace nada), `focusin` después de una flecha o Tab suena `tick`, un click sobre un control suena `select` y Escape/Back, `back`. `Dialog` (y por lo tanto `Sheet`) suenan `open`/`close` y los toasts, `success`/`error`. No hace falta llamar a `playSound` en cada botón.
- **Por elemento:** `data-sound="coin"` (cualquier nombre) cambia el sonido de un control y de lo que tenga adentro; `data-sound="off"` lo calla.
- **Preferencia:** encendido por defecto a volumen bajo (0.22). `SoundToggle` (en "Mi cuenta" y en las pantallas de ingreso) lo silencia y lo guarda en `localStorage` `flow-aura:sound` (`off` / `on`). `useSound()` da `{ muted, setMuted, toggle, play }`.
- **Video:** con un video sonando (no silenciado), solo pasan `tick`, `select` y `back` (los controles del player) a la mitad de volumen; el resto se calla (`mediaGate`).
- **Movimiento reducido no silencia:** son preferencias distintas.
- El mismo sonido no se repite pegado (45 ms para `tick`): mantener una flecha no ametralla.
- Tests: `tests/unit/sound/engine.test.ts`, con un `AudioContext` de mentira.

El hero muestra el logo del título (TMDB) con un barrido de recorte + blur en lugar del texto,
y el fondo deriva lentamente (`animate-hero-drift`, solo sin movimiento reducido).
