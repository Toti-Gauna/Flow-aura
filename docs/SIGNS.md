# Señas

Un personaje en 3D que pasa a señas lo que se escribe, lo que se dice o los subtítulos de lo
que se está mirando. Está pensado para chicas y chicos sordos.

> **Borrador, pendiente de revisión por personas sordas e intérpretes de LSA.**
> Ninguna seña de este proyecto fue validada: ni el abecedario, ni los números, ni el
> vocabulario. Se escribieron sin acceso a un diccionario de LSA ni a personas señantes;
> varias pueden estar mal o parecerse a las de otra lengua de señas. Además, el personaje va
> **palabra por palabra en el orden del español** y deletrea lo que no conoce: eso es español
> señado con deletreo, **no es la gramática de la Lengua de Señas Argentina**. Sirve como
> apoyo y como base para trabajar con la comunidad; no reemplaza a una persona intérprete.

La app lo dice en pantalla: una nota fija en `/senas`, la marca «Sin revisar» en cada seña y
la nota «Sobre estas señas» (ⓘ) en el recuadro del player.

## Qué hace

- **`/senas`** (también en inglés, `/en/senas`): un cuadro «Escribí algo y miralo en señas»,
  pausa, más lento, más rápido, repetir, el abecedario (A–Z con Ñ), los números (0–9), la
  lista de vocabulario y la elección de personaje. «Hablá y miralo en señas» usa el micrófono.
  Se entra desde **Mi cuenta** (botón «Señas») y desde **Kids** (botón «Señas» del
  encabezado, que abre lo mismo en un diálogo sin salir de Kids).
- **Player y TV en vivo**: el botón «Señas» (la mano, en la barra de controles) prende un
  recuadro con el personaje que seña el subtítulo activo, sincronizado con la reproducción.
  Tamaño S/M/L, izquierda o derecha, cambio de personaje y cerrar. No se prende sola. Lo
  elegido (prendida, personaje, tamaño, lado) queda en `localStorage`, clave
  `flow-aura:signs`.
- **Señas desde el audio**: si el contenido no tiene subtítulos, el recuadro dice «Este
  contenido no tiene subtítulos para pasar a señas» y ofrece dos caminos: el micrófono y,
  como experimento, un modelo que transcribe en el dispositivo (más abajo).

### Los personajes

Son originales de Flow Aura, armados con primitivas (sin modelos externos ni personajes de
terceros). Tienen manos grandes con cinco dedos articulados, brazos con hombro, codo y
muñeca, cejas y boca.

- **Mora**: muñeca de trapo exploradora, pelo de lana violeta en dos rodetes, vestido coral
  con un parche y pañuelo amarillo.
- **Chapita**: robotito redondo de hojalata, cuerpo turquesa con un dial amarillo, cara de
  pantalla color crema y una antena con bolita coral.

En equipos modestos, sin WebGL o mientras carga la escena 3D se ve la versión dibujada en 2D
(el mismo esqueleto, las mismas manos). Con «reducir movimiento» solo se quita el movimiento
de reposo (respiración, parpadeo): las señas son el contenido y se mantienen. No hay sombras.

## Modelo de datos

Todo vive en `lib/signs` (TypeScript puro, sin DOM, con tests):

```
lib/signs
  ├─ types.ts        SignDefinition, pasos, formas de mano, poses
  ├─ handshapes.ts   catálogo de configuraciones de mano con nombre (flexión de cada dedo)
  ├─ body.ts         medidas del cuerpo y lugares con nombre (mentón, sien, pecho…)
  ├─ pose.ts         de un paso legible a una pose numérica; mezcla entre poses
  ├─ skeleton.ts     brazo (hombro, codo, muñeca) y dedos a partir de la pose
  ├─ alphabet.ts     ALPHABET (27 letras, con Ñ) y DIGITS (0–9)       ← borrador
  ├─ lexicon.ts      LEXICON: 43 señas de vocabulario infantil        ← borrador
  ├─ timeline.ts     poses clave, tiempos, interpolación con aceleración suave
  ├─ planner.ts      texto → plan de señas con tiempos (puro y determinista)
  ├─ stream.ts       SignStream: señas a medida que llega texto (voz, transcripción)
  ├─ sources.ts      SignTextSource: de dónde sale el texto
  ├─ cues.ts         subtítulos del player como texto con tiempo
  ├─ audio.ts        ventanas de audio de 16 kHz y cosido de transcripciones
  ├─ characters.ts   Mora y Chapita
  └─ prefs.ts        preferencias en flow-aura:signs
components/signs     el personaje (3D y 2D), el recuadro, la página y las fuentes del navegador
public/signs         whisper-worker.js (experimental)
```

