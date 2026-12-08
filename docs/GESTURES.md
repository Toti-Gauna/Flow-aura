# Control por gestos

La app se puede recorrer con las manos frente a la cámara: mover el foco en las cuatro
direcciones, elegir, volver y cambiar de sección. Funciona en desktop, mobile y TV (si el
navegador del televisor tiene cámara), y no reemplaza a ningún otro control: el mouse, el
tacto, el teclado y el control remoto siguen andando igual.

## Cómo se usa

El botón flotante **Gestos** (abajo a la derecha) pide permiso para la cámara y abre un panel
con la imagen espejada, el esqueleto de cada mano, la pose que se reconoce y el último gesto.
`?gestures=1` en la URL lo enciende al cargar (útil para demos y pruebas).

| Gesto                                     | Acción                                                   |
| ----------------------------------------- | -------------------------------------------------------- |
| Mano abierta que se desliza rápido        | Mueve el foco: izquierda, derecha, arriba o abajo        |
| Pinza (pulgar con índice)                 | Elige lo que tiene foco (como un clic o OK)              |
| Puño sostenido ~0,5 s                     | Volver (cierra el diálogo abierto o vuelve una pantalla) |
| Dos manos abiertas que se deslizan juntas | Sección siguiente o anterior (Inicio, En vivo, Buscar…)  |

Con dos manos en cuadro, el panel dibuja el "marco" entre pulgares e índices con la imagen
invertida y teñida con los colores de marca.

## Cómo está hecho

```
lib/gestures            lógica pura, probada con puntos sintéticos
  ├─ pose.ts              puntos de la mano (21), conexiones del esqueleto y classifyPose():
  │                       abierta, pinza, puño, señalar o ninguna, relativo al tamaño de la mano
  ├─ tracker.ts           GestureTracker: cuadros de manos → move / select / back / section
  ├─ spatial.ts           pickInDirection(): el vecino más cercano en una dirección (cajas DOM)
  └─ store.ts             modo encendido o apagado (data-gestures en <html>)
components/gestures     cámara, modelo y UI
  ├─ hand-camera.ts       getUserMedia + MediaPipe Hand Landmarker (VIDEO, 2 manos, GPU → CPU)
  ├─ gesture-actions.ts   mover el foco, elegir y volver sobre el DOM real
  ├─ hand-overlay.ts      dibujo del esqueleto y del marco sobre el video
  └─ gesture-control.tsx  botón, panel, avisos y el ciclo de cuadros (requestAnimationFrame)
```

- **Runtime y modelo:** `@mediapipe/tasks-vision` (WASM con SIMD: Chrome, Edge, Firefox y
  Safari 16.4 o más). El WASM (~15 MB) se sirve desde el propio sitio
  (`public/mediapipe/wasm`, fuera de git): lo copia `scripts/copy-mediapipe.mjs` al instalar y
  antes de `build` y `build:pages`, y el workflow de Pages falla si no quedó en `out/`. Si el
  sitio no lo tiene, se usa jsDelivr con la misma versión (`MEDIAPIPE_VERSION`, verificada
  contra `package.json` en los tests). El modelo `hand_landmarker.task` (float16, ~7,8 MB) se
  baja una vez de `storage.googleapis.com` y el panel muestra el avance. Nada de la cámara
  sale del navegador.
- **GPU y CPU:** se prueba primero la GPU y después la CPU; cada intento tiene 15 s
  para arrancar. Si la GPU falla en plena detección (pasa en algunos Safari), se cambia a CPU sin
  cortar.
- **Deslizamientos:** cuentan si el centro de la palma recorre al menos el 14 % de la imagen
  en menos de 320 ms. Después hay una pausa de 380 ms y, durante 700 ms, se ignora el sentido
  contrario (la mano que vuelve a su lugar no deshace el movimiento). Las poses necesitan
  3 cuadros seguidos para tomarse como estables.
- **Foco:** en TV se usa la navegación espacial de Norigin (`navigateByDirection`), así el
  gesto mueve el mismo foco que el control remoto. En desktop y mobile, `pickInDirection()`
  busca entre los elementos enfocables visibles (dentro del diálogo, si hay uno abierto) y
  marca el elegido con `data-gesture-focus` (contorno teal con brillo).
- **Errores:** sin permiso, sin cámara o sin modelo, un aviso lo explica y el botón vuelve a
  su estado inicial. La causa queda en la consola (`Gestos: …`).

## Pruebas

- Unitarias: `tests/unit/gestures/gestures.test.ts` (poses, deslizamientos, pausa y sentido
  contrario, puño sostenido, dos manos, vecino espacial).
- Manual con cámara falsa: Chromium reproduce un archivo `.y4m` como si fuera la cámara. Con
  un clip de manos (por ejemplo, armado con `ffmpeg` desde fotos) se ven el esqueleto, la
  pose y los gestos en `/home/?gestures=1`:

  ```sh
  chromium --use-fake-device-for-media-stream --use-fake-ui-for-media-stream \
    --use-file-for-fake-video-capture=manos.y4m
  ```
