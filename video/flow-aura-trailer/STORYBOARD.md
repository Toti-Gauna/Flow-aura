# flow-aura · trailer (spot de ~63 s, 9:16 y 16:9)

Spot de la app: los elementos del reel (el punto, el anillo que se vuelve estrella, la
píldora que se abre en tarjeta, los cinco puntos, las píldoras con hilo, «Todo conectado.») **se abren
en la pantalla que presentan**, y ahí aparece la app real en un celular, una notebook o una tele hechos
en CSS 3D, con **capturas reales** de flow-aura (`shots/`) y **tomas reales** de la app en movimiento
(`clips/`): los juegos con el cuerpo, la sala de juegos, Sabelotodo, Garabato y las señas de Mora y
Chapita. El centro del spot son los gestos: la mano que maneja la tele, el puntero y el cuerpo entero
en los juegos.

Un solo film en dos formatos: vertical 1080 × 1920 (por defecto) y horizontal 1920 × 1080 (`?fmt=h`),
con un encuadre y una posición de cada cosa para cada uno (`pick(vertical, horizontal)` en
`trailer.js`). 30 cps · ~63 s. Todo está en compases: `T(compás, pulso)`. `tempo.js` (lo usan
`trailer.js` y `audio.mjs`) dice qué tramos de la canción se usan y en qué segundo cae cada compás.

Cada equipo tiene su propia cámara 3D (`.cam`): dos equipos nunca se cortan entre sí, el de adelante
tapa al de atrás.

**Cámara** (`CAM_KEYS` en `trailer.js`): se corre de verdad (mueve el punto de fuga de cada `.cam`, gira
apenas los equipos y los rieles del piso se abren al revés), una dirección por sección: de izquierda a
derecha en 3–6, se acerca en los gestos, de derecha a izquierda en los juegos, de izquierda a derecha
en la sala y Sabelotodo, baja la mirada en Garabato, de derecha a izquierda en la Watch Party, entra en
la voz, se abre en «Todo conectado» y se acerca en las señas. En vertical se mueve la mitad. Queda
quieta donde algo 2D se abre sobre una pantalla en un instante fijo (portal, puntos, papel, logo).

## Música

Pista provisoria: `music/cinematic-hit.mp3` (Suno, 3:22, ~145 BPM). Se edita en tres tramos, cortando
siempre en un tiempo fuerte, con un fundido de 50 ms:

| Tramo de la canción | Compases del trailer | Qué es                                                                       |
| ------------------- | -------------------- | ---------------------------------------------------------------------------- |
| 0:13,4 – 0:46,5     | 0–20                 | La intro que crece (0–8) y el primer drop (8–20): gestos y juegos con cuerpo |
| 2:49,2 – 3:14,0     | 20–35                | Subida (20–22), segundo drop (22–30), corte (30–34) y golpe del logo (34)    |
| 3:17,3 – final      | 35–fin               | El último compás y la cola                                                   |

Por debajo van efectos sintetizados (whooshes, golpes, los clics de la pinza, el puño que se sostiene,
los aciertos de los juegos, el lápiz del logo) que marcan cada movimiento y tapan los cortes. Para
cambiar de canción se cambian `SOURCE` y `SEGMENTS` en `tempo.js`, respetando la forma (20 + 15
compases). La música es la nuestra: el video de referencia de la familia aporta escenas, no su audio.

## Guion

| Compases | Qué se ve                                                                                                                                              | Titular                                                 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| 0        | El punto cae y abre un fondo de dos polos (aguamarina y violeta) que siguen al anillo                                                                  | «Tu streaming,»                                         |
| 1–2      | Anillo con flechas → estrella                                                                                                                          | «ahora» → «con aura»                                    |
| 2½–3     | La estrella se vuelve el marco de la tele (horizontal) y la abre; los polos van a sus esquinas                                                         | «Pelis y series, como en el cine.»                      |
| 4        | Destello → píldora → tarjeta «Fichas completas» que se abre en el celu; la tele pasa a la ficha                                                        | «Cada título, con su ficha.»                            |
| 5        | Tele y celu deslizan a TV en vivo                                                                                                                      | «Y TV en vivo, con guía.»                               |
| 6        | Cinco puntos y el arco que salta                                                                                                                       | «En el celu, la compu y la tele»                        |
| 7        | Tres puntos se abren en celu, notebook y tele                                                                                                          | «En todas tus pantallas.»                               |
| 8        | Drop 1 · la tele al centro, la mano de luz entra y la cámara dice «Te veo: mano abierta»                                                               | GESTOS · «Controlala con las manos.»                    |
| 9        | Dos deslizamientos: el foco recorre el Top 10 hasta Dune                                                                                               | «Deslizá para moverte.»                                 |
| 10       | Pinza sobre Dune: la pantalla se abre desde el póster a la ficha                                                                                       | «Pinza para elegir.»                                    |
| 11       | Puño quieto: el anillo ámbar se llena en 1 s y vuelve al inicio                                                                                        | «Puño para volver.»                                     |
| 12       | Dos manos se abren: desliza a En vivo                                                                                                                  | «Dos manos: otra sección.»                              |
| 13       | Puntero sobre el player: va hasta la pausa, pinza y se pausa                                                                                           | PUNTERO · «O usala de puntero.»                         |
| 14       | La pinza dibuja un corazón en el aire (página «Jugá con las manos»)                                                                                    | «Y dibujá en el aire.»                                  |
| 15       | La mano saluda; el botón «Gestos» de la tele                                                                                                           | «Sin control remoto. Todo corre en tu equipo.»          |
| 16       | Juegos con el cuerpo: Vuelo en la tele; la cámara crece y ve el cuerpo («Te veo: brazos abiertos»)                                                     | JUEGOS CON EL CUERPO · «Abrí los brazos y volá.»        |
| 17       | Autos: el volante en el aire                                                                                                                           | «Un volante en el aire.»                                |
| 18       | Guantes: un puño por negra                                                                                                                             | «Pegá con los puños.»                                   |
| 19       | Esquive y Sable                                                                                                                                        | «Tu cuerpo es el control.»                              |
| 20–21    | La tele viene a cámara, su pantalla se aclara y crece hasta ser el papel; píldoras con hilo                                                            | «Y cuando se juntan…» «Jugá en familia»                 |
| 22       | Drop 2 · la píldora se abre en la tele: la sala de juegos                                                                                              | JUEGOS · «La sala de juegos de la familia.»             |
| 23       | Sabelotodo: código y QR en la tele, entran dos celus                                                                                                   | SABELOTODO · «La tele es el tablero.»                   |
| 24       | La pregunta en la tele, los celus responden; correcto / «No era eso»                                                                                   | «Los celus, el control.»                                |
| 25–26    | Garabato en dos celus: «Dibuja Ana» y «Adivina Beto»; acierta                                                                                          | GARABATO · «Dibujá y adiviná, cada uno en su pantalla.» |
| 27       | Notebook + celu con la Watch Party                                                                                                                     | WATCH PARTY · «Mirá con amigos, a la vez.»              |
| 28       | La tele escucha «Poné Duna» y se abre la ficha desde el botón Voz                                                                                      | VOZ · «O pedíselo con la voz.»                          |
| 29       | Los tres equipos y una píldora de luz con hilos a cada pantalla; se van al fondo                                                                       | «Todo conectado.»                                       |
| 30–31    | Mora y Chapita signan en dos paneles; aviso de las señas                                                                                               | SEÑAS · «Señas para chicas y chicos sordos.»            |
| 32–34    | Los paneles se juntan en un punto; grilla y lápiz del logo; los dos polos vuelven en espiral                                                           |                                                         |
| 34–fin   | Golpe: destello, onda de choque, rayos que giran, aurora, chispas y temblor; peso y color del logo, «Streaming con aura», MOBILE · DESKTOP · TV, aviso |                                                         |