Una seña es un registro legible:

```ts
draft({
  id: "hola",
  gloss: "HOLA",
  english: "hello",
  category: "saludos",
  words: ["hola", "buenas"],
  description: "Mano plana junto a la sien que se aleja hacia afuera, con una sonrisa.",
  steps: [
    {
      hand: { shape: "flat", at: "temple", palm: "forward", fingers: "up" },
      face: { mouth: "smile", brows: "raised" },
    },
    { hand: { offset: [0.16, 0.02, 0.08], fingers: "up-out" } },
  ],
});
```

- `words`: las palabras (sin acentos) que la disparan. El planificador también prueba
  plurales, género, diminutivos y terminaciones verbales comunes.
- `description`: cómo se hace, en palabras. Es lo que hay que comparar con la seña real.
- `steps`: las poses por las que pasa. Cada paso hereda del anterior lo que no cambia.
  - `hand` es la mano dominante; `other`, la otra (`"mirror"` la espeja).
  - `shape`: configuración de la mano (un nombre de `handshapes.ts`).
  - `at`: lugar con nombre (`body.ts`); `offset`: corrimiento `[afuera, arriba, adelante]`.
  - `palm` y `fingers`: hacia dónde miran la palma y los dedos.
  - `face`: cejas y boca (rasgos no manuales).
- `repeat`: cuántas veces se repite el movimiento.
- `reviewed`: **`false` en todas**. `note`: dudas para quien revise.

Entre dos señas el brazo va directo de una a la otra (sin pasar por el descanso) y los dedos
llegan a su forma un poco antes que el brazo.

## Cómo revisar una seña

Quien revisa tiene que ser una persona sorda señante o una intérprete de LSA.

1. Abrir `/senas`, tocar la seña en el vocabulario (o la letra) y mirarla en los dos
   personajes, a velocidad normal y lenta.
2. Buscar su registro por `id` en `lib/signs/lexicon.ts` (o `alphabet.ts`) y comparar
   `description` con la seña real.
3. Si está mal, corregir `description` y los `steps`. Si la forma de mano no existe, sumarla
   a `handshapes.ts` con un nombre claro. Si la seña no se puede representar bien (por
   ejemplo, necesita movimiento de dedos o de boca que el personaje no tiene), dejarlo
   escrito en `note` y no marcarla como revisada.
4. Recién cuando la persona que revisa la da por buena: `reviewed: true` y borrar `note`.
   La app deja de mostrar «Sin revisar» en esa seña.
5. Correr `pnpm exec vitest run tests/unit/signs`. El test «ninguna seña figura como
   revisada» va a fallar a propósito con la primera seña revisada: hay que reemplazarlo por
   la lista de señas revisadas y quién las revisó.

## De dónde sale el texto

`SignTextSource` (en `lib/signs/sources.ts`) entrega segmentos de texto y su estado. El
personaje no sabe de dónde vienen.

| Fuente       | Qué es                                                            | Estado                                                           |
| ------------ | ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| `subtitles`  | El subtítulo activo del video, con su tiempo.                     | Probado con reproducción real.                                   |
| `microphone` | Web Speech API del navegador (es-AR o en-US).                     | Probado con un reconocedor de mentira; no con un micrófono real. |
| `model`      | Experimental: Whisper en el dispositivo sobre el audio del video. | **Sin verificar.**                                               |

En el player el orden es: subtítulos si los hay; si no, se ofrecen las fuentes de audio
(`chooseSource`). La fuente de audio elegida no se guarda: vale para esa sesión.

### Subtítulos

`components/player/stream.ts` envuelve el dibujante de subtítulos de Shaka con
`tapTextDisplayer`: los subtítulos se ven igual y además quedan en un `CueStore` por
`<video>`. En reproducción nativa se leen las pistas del `<video>`. Cada subtítulo se
planifica para entrar en su duración: se acelera hasta 1,6× y, si aun así no entra, se omiten
primero los deletreos y pronombres y se conservan las señas de contenido. Pausar, adelantar
o volver mueve las señas con el video. Al prender Señas se prenden los subtítulos una vez (de
ahí sale el texto); si después se apagan, el recuadro lo avisa y ofrece volver a prenderlos.

Los títulos de demo no traen subtítulos propios: usan los de demostración
(`public/content/subtitles`), que no transcriben el video. Las señas, entonces, siguen ese
texto de demostración.

### Micrófono

