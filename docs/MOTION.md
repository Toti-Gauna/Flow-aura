# Motion

Tokens en `lib/motion/tokens.ts` (espejo de las variables CSS `--duration-*` y `--ease-*`).

| Duración    | ms  |
| ----------- | --- |
| `instant`   | 80  |
| `fast`      | 160 |
| `base`      | 260 |
| `slow`      | 420 |
| `cinematic` | 900 |

Easings: `standard [0.2, 0, 0, 1]`, `emphasized [0.05, 0.7, 0.1, 1]`, `exit [0.3, 0, 1, 1]`.
Springs: `snappy` (520/38), `smooth` (260/30), `bouncy` (400/18, solo gamificación).

## Principios

- Todo entra con opacidad + desplazamiento corto + leve blur→nítido; nada aparece de golpe.
- Coreografía con stagger de 40–60 ms.
- Los elementos compartidos entre pantallas usan `layoutId` (póster → hero de detalle → player).
- Cada animación orienta, da feedback o deleita; si no cumple ninguna, se elimina.
- `prefers-reduced-motion`: desplazamientos reemplazados por fades de 120 ms, sin parallax, partículas ni autoplay.
