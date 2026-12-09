# Control por gestos

La app se puede recorrer con las manos frente a la cámara: mover el foco en las cuatro
direcciones, elegir, volver y cambiar de sección. Funciona en desktop, mobile y TV (si el
navegador del televisor tiene cámara), y no reemplaza a ningún otro control: el mouse, el
tacto, el teclado y el control remoto siguen andando igual.

## Cómo se usa

El botón flotante **Gestos** (abajo a la derecha) prende la cámara y el modelo de manos. **La
primera vez** aparece la bienvenida a pantalla completa: la imagen de la cámara con las manos
dibujadas encima ("así te ve la cámara"), para elegir **cómo** usar las manos (foco o puntero)
y **qué** mostrar en el panel (la cámara con la mano o solo el dibujo de la mano), y para
entrar al tutorial. Después, el botón abre el panel con la vista elegida, la pose que se
reconoce y el último gesto. `?gestures=1` en la URL lo enciende al cargar (útil para demos y
pruebas).

La imagen de la cámara se ve **solo** en la bienvenida y en la vista "Cámara + mano" del
panel (y en el sandbox): son de quien está frente a la pantalla, no salen del dispositivo (el
reconocimiento corre en el navegador) y se apagan con el botón. Las instrucciones, los
tutoriales y las demostraciones siguen siendo dibujos: ninguna persona.

### Modo foco (el de siempre)

| Gesto                                                  | Acción                                                         |
| ------------------------------------------------------ | -------------------------------------------------------------- |
| Mano abierta, índice o mano relajada que se desliza    | Mueve el foco a la izquierda o a la derecha (y arriba o abajo) |
| **Inclinar la mano**: bajar las puntas de los dedos    | Baja (y sigue bajando mientras la mano queda inclinada)        |
| **Inclinar la mano**: subir las puntas de los dedos    | Sube                                                           |
| Pinza (pulgar con índice)                              | Elige lo que tiene foco (como un clic o OK)                    |
| Puño cerrado y quieto 1 s (con un anillo que se llena) | Volver (cierra el diálogo abierto o vuelve una pantalla)       |
| Dos manos abiertas que se deslizan juntas              | Sección siguiente o anterior (Inicio, En vivo, Buscar…)        |

Inclinar es lo más cómodo para recorrer filas: con la palma hacia la pantalla, se bajan un
poco las puntas de los dedos (la palma mira al piso) y el foco baja; se suben (la palma mira
al techo) y sube. Si la mano se queda inclinada, repite como una flecha apretada (más rápido
cuanto más inclinada); al volver al medio, frena. Deslizar arriba y abajo sigue andando.

Cerrar la mano al pasar no vuelve: el puño tiene que quedarse quieto un segundo, y el panel
muestra el anillo de "Volver" llenándose (abrir la mano lo cancela).

### Modo puntero

La mano mueve un **puntero** por la pantalla (el punto entre las puntas del pulgar y el
índice, así la pinza no lo corre), la **pinza hace clic** sobre lo que está debajo e
**inclinar la mano desplaza la página**. Alcanza con mover la mano por el centro del cuadro:
esa zona cubre toda la pantalla. El puño quieto sigue volviendo y las dos manos siguen
cambiando de sección. El modo se cambia desde el panel o la bienvenida y queda guardado.

### Sandbox: jugar con las manos

`/gestos` ("Jugá con las manos", también desde el panel) abre cuatro juguetes a pantalla
completa que usan la misma cámara: **Pintar** en el aire con la pinza (aplaudir borra),
reventar **Burbujas** con la punta de los dedos (seguidas suman combo), mover un **Aura** de
partículas (la mano abierta las aparta, la pinza las atrae y las hace girar) y tocar
**Sonido** como un theremin (la altura de la mano cambia la nota, una voz por mano y el puño
calla). Mientras está abierto, las manos no navegan; se sale con el botón, con Escape o
Back, o con el puño quieto un segundo.

## Tutorial y calibración

Todas las instrucciones son **a pantalla completa**. La primera vez que se prenden los gestos
aparece el tutorial (después, desde **Instrucciones y calibración** en el panel). Son 8 pasos,
cada uno con una mano dibujada en SVG haciendo el gesto de punta a punta de la pantalla (cruza
de izquierda a derecha con su estela, sube, baja, hace la pinza con una onda en los dedos o
cierra el puño dentro del anillo), el título y la explicación en grande y lo que se está
reconociendo ("Te veo: índice"). La mano de quien usa la app también es un dibujo: una mano
gris con la etiqueta **Vos** que sigue a la palma por la pantalla, espejada como en un espejo.

1. Mostrar la mano abierta (anillo de avance).
2. y 3. Deslizar a la derecha y a la izquierda: se **mide** el recorrido natural de la
   persona.
3. y 5. Inclinar la mano para bajar y para subir: una mano de costado dibujada gira sobre la
   muñeca junto a una pantalla con una fila marcada que baja o sube, y un medidor muestra la
   inclinación en vivo; se mide cuánto inclina cada persona.