Usa el mismo envoltorio que los comandos de voz (`components/voice/speech.ts`).
`createSharedSpeechSession` reparte **un solo** reconocimiento entre la voz y las señas, que
el navegador no deja abrir dos veces. Antes de abrir el micrófono se explica en palabras
simples qué va a pasar; mientras escucha se ve el punto «Escuchando» y lo que se oyó. Si el
navegador no reconoce voz (Firefox), se avisa.

El texto llega de a poco y cambia mientras la persona habla. `SignStream` solo toma las
palabras que ya no cambian entre un parcial y el siguiente, así una corrección no reinicia
la seña en curso. Si se acumulan más de 5 segundos de señas, acelera y saltea lo menos
importante para no quedar atrás.

En la tele o el player, «Usar el micrófono» escucha el sonido del ambiente (el parlante). El
navegador puede mandar ese audio a su servicio de voz; Flow Aura no graba ni guarda nada.

### Modelo en el dispositivo (experimental, sin verificar)

«Experimental: entender el audio en este dispositivo» capta el audio del `<video>`
(`captureStream`), lo corta en ventanas de 4 s a 16 kHz mono con 0,8 s de solape
(`AudioChunker`), las transcribe en un Web Worker y cose las transcripciones vecinas sin
repetir palabras (`stitchTranscript`).

Lo que **sí** está probado, con un transcriptor de mentira: el corte en ventanas, el cosido,
el salteo cuando el modelo va lento y la interfaz de la fuente.

Lo que **no** se pudo verificar en este entorno: que el modelo real cargue y transcriba.

- `public/signs/whisper-worker.js` importa transformers.js desde un CDN
  (`cdn.jsdelivr.net`) y baja los pesos de Whisper (`onnx-community/whisper-base`, unos
  80 MB) desde Hugging Face **en tiempo de ejecución**. La versión fijada de la librería y el
  nombre del modelo no se probaron. No se instaló `@huggingface/transformers` como
  dependencia: no se pudo comprobar que empaquete limpio ni que no sume al JS inicial, y así
  el bundle queda intacto. Solo se pide a esos sitios si la persona acepta el experimento.
- El audio de otro dominio sin CORS no se puede leer: la fuente lo detecta y avisa
  («cross-origin»). Con contenido protegido (DRM) tampoco.
- Safari no tiene `captureStream` en `<video>`: ahí la opción no aparece.
- Si algo falla (descarga, memoria, CORS) se vuelve a la oferta con el motivo a la vista y
  queda el micrófono.

Tomarlo como un andamio para probar en un equipo real, no como una función terminada.

## Límites

- **No es LSA.** Es español señado palabra por palabra más deletreo. La LSA tiene su propio
  orden, uso del espacio, clasificadores y rasgos no manuales que acá no existen.
- **Ninguna seña está revisada**: 27 letras, 10 números y 43 señas de vocabulario, todas con
  `reviewed: false`.
- «abuelo/abuela» y «hermano/hermana» comparten una misma seña borrador.
- El planificador no entiende significado: «como» (comparación) se omite, «sí» y «si» se
  distinguen solo por el acento, y un verbo irregular que no esté listado se deletrea.
- La cara tiene cejas y boca, sin mejillas, lengua ni mirada dirigida; el torso no gira.
- Los dedos no chequean choques entre sí: algunas formas pueden verse encimadas.
- El micrófono depende del servicio de voz del navegador (hace falta conexión) y del ruido
  del ambiente.

## Próximos pasos

1. Revisión con personas sordas e intérpretes de LSA: primero el abecedario y los números,
   después el vocabulario; registrar quién revisó cada seña.
2. Con esa revisión, glosas y orden propios de la LSA para frases frecuentes del contenido
   infantil, en lugar de palabra por palabra.
3. Más vocabulario, guiado por las palabras más usadas en los subtítulos del catálogo.
4. Probar el modelo en el dispositivo en equipos reales; si anda, empaquetarlo como
   dependencia en un chunk aparte y servir los pesos desde el propio sitio.
5. Señas grabadas por intérpretes (video o captura de movimiento) para los títulos
   principales: el personaje como complemento, no como reemplazo.

## Pruebas

- Unitarias (`tests/unit/signs`): planificador, interpolación y esqueleto, abecedario y
  vocabulario completos y resolubles, señas en vivo, fuentes, subtítulos, audio con
  transcriptor de mentira, y el botón del player (con y sin micrófono).
- E2E (`tests/e2e/desktop-senas.spec.ts`): escribir y ver avanzar el rótulo palabra por
  palabra, abecedario y cambio de personaje, micrófono de mentira, y el player señando el
  subtítulo en pantalla.

Los tests comprueban que el sistema hace lo que dice el registro de cada seña. No pueden
decir si la seña es correcta.
