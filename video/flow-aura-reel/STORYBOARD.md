# flow-aura · reel vertical (31 s)

Reel de redes, 1080 × 1920, 30 cps, en español, con música y efectos. Resultado:
[`docs/media/flow-aura-reel.mp4`](../../docs/media/flow-aura-reel.mp4).

**Referencias.** El ritmo y el lenguaje visual vienen de un reel de motion con luz ámbar sobre negro
(un punto de luz sobre un hilo, discos de luz, un anillo con flechas que se vuelve estrella, píldoras
unidas por hilos y una píldora de contorno que se dibuja sola), llevado a la paleta de flow-aura
(teal `#00ddb3`, cian `#22d3ee`, violeta `#7b5cff` sobre `#07070b`). Del sitio D Tools
(light-stroke-rail.vercel.app/tools) se toman tres ideas, reconstruidas acá desde cero: rieles de luz en
abanico (Lightrails), letras hechas de líneas verticales (MacBook Pro Type) y la grilla de construcción
de un logo (Logo Grid Motion).

**Método.** La película es una función del tiempo: `renderFrame(t)` en `film.js` dibuja el cuadro `t`
en un canvas, sin estado entre cuadros (todo el azar tiene semilla). `render.mjs` abre la página en
Chromium, pide los 930 cuadros y arma el MP4 con ffmpeg. `audio.mjs` sintetiza la banda sonora sin
dependencias y la deja en −14 LUFS.

## Escenas (120 BPM: un pulso cada 0,5 s)

| Tiempo | Escena                                                                                                                                                                                                    | Sonido                                                        |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 0–3    | Un punto cae por un hilo; al tocar el centro (1 s) se abren dos discos de luz. «Arranquemos.»                                                                                                             | Silbido que baja, golpe grave, brillo; pad solo               |
| 3–5    | Rieles de luz en abanico desde un punto de fuga. «Tu streaming,»                                                                                                                                          | Golpe y viento que sube                                       |
| 5–9    | Anillo con cuatro flechas que orbitan: «ahora». A los 7 s se vuelve estrella de cuatro puntas: «con aura»                                                                                                 | Ping, swoosh, subida hacia los 9 s                            |
| 9–11   | «AURA» hecha de líneas verticales que suben, con estelas y un barrido de luz. «STREAMING PREMIUM»                                                                                                         | Golpe; entran bajo y batería suave                            |
| 11–13  | Fondo violeta y teal, destello y «Portadas reales»; una píldora blanca se abre en tarjeta: «Hero de cine, con el logo de cada título»                                                                     | Brillo, pop, swoosh de salida                                 |
| 13–17  | Cinco puntos; un arco salta de uno a otro. «En el celu, la compu y la tele». Los puntos se vuelven líneas                                                                                                 | Un blip por punto y por salto; redoble hacia los 17 s         |
| 17–24  | Tramo claro: cuatro píldoras unidas por hilos — «Controlala con las manos», «Jugá Aura Flow con tu celu», «Armá una Watch Party», «Sumá racha y niveles»                                                  | Bombo en negras, palmas, bajo en corcheas; un pop por píldora |
| 24–27  | Un punto traza una línea que se cierra en una píldora de contorno: «Todo conectado.»                                                                                                                      | Respiro (Bm → A), barrido que sube, ping                      |
| 27–31  | Grilla de puntos, guías y círculos de construcción; el lápiz dibuja «flow aura», que a los 29 s toma su peso y su degradé. «Streaming con aura» · «MOBILE · DESKTOP · TV» · aviso de prototipo no oficial | Arpegio que sube, golpe y acorde final de Re a los 29 s       |

Música: Re mayor, Dmaj9 · Bm9 · Gmaj9 · A, pad de sierras filtradas, bajo, melodía de campana FM
(en terceras en el tramo claro) y batería suave con sidechain. Los efectos van por debajo.

## Comandos

Desde la raíz del repo (necesita Chromium con el paquete `playwright` y ffmpeg; no son dependencias
del proyecto):

```bash
node video/flow-aura-reel/render.mjs --stills --every=1   # hojas de contacto en out/stills
node video/flow-aura-reel/render.mjs --at=12.5            # un cuadro suelto
node video/flow-aura-reel/audio.mjs                       # solo el audio (out/flow-aura-reel.wav)
node video/flow-aura-reel/render.mjs                      # película completa → docs/media/flow-aura-reel.mp4
```

Vista previa en el navegador: servir esta carpeta y abrir `index.html?play` (espacio reproduce y pausa,
con el audio de `out/` si ya se generó) o `index.html?t=17.5` para ver un cuadro.

Antes de cada render completo, revisar un cuadro por segundo en las hojas de contacto. Si cambia un
texto o un tiempo de `film.js`, revisar que `audio.mjs` siga marcando el mismo momento.

La fuente Outfit (`fonts/`, licencia OFL en `fonts/OFL-Outfit.txt`) es la misma display de la app.
