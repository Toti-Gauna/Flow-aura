# flow-aura · trailer (vertical, ~69 s)

Trailer de la app en tres equipos que vuelan y giran: celular, notebook y tele, hechos en CSS 3D, con
**capturas reales** de flow-aura en sus pantallas (`shots/`). Por detrás, luz y rieles en un canvas; por
delante, los titulares, la mano de los gestos, la onda de la voz y el logo del cierre.

1080 × 1920 · 30 cps · ~69 s. Todo está en compases: `T(compás, pulso)`. `tempo.js` (lo usan
`trailer.js` y `audio.mjs`) dice qué tramos de la canción se usan y en qué segundo cae cada compás.

## Música

Pista provisoria: `music/cinematic-hit.mp3` (Suno, 3:22, ~145 BPM). Se edita en cuatro tramos, cortando
siempre en un tiempo fuerte, con un fundido de 50 ms:

| Tramo de la canción | Compases del trailer | Qué es                                                                           |
| ------------------- | -------------------- | -------------------------------------------------------------------------------- |
| 0:06,8 – 0:39,9     | 0–20                 | Intro que crece (0–12) y el primer drop (12–20)                                  |
| 1:49,8 – 1:56,4     | 20–24                | La pausa                                                                         |
| 2:49,2 – 3:14,0     | 24–39                | Subida, segundo drop (26–34), el corte (34–38) y la vuelta en 38: golpe del logo |
| 3:17,3 – final      | 39–fin               | El último compás y la cola                                                       |

Por debajo van efectos sintetizados (whooshes, golpes, el lápiz del logo) que marcan cada movimiento y
tapan los cortes de la edición. Para cambiar de canción se cambian `SOURCE` y `SEGMENTS` en `tempo.js`,
respetando la forma (20 + 4 + 15 compases).

## Guion

| Compases | Tramo              | Qué se ve                                                                                 | Titular                                             |
| -------- | ------------------ | ----------------------------------------------------------------------------------------- | --------------------------------------------------- |
| 0–2      | Apertura           | Punto de luz que cae, dos discos, rieles                                                  | «Tu streaming,»                                     |
| 2–4      | Intro              | La notebook llega desde el fondo y abre la tapa: landing que baja                         | «con aura propia.»                                  |
| 4–6      |                    | Tele atrás, notebook a la izquierda, el celu entra girando                                | «En el celu, la compu y la tele.»                   |
| 6–8      | Perfiles           | Notebook + celu                                                                           | «Cada uno, con su aura.»                            |
| 8–10     | Inicio             | Tele grande con el hero                                                                   | «Un hero de cine.»                                  |
| 10–12    | Catálogo           | El celu baja por el inicio y se lanza a cámara                                            | «Portadas y fichas reales.»                         |
| 12       | Drop 1 · Ficha     | Notebook con la ficha (Dune)                                                              | «Todo sobre cada título.»                           |
| 13       | Player             | Tele con el player propio                                                                 | «Un player propio.»                                 |
| 14       | En vivo            | Notebook + celu con la grilla                                                             | «TV en vivo, con guía.»                             |
| 15       | Buscar             | Celu + notebook                                                                           | «Por título, elenco o género.»                      |
| 16       | Modo tele          | Tele con el foco del control                                                              | «Hecha para el control.»                            |
| 17       | Kids               | Tele + celu                                                                               | «Un mundo para los chicos.»                         |
| 18       | Activar            | Tele con QR y código + celu                                                               | «Activá la tele con el celu.»                       |
| 19       | Cuentas            | Los tres equipos                                                                          | «Tus perfiles, en todas tus pantallas.»             |
| 20–21    | Pausa · Gestos     | Notebook + mano de luz                                                                    | «Controlala con las manos.»                         |
| 22       | Voz                | Tele + onda y «Poné Duna»                                                                 | «O pedíselo con la voz.»                            |
| 23       | Señas              | Notebook con el avatar                                                                    | «Escribí algo y miralo en señas.»                   |
| 24–26    | Subida             | Juegos en la notebook                                                                     | «Y cuando se juntan…»                               |
| 26–28    | Drop 2 · Aura Flow | La tele dibuja «manzana» y dos celus juegan, en sincronía                                 | «La tele es la pizarra.» / «Los celus, el control.» |
| 28       |                    | «¡Lo tenemos!» en la tele y el celu                                                       | «Adivinan en equipo.»                               |
| 29       | Juegos             | Tele + celu                                                                               | «Para jugar en familia.»                            |
| 30       |                    | Trivia → Arquero                                                                          | «Trivia, arquero y más.»                            |
| 31       | Tu Aura            | Celu + notebook                                                                           | «Niveles, racha y misiones.»                        |
| 32       | Watch Party        | Notebook + celu                                                                           | «Mirá con amigos, a la vez.»                        |
| 33       | Tu año en Aura     | Historias en el celu, una por pulso                                                       | «Tu año, en historias.»                             |
| 34–36    | Salida             | Los tres equipos orbitan y se van a un punto                                              |                                                     |
| 36–38    | Logo               | Grilla y lápiz sobre el corte de la canción                                               |                                                     |
| 38–fin   |                    | Peso y color cuando vuelve la canción, «Streaming con aura», MOBILE · DESKTOP · TV, aviso |                                                     |

Aviso en el cierre: «Prototipo de diseño no oficial, sin relación con Flow ni con sus dueños.» y «Datos e
imágenes de TMDB. Capturas reales de la app.»

## Capturas

`shots/` tiene las pantallas de la app servida con `TMDB_SNAPSHOT=content/tmdb pnpm build:pages`:
`d-*` notebook (1440 × 900, algunas de página entera para el scroll), `m-*` celular (390 × 844 a 2×) y
`t-*` tele (1920 × 1080, `?device=tv`). La partida de Aura Flow (`t-flow-*`, `m-flow-*`) es real: tablero
en la tele, tres celus unidos con el código, palabra «manzana» dibujada en tres trazos. Si cambia la app,
se vuelven a capturar.

## Comandos

```sh
node video/flow-aura-trailer/audio.mjs                  # canción editada + efectos → out/flow-aura-trailer.wav
node video/flow-aura-trailer/render.mjs --stills        # un cuadro por segundo + hojas de contacto
node video/flow-aura-trailer/render.mjs --at=24.5       # un cuadro suelto
node video/flow-aura-trailer/render.mjs                 # película → docs/media/flow-aura-trailer.mp4
node video/flow-aura-trailer/render.mjs --audio=otra.wav  # con un audio ya mezclado
```

Vista previa en el navegador: servir `video/` y abrir `flow-aura-trailer/index.html?play` (espacio para
reproducir) o `?t=24.5`. Necesita Chromium con `playwright` y ffmpeg, como el reel.