4. Pinza.
5. Puño quieto un segundo (el mismo anillo que en el uso real).
6. Dos manos al costado (opcional).

Cada paso se completa haciendo el gesto de verdad (con una tilde de festejo) o se saltea. El
final es la guía con los cuatro gestos animados (mover, elegir, volver y cambiar de sección).
Los umbrales de deslizamiento quedan en el 55 % del recorrido medido y el de inclinación en el
60 % del ángulo medido, dentro de límites (`THRESHOLD_LIMITS`: de 10 a 30 grados para
inclinar), y se guardan en el dispositivo (`flow-aura:gestures:calibration`). Si se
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
  ├─ tilt.ts              handPitch() (cabeceo de la mano con la profundidad del modelo) y
  │                       TiltDetector: medio aprendido, umbral, repetición mientras se inclina
  ├─ pointer.ts           PointerTracker: punto entre pulgar e índice, región central → pantalla
  │                       y filtro One Euro
  ├─ calibration.ts       CalibrationSession (los 8 pasos), SwipeMeter, TiltMeter y thresholdsFrom()
  ├─ spatial.ts           pickInDirection(): el vecino más cercano en una dirección (cajas DOM)
  └─ store.ts             encendido o apagado (data-gestures en <html>), la calibración y las
                          preferencias (modo foco o puntero, vista del panel, bienvenida vista)
components/gestures     cámara, modelo y UI
  ├─ hand-camera.ts       getUserMedia + MediaPipe Hand Landmarker (VIDEO, 2 manos, GPU → CPU)
  ├─ hand-bus.ts          una sola cámara para todos: el control publica cada cuadro y las
  │                       vistas (bienvenida, panel, sandbox) se suscriben o "toman" las manos
  ├─ camera-view.tsx      la imagen de la cámara espejada con las manos dibujadas encima
  ├─ gesture-welcome.tsx  la bienvenida de la primera vez (cámara, modo y vista)
  ├─ hand-side.tsx        la mano de costado que se inclina (SVG con SMIL, gira en la muñeca)
  ├─ gesture-actions.ts   mover el foco, elegir y volver sobre el DOM real
  ├─ hand-overlay.ts      dibujo del esqueleto y del marco del panel (sin la imagen de la cámara)
  ├─ hand-art.tsx         manos en SVG (abierta, índice, pinza, puño) y GestureDemo, la
  │                       demostración de cada gesto, en porcentajes (sirve en cualquier tamaño)
  ├─ gesture-tutorial.tsx el tutorial a pantalla completa, la mano "Vos" y la guía final
  ├─ gesture-control.tsx  botón, panel, puntero, avisos y el ciclo de cuadros
  └─ sandbox/             los juguetes de /gestos (dibujo, burbujas, partículas y theremin)
```

- **Runtime y modelo:** `@mediapipe/tasks-vision` (WASM con SIMD: Chrome, Edge, Firefox y
  Safari 16.4 o más). El WASM (~15 MB) se sirve desde el propio sitio
  (`public/mediapipe/wasm`, fuera de git): lo copia `scripts/copy-mediapipe.mjs` al instalar y
  antes de `build` y `build:pages`, y el workflow de Pages falla si no quedó en `out/`. Si el
  sitio no lo tiene, se usa jsDelivr con la misma versión (`MEDIAPIPE_VERSION`, verificada
  contra `package.json` en los tests). El modelo `hand_landmarker.task` (float16, ~7,8 MB) se
  baja una vez de `storage.googleapis.com` y el panel muestra el avance. Nada de la cámara
  sale del navegador; su imagen se dibuja solo en la bienvenida, en la vista "Cámara + mano"
  y en el sandbox.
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
- **Inclinar:** el cabeceo se mide de la muñeca a los nudillos con la profundidad (`z`) de los
  puntos 3D del modelo (o de la imagen, si no hay). La posición del medio se aprende en los
  primeros 6 cuadros y se reacomoda despacio cerca del medio (cada persona sostiene la mano a
  su manera). Pasar el umbral (18 grados por defecto, o lo calibrado) dos cuadros seguidos da
  un paso; inclinada, repite a los 520 ms y después cada 300 ms (150 ms si pasa 1,8 veces el
  umbral). Volver por debajo del 55 % del umbral frena.
- **Puntero:** la región central de la imagen (del 20 al 80 % a lo ancho, del 16 al 70 % a lo
  alto) cubre la pantalla; el filtro One Euro evita el temblor quieto y el atraso rápido. La
  pinza dispara un clic real en el elemento de debajo.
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
  quieto y puño que se mueve, dos manos, inclinación y su repetición, puntero, calibración
  paso a paso y vecino espacial) y `sandbox.test.ts` (los juguetes).
- Manual con cámara falsa: Chromium reproduce un archivo `.y4m` como si fuera la cámara. Con
  un clip de manos (por ejemplo, armado con `ffmpeg` desde fotos) se ven el esqueleto, la
  pose y los gestos en `/home/?gestures=1`:

  ```sh
  chromium --use-fake-device-for-media-stream --use-fake-ui-for-media-stream \
    --use-file-for-fake-video-capture=manos.y4m
  ```
