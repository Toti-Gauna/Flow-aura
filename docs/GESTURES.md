# Control por gestos

La app se puede recorrer con las manos frente a la cámara: mover el foco en las cuatro
direcciones, elegir, volver y cambiar de sección. Funciona en desktop, mobile y TV (si el
navegador del televisor tiene cámara), y no reemplaza a ningún otro control: el mouse, el
tacto, el teclado y el control remoto siguen andando igual.

## Cómo se usa

El botón flotante **Gestos** (abajo a la derecha) pide permiso para la cámara y abre un panel
con el esqueleto de cada mano dibujado (espejado, sobre una grilla), la pose que se reconoce y
el último gesto. **La imagen de la cámara no se muestra nunca**: ni en el panel ni en el
tutorial aparece una persona, solo dibujos. `?gestures=1` en la URL lo enciende al cargar
(útil para demos y pruebas).

| Gesto                                                  | Acción                                                   |
| ------------------------------------------------------ | -------------------------------------------------------- |
| Mano abierta, índice o mano relajada que se desliza    | Mueve el foco: izquierda, derecha, arriba o abajo        |
| Pinza (pulgar con índice)                              | Elige lo que tiene foco (como un clic o OK)              |
| Puño cerrado y quieto 1 s (con un anillo que se llena) | Volver (cierra el diálogo abierto o vuelve una pantalla) |
| Dos manos abiertas que se deslizan juntas              | Sección siguiente o anterior (Inicio, En vivo, Buscar…)  |

Cerrar la mano al pasar no vuelve: el puño tiene que quedarse quieto un segundo, y el panel
muestra el anillo de "Volver" llenándose (abrir la mano lo cancela).

## Tutorial y calibración

Todas las instrucciones son **a pantalla completa**. La primera vez que se prenden los gestos
aparece el tutorial (después, desde **Instrucciones y calibración** en el panel). Son 8 pasos,
cada uno con una mano dibujada en SVG haciendo el gesto de punta a punta de la pantalla (cruza
de izquierda a derecha con su estela, sube, baja, hace la pinza con una onda en los dedos o
cierra el puño dentro del anillo), el título y la explicación en grande y lo que se está
reconociendo ("Te veo: índice"). La mano de quien usa la app también es un dibujo: una mano
gris con la etiqueta **Vos** que sigue a la palma por la pantalla, espejada como en un espejo.

1. Mostrar la mano abierta (anillo de avance).
2. a 5. Deslizar a la derecha, a la izquierda, arriba y abajo: se **mide** el recorrido natural
   de la persona en cada eje.
3. Pinza.
4. Puño quieto un segundo (el mismo anillo que en el uso real).
5. Dos manos al costado (opcional).

Cada paso se completa haciendo el gesto de verdad (con una tilde de festejo) o se saltea. El
final es la guía con los cuatro gestos animados (mover, elegir, volver y cambiar de sección).
Los umbrales de deslizamiento quedan en el 55 % del recorrido medido, dentro de límites
(`THRESHOLD_LIMITS`), y se guardan en el dispositivo (`flow-aura:gestures:calibration`). Si se
cierra a mitad de camino, se guarda lo medido hasta ahí y el resto queda por defecto.

Es un diálogo modal (`aria-modal`): la página de atrás no se mueve, Escape o Back lo cierran
y en TV el foco del control remoto queda encerrado en sus botones (Saltear y Cerrar) y vuelve
adonde estaba al salir.

Con dos manos en cuadro, el panel dibuja el "marco" entre pulgares e índices relleno con el
degradé de marca, que gira.

## Cómo está hecho

