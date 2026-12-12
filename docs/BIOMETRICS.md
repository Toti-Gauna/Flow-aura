# Desbloqueo rápido: reconocimiento facial y contraseña con señas

Un perfil con PIN se puede desbloquear, en un dispositivo donde se lo haya registrado, con
**la cara** (reconocimiento facial con prueba de vida) o con **una contraseña de señas** hechas
con la mano. Es un atajo para no escribir el PIN: el PIN sigue existiendo y siempre funciona.

> **Qué nivel de seguridad da.** Es un candado de comodidad, comparable al PIN de 4 dígitos
> del perfil: sirve para que cada uno entre a lo suyo en un dispositivo compartido. **No es
> autenticación fuerte** y no reemplaza a la contraseña de la cuenta. El detalle está en
> [Seguridad, sin vueltas](#seguridad-sin-vueltas).

## Cómo se usa

1. **Registrar.** En `/perfiles` → "Administrar perfiles" → editar un perfil que ya tenga PIN
   guardado → "Desbloqueo rápido en este dispositivo" → "Registrar" en Rostro (o en Contraseña
   con señas). Antes de empezar se pide el PIN del perfil: solo quien lo sabe puede sumar otra
   forma de entrar.
2. **El registro de la cara** pide tres capturas: de frente, apenas hacia la izquierda y apenas
   hacia la derecha. Cada una espera a que haya una sola cara, de buen tamaño, centrada, con luz
   y quieta varios cuadros seguidos. Al terminar aparece "Rostro registrado".
3. **Desbloquear.** Al elegir el perfil, el diálogo abre en "Rostro" (si hay una cara
   registrada), con pestañas para "Señas" (si hay) y "PIN" (siempre). Hay que mirar de frente,
   girar la cabeza hacia el lado que pide la pantalla y volver al centro.
4. **Quitar.** En el mismo lugar, "Quitar" borra la cara o las señas de ese dispositivo. También
   se borran solas al **quitar o cambiar el PIN** y al **borrar el perfil**.

Un perfil sin PIN no puede registrar nada: el PIN es la forma de entrar cuando no hay cámara,
cuando no te reconoce (otra luz, anteojos, barbijo) o cuando se acabaron los intentos.

Sin cámara, sin permiso o si el modelo no carga, el diálogo lo dice y ofrece el PIN. Todo se
puede hacer con teclado; con el control remoto de la TV, los botones "Usar el PIN" / "Usar mi
cara" cambian de método.

## Dónde viven los datos

| Qué                             | Dónde                                                                |
| ------------------------------- | -------------------------------------------------------------------- |
| La imagen de la cámara          | En ningún lado: se procesa cuadro a cuadro en memoria y se descarta. |
| Descriptores de la cara         | `localStorage`, `flow-aura:biometrics:<id del perfil>` → `face`      |
| Hash de la contraseña con señas | La misma clave → `signs`                                             |
| Intentos fallidos               | `localStorage`, `flow-aura:biometrics-attempts:<id del perfil>`      |

```ts
// flow-aura:biometrics:<id del perfil>
{
  face?: { descriptors: number[][]; createdAt: number }, // hasta 8 de 128 números
  signs?: { hash: string; length: number; createdAt: number },
}
```

- Es **por perfil y por dispositivo** (por navegador, en rigor). En otro dispositivo hay que
  registrar de nuevo.
- **Nunca se sube.** Estas claves no están en las listas de `lib/accounts/sync.ts`, no avisan
  sus escrituras a la sincronización y el código de `lib/biometrics` y `components/biometrics`
  no hace pedidos de red (`tests/unit/biometrics/privacy.test.ts` comprueba las tres cosas).
  Los descriptores tampoco se escriben en la consola.
- La librería y los modelos los sirve el propio sitio (`/face-models`): usar el desbloqueo no
  le avisa a ningún tercero.

## Seguridad, sin vueltas

- **Todo corre en el navegador.** La comparación de la cara y la decisión de "pasa / no pasa"
  son JavaScript del cliente, igual que el PIN cuando las cuentas viven en el navegador. Quien
  controla el navegador (consola, extensiones, otro perfil del sistema operativo con acceso a
  los archivos) puede saltearlo. Con servidor, el PIN sí se comprueba del lado del servidor; la
  cara y las señas, no.
- **Los descriptores se guardan sin cifrar** en `localStorage`. No son una foto y no permiten
  reconstruir una imagen reconocible a simple vista, pero son datos biométricos: alguien con
  acceso al almacenamiento del navegador puede leerlos o reemplazarlos por los de otra cara.
  Por eso son locales, se pueden borrar desde el editor del perfil y se borran con el PIN.
- **Umbral estricto, no infalible.** Dos caras "coinciden" si la distancia entre sus
  descriptores es de 0,45 o menos (face-api sugiere 0,6), tres cuadros seguidos. Con las fotos
  de prueba, la misma persona en tomas distintas dio entre 0,07 y 0,22; entre 190 pares de
  personas distintas (fotos grupales, caras giradas) el par más parecido dio 0,49 y 17 pares
  quedaron por debajo de 0,6. Es un modelo liviano: personas muy parecidas (hermanos) pueden
  coincidir, y la misma persona con otra luz puede no hacerlo.
- **La prueba de vida reduce el engaño, no lo elimina.** Pide girar la cabeza hacia un lado
  elegido al azar y volver, y mide el giro por dónde queda la nariz dentro del contorno de la
  cara. Una foto impresa o en una pantalla, aunque se mueva o se incline, no cambia esa
  proporción: no pasa. Un **video** de la persona girando hacia el lado justo, una máscara 3D o
  un deepfake en tiempo real sí podrían pasar. No hay sensor de profundidad ni infrarrojo: el
  aspecto "sensor IR" es solo estético.
- **Contraseña con señas.** Son de 3 a 6 señas de un alfabeto de 11 (puño, uno, paz, tres,
  cuatro, mano abierta, pulgar arriba, rock, llamame, ele y OK): entre 1.331 y 1,7 millones de
  combinaciones, menos que un PIN largo. Se guarda solo su hash (PBKDF2, como el PIN) y el
  largo. Al desbloquear no se muestra qué señas se leyeron, pero **quien te mira hacerlas
  puede copiarlas**: es comodidad (y es divertida), no más seguridad que el PIN. Las señas se
  leen con los puntos de la mano de MediaPipe (`lib/gestures/signs.ts`); cada una cuenta al
  sostenerla 0,65 s y hay que soltar la mano entre una y otra.
- **Límite de intentos.** Cinco fallos (la cara no coincide, o coincide pero no pasa la prueba
  de vida) hacen esperar un minuto; después, cada fallo nuevo vuelve a bloquear hasta que un
  desbloqueo correcto (también con el PIN) reinicia la cuenta. La cara y las señas comparten la
  cuenta. Sobrevive a recargar la página; no a borrar los datos del sitio.
- **Falla cerrado.** Sin cámara, sin modelo, sin cara, con más de una cara, con poca luz, con un
  descriptor inválido o con lo guardado roto, no pasa nadie y queda el PIN.
- **Quién puede registrar.** Hace falta la sesión de la cuenta y el PIN del perfil. Ojo: hoy,
  quien tiene la sesión de la cuenta puede cambiar o quitar el PIN de un perfil desde el editor
  sin saberlo (así funcionan los perfiles); en ese caso lo registrado se borra.

En resumen: alcanza para que tu hermana no entre a tu perfil por error o por curiosidad. No
alcanza contra alguien decidido con acceso al dispositivo.

## Cómo está hecho

```
lib/biometrics            lógica pura, sin cámara ni modelo (se prueba con datos sintéticos)
  ├─ descriptor.ts        distancia euclídea, promedio, normalización, validación,
  │                       matchDescriptor() contra varias capturas (umbral 0,45) y
  │                       advanceStreak(): acuerdo entre cuadros seguidos
  ├─ liveness.ts          estimateYaw(): giro de la cabeza con los 68 puntos, y la máquina de
  │                       estados del desafío (centre → turn → return → passed | failed)
  ├─ verification.ts      identidad + prueba de vida en una sola máquina de estados; qué fallos
  │                       cuentan como intento
  ├─ quality.ts           assessFace(): una sola cara, tamaño, centrado, luz, quieta
  ├─ enroll.ts            los tres pasos del registro y la coherencia entre capturas
  └─ store.ts             el registro por perfil en localStorage, useBiometrics() y el límite
                          de intentos
components/biometrics     cámara, modelo y UI
  ├─ use-camera-stream.ts la imagen de la cámara: reusa la del control por gestos si está
  │                       prendida; si no, abre la frontal (640×480) y la apaga al salir
  ├─ face-engine.ts       carga face-api y los modelos (con avance) y detect(video) →
  │                       { box, landmarks, descriptor, score, others } | null
  ├─ use-face-sensor.ts   cámara + motor juntos y el ciclo de detección (un cuadro por vez)
  ├─ sensor-viewport.tsx  la cámara con aspecto de sensor infrarrojo: video espejado, esquinas
  │                       del rectángulo, puntos, línea de estado y anillo de avance
  ├─ face-unlock.tsx      FaceUnlock({ profileId, onPass, onFallback })
  ├─ face-enroll.tsx      FaceEnroll({ profileId, onDone, onCancel })
  ├─ sign-unlock.tsx      SignUnlock / SignEnroll (contraseña con señas)
  ├─ copy.ts              textos compartidos (es / en)
  └─ test-hook.ts         gancho solo para pruebas automáticas (ver abajo)
components/accounts
  ├─ pin-prompt.tsx       el diálogo de desbloqueo: pestañas Rostro / Señas / PIN
  └─ profile-editor.tsx   "Desbloqueo rápido en este dispositivo"
```

- **Modelos:** [`@vladmandic/face-api`](https://github.com/vladmandic/face-api) (MIT, sobre
  TensorFlow.js): detector chico (Tiny Face Detector, entrada de 320 px), 68 puntos (versión
  chica) y la red de reconocimiento, que da un descriptor de 128 números. Los tres modelos
  (~6,7 MB) se copian del paquete a `public/face-models` con `scripts/copy-face-models.mjs`
  (en `postinstall`, `build` y `build:pages`; la carpeta no se versiona).
- **Carga diferida:** la pantalla de perfiles solo trae `lib/biometrics/store` (para saber si
  hay algo registrado). Los componentes de la cámara se bajan con `React.lazy` al abrir el
  diálogo de un perfil que tiene algo registrado, y la librería (~1,3 MB) y los modelos, con un
  `import()` dinámico dentro de `face-engine.ts`. Se importa el bundle ESM para navegadores
  (`@vladmandic/face-api/dist/face-api.esm.js`): el `main` del paquete es el de Node. Al
  cargar, se hace una pasada en vacío por las tres redes para compilar los shaders.
- **Giro de la cabeza:** `estimateYaw()` toma la punta de la nariz (punto 30) y los dos bordes
  del contorno (puntos 0–2 y 14–16) y devuelve dónde queda la nariz entre ellos: 0 en el medio,
  positivo si la persona gira a su izquierda. No depende de la posición ni del tamaño de la
  cara en la imagen, ni de que la imagen se achique en horizontal (una foto que se inclina).
  De frente hacen falta |giro| ≤ 0,14; girado, ≥ 0,30 hacia el lado pedido.
- **Verificación:** (1) de frente, tres cuadros seguidos que coincidan con la cara registrada;
  (2) dos cuadros seguidos girado hacia el lado pedido (girar para el otro lado falla; perder
  la cara más de 1,5 s y tres cuadros seguidos falla); (3) de vuelta al centro, tres cuadros
  seguidos que coincidan otra vez (cambiar lo que hay frente a la cámara durante el giro no
  sirve). De costado no se compara la identidad: el descriptor cambia. Cada etapa tiene un
  tiempo (12, 8 y 6 s) que vence recién cuando además se procesaron 12, 10 y 8 cuadros: en un
  dispositivo lento, que tarda segundos por cuadro, el tiempo solo no alcanzaría ni para los
  cuadros que pide la etapa.
- **Registro:** cada captura es el promedio de tres cuadros seguidos buenos. Si dos capturas
  quedan a más de 0,55 entre sí, no se guarda nada y se empieza de nuevo.
- **Espejo:** el video y el dibujo se espejan juntos (CSS) y comparten el recorte
  (`object-cover` y `preserveAspectRatio="xMidYMid slice"`); las coordenadas siempre son las de
  la imagen sin espejar. "Tu izquierda" es la izquierda de la pantalla, como en un espejo.
- **Con el PIN:** `lib/accounts/store.ts` borra lo registrado al quitar o cambiar el PIN, al
  borrar el perfil y cuando llega una sesión donde el perfil ya no tiene PIN; un PIN correcto
  reinicia los intentos.

## Pruebas

- **Unitarias** (`pnpm exec vitest run tests/unit/biometrics`): distancias, promedio,
  normalización y umbral; giro con puntos sintéticos (la foto que se corre, se achica o se
  inclina da 0); el desafío completo (foto quieta, foto que se sacude, lado contrario, cara
  perdida, tiempos); la verificación (otra persona que gira, cambio de cara durante el giro,
  distancia inválida, qué cuenta como intento); calidad y registro; el almacenamiento (datos
  rotos se leen como vacíos) y el límite de intentos; que nada se sincroniza ni usa la red; y
  la relación con el PIN.
- **En un navegador real, con cámara de mentira.** Chromium reproduce un `.y4m` como cámara:

  ```sh
  ffmpeg -loop 1 -i cara.jpg -t 2 -r 15 \
    -vf scale=640:480:force_original_aspect_ratio=increase,crop=640:480 -pix_fmt yuv420p cara.y4m
  chromium --use-fake-device-for-media-stream --use-fake-ui-for-media-stream \
    --use-file-for-fake-video-capture=cara.y4m http://localhost:3000/perfiles
  ```

  Con una foto como cámara se ve lo que tiene que pasar: la cara registrada se reconoce
  ("Girá a la izquierda") y, como la foto no gira, termina en "Se acabó el tiempo sin completar
  la prueba"; otra cara termina en "No coincide con la cara registrada".

- **Gancho de test.** Como una imagen quieta no puede girar la cabeza, fuera de producción
  (`process.env.NODE_ENV !== "production"`) se puede reemplazar el giro medido para recorrer el
  flujo completo de registrar y desbloquear en una prueba automática:

  ```js
  window.__FLOW_AURA_FACE_TEST__ = { yaw: 0.45 }; // positivo: hacia la izquierda de la persona
  ```

  La detección, el descriptor y la comparación siguen siendo los reales. En el build de
  producción el gancho no existe (`components/biometrics/test-hook.ts`): la condición se
  resuelve al compilar y el código se elimina. En desarrollo el contenedor también publica
  `data-debug-distance`, `data-debug-yaw` y `data-debug-failure` para poder medir.