Los gestos son los de la app (`components/gestures`): deslizar mueve el foco, la pinza elige, el puño
quieto 1 s vuelve, dos manos cambian de sección; en modo puntero el anillo se achica y se llena con la
pinza; en «Jugá con las manos» la pinza pinta en el aire. Los «Te veo: …» son los textos de la app.
En los juegos con el cuerpo la cámara ve el esqueleto entero; lo que dice es una etiqueta del trailer.

Las señas son las de la app. Debajo de Mora y Chapita el spot avisa «No es LSA certificada ni reemplaza
a un intérprete.» (sin la palabra «borrador» ni «en prueba» en pantalla, a pedido).

Aviso en el cierre: «Prototipo de diseño no oficial, sin relación con Flow ni con sus dueños.» y «Datos e
imágenes de TMDB. Capturas reales de la app.»

## Capturas

`shots/` tiene las pantallas de la app servida con `TMDB_SNAPSHOT=content/tmdb pnpm build:pages`:
`d-*` notebook (1440 × 900, algunas de página entera para el scroll), `m-*` celular (390 × 844 a 2×) y
`t-*` tele (1920 × 1080, `?device=tv`). La partida de Aura Flow (`t-flow-*`, `m-flow-*`) es real: tablero
en la tele, tres celus unidos con el código, palabra «manzana» dibujada en tres trazos. Lo que se dibuja
encima (el foco, el puntero, el corazón, el anillo del puño) está en coordenadas de esas capturas; si
cambia la app, se vuelven a capturar y a medir.

## Tomas (`clips/`)

Los tramos en movimiento salen de la app real, grabados con `docs/trailer/captura/grabar.mjs` (el mismo
que usa el trailer de Remotion: la app servida con su servidor de tiempo real, jugadores simulados y
marcas de tiempo en cada toma). `clips.mjs` los recorta y los guarda livianos en `clips/` (con
`clips/clips.json`: de qué segundo de la toma sale cada clip); `render.mjs` los pasa a cuadros JPG en
`out/clips/` y cada pantalla «clip:…» de `trailer.js` pide el cuadro que dice su mapa de tiempo, escrito
en segundos de la toma original (así se pueden acelerar, saltar o frenar). Para regrabar:

```sh
node docs/trailer/captura/grabar.mjs sala celulares garabato-celulares senas-mora senas-chapita \
  vuelo autos guantes esquive sable
node video/flow-aura-trailer/clips.mjs && rm -rf video/flow-aura-trailer/out/clips
```

## Comandos

```sh
node video/flow-aura-trailer/audio.mjs                       # canción editada + efectos → out/flow-aura-trailer.wav
node video/flow-aura-trailer/render.mjs --stills [--fmt=h]   # un cuadro por segundo + hojas de contacto
node video/flow-aura-trailer/render.mjs --stills --every=0.5 --from=26 --to=40   # solo un tramo
node video/flow-aura-trailer/render.mjs --at=24.5 [--fmt=h]  # un cuadro suelto
node video/flow-aura-trailer/render.mjs --fmt=v              # → docs/media/flow-aura-trailer-9x16.mp4
node video/flow-aura-trailer/render.mjs --fmt=h              # → docs/media/flow-aura-trailer-16x9.mp4
node video/flow-aura-trailer/render.mjs --audio=otra.wav     # con un audio ya mezclado
```

Vista previa en el navegador: servir `video/` y abrir `flow-aura-trailer/index.html?play` (espacio para
reproducir), `?t=24.5` o los mismos con `&fmt=h`. Necesita Chromium con `playwright` y ffmpeg, como el
reel.