```
lib/gestures            lógica pura, probada con puntos sintéticos
  ├─ pose.ts              puntos de la mano (21), conexiones del esqueleto y classifyPose():
  │                       abierta, pinza, puño, señalar o ninguna, relativo al tamaño de la mano
  ├─ tracker.ts           GestureTracker: cuadros de manos → move / select / back / section,
  │                       umbrales por eje y avance del puño; toCameraSpace() y PoseFilter
  ├─ calibration.ts       CalibrationSession (los 8 pasos), SwipeMeter y thresholdsFrom()
  ├─ spatial.ts           pickInDirection(): el vecino más cercano en una dirección (cajas DOM)
  └─ store.ts             modo encendido o apagado (data-gestures en <html>) y la calibración
components/gestures     cámara, modelo y UI
  ├─ hand-camera.ts       getUserMedia + MediaPipe Hand Landmarker (VIDEO, 2 manos, GPU → CPU)
  ├─ gesture-actions.ts   mover el foco, elegir y volver sobre el DOM real
  ├─ hand-overlay.ts      dibujo del esqueleto y del marco del panel (sin la imagen de la cámara)
  ├─ hand-art.tsx         manos en SVG (abierta, índice, pinza, puño) y GestureDemo, la
  │                       demostración de cada gesto, en porcentajes (sirve en cualquier tamaño)
  ├─ gesture-tutorial.tsx el tutorial a pantalla completa, la mano "Vos" y la guía final
  └─ gesture-control.tsx  botón, panel, avisos y el ciclo de cuadros (requestAnimationFrame)
```

- **Runtime y modelo:** `@mediapipe/tasks-vision` (WASM con SIMD: Chrome, Edge, Firefox y
  Safari 16.4 o más). El WASM (~15 MB) se sirve desde el propio sitio
  (`public/mediapipe/wasm`, fuera de git): lo copia `scripts/copy-mediapipe.mjs` al instalar y
  antes de `build` y `build:pages`, y el workflow de Pages falla si no quedó en `out/`. Si el
  sitio no lo tiene, se usa jsDelivr con la misma versión (`MEDIAPIPE_VERSION`, verificada
  contra `package.json` en los tests). El modelo `hand_landmarker.task` (float16, ~7,8 MB) se
  baja una vez de `storage.googleapis.com` y el panel muestra el avance. Nada de la cámara
  sale del navegador, y su imagen tampoco se dibuja en pantalla: el `<video>` alimenta al
  modelo, invisible.
- **GPU y CPU:** se prueba primero la GPU y después la CPU; cada intento tiene 15 s
  para arrancar. Si la GPU falla en plena detección (pasa en algunos Safari), se cambia a CPU sin
  cortar.
- **Deslizamientos:** las distancias se miden en unidades del lado corto de la imagen
  (`toCameraSpace`): con la cámara vertical del celular, el mismo movimiento físico recorre una
  fracción menor de la altura, y sin esta corrección subir y bajar costaba mucho más. Por
  defecto alcanza con un 11 % al costado y un 6,5 % arriba o abajo (o lo que diga la
  calibración), en menos de 360 ms, y un eje tiene que dominar al otro (1,25 veces, cada uno
  relativo a su umbral). Mueven la mano abierta, el índice o la mano relajada; la pinza y el
  puño no. Después hay una pausa de 380 ms y, durante 700 ms, se ignora el sentido contrario
  (la mano que vuelve a su lugar no deshace el movimiento). Las poses necesitan 3 cuadros
  seguidos para tomarse como estables.
- **Volver:** el puño tiene que sostenerse 1 s sin moverse más de 0,05 (si se mueve, la cuenta
  arranca de nuevo); el avance (`state.hold`) se ve en el panel.
- **Foco:** en TV se usa la navegación espacial de Norigin (`navigateByDirection`), así el
  gesto mueve el mismo foco que el control remoto. En desktop y mobile, `pickInDirection()`
  busca entre los elementos enfocables visibles (dentro del diálogo, si hay uno abierto) y
  marca el elegido con `data-gesture-focus` (contorno teal con brillo).
- **Errores:** sin permiso, sin cámara o sin modelo, un aviso lo explica y el botón vuelve a
  su estado inicial. La causa queda en la consola (`Gestos: …`).

## Pruebas

- Unitarias: `tests/unit/gestures/gestures.test.ts` (poses, deslizamientos con mano abierta e
  índice, umbrales por eje, corrección de la cámara vertical, pausa y sentido contrario, puño
  quieto y puño que se mueve, dos manos, calibración paso a paso y vecino espacial).
- Manual con cámara falsa: Chromium reproduce un archivo `.y4m` como si fuera la cámara. Con
  un clip de manos (por ejemplo, armado con `ffmpeg` desde fotos) se ven el esqueleto, la
  pose y los gestos en `/home/?gestures=1`:

  ```sh
  chromium --use-fake-device-for-media-stream --use-fake-ui-for-media-stream \
    --use-file-for-fake-video-capture=manos.y4m
  ```
