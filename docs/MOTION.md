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

Easings: `standard [0.2, 0, 0, 1]`, `emphasized [0.05, 0.7, 0.1, 1]`, `exit [0.3, 0, 1, 1]`.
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

## Intro de marca

`components/brand/aura-intro.tsx`, ~3,8 s, una vez por sesión al entrar al shell:

1. Líneas guía y el wireframe del logo se dibujan (`pathLength`) con sus nodos.
2. Los trazos engordan hasta el logo lleno y el play entra con un spring.
3. Un barrido de luz enmascarado recorre el logo, salen partículas del play y aparece
   "streaming" letra por letra.
4. Salida con blur y escala hacia la app.

Cualquier tecla, toque o el botón "Saltar intro" la corta (salida corta de 250 ms). El script
de arranque (`lib/brand/intro.ts`) la omite con movimiento reducido, en navegadores
automatizados y si ya se vio en la sesión; `?intro=1` la fuerza y `?intro=0` la omite. En
`lite` no hay blur ni partículas.

El hero muestra el logo del título (TMDB) con un barrido de recorte + blur en lugar del texto,
y el fondo deriva lentamente (`animate-hero-drift`, solo sin movimiento reducido).
