# Tráilers de Flow Aura

Dos tráilers promocionales con motion graphics, armados en [Remotion](https://www.remotion.dev)
sobre tomas grabadas de la app real (en modo demo).

| Tráiler              | Para quién                       | Duración | Salida                                  |
| -------------------- | -------------------------------- | -------- | --------------------------------------- |
| `FlowAuraTrailer`    | Quien mira: la app de streaming  | 0:50     | `remotion/out/flow-aura-trailer.mp4`    |
| `AuraFamiliaTrailer` | Familias: la sala de juegos Aura | 0:40     | `remotion/out/aura-familia-trailer.mp4` |

- **Formato:** 1920×1080, 30 fps, H.264 (yuv420p, CRF 18) con audio AAC estéreo.
- **Tempo:** 120 BPM en 4/4. Un compás dura 2 s (60 cuadros) y un pulso, 15 cuadros. Todo se
  corta en el pulso: `FlowAuraTrailer` son 25 compases y `AuraFamiliaTrailer`, 20.
- **Guion cuadro por cuadro:** [storyboard.md](storyboard.md). **Música final:** [suno.md](suno.md).

## Cómo rehacerlos

Hace falta Node 22, ffmpeg y un Chromium (el de Playwright sirve).

```bash
# 1. La app, exportada y servida tal como se publica (sin el servidor de desarrollo).
NEXT_PUBLIC_REALTIME_URL=ws://localhost:4001 pnpm build:pages
PORT=6300 BASE_PATH="" node scripts/serve-out.mjs &
pnpm exec tsx services/realtime/src/index.ts &   # solo para los juegos con celulares y Garabato

# 2. Las tomas (quedan en remotion/public/footage/: un .mp4 y un .json por toma).
node docs/trailer/captura/grabar.mjs            # todas (unos 40 minutos)
node docs/trailer/captura/grabar.mjs voz vuelo  # algunas
node docs/trailer/captura/grabar.mjs --lista    # qué tomas hay

# 3. Música y efectos provisorios, revisión y render.
cd docs/trailer/remotion
npm install
npm run musica                                  # public/audio/*.wav
npm run fotos                                   # cuadros sueltos en out/fotos/ para revisar
npm run render                                  # los dos MP4 en out/
npm run studio                                  # para retocar a mano en el navegador
```

`remotion/` es un paquete npm aparte (no es parte del workspace de pnpm) y está excluido del
`typecheck`, `lint`, `format` y `test` de la raíz. Su chequeo propio es `npm run typecheck`.

Si Remotion no puede bajar su Chrome (sin red), se le pasa uno local:
`REMOTION_CHROME=/ruta/a/chrome-headless-shell npm run render`. El render usa `--gl=swangle`
(WebGL por software) y 3 procesos en paralelo (`REMOTION_CONCURRENCY` lo cambia).

### Dónde se toca cada cosa

| Qué                                       | Dónde                                          |
| ----------------------------------------- | ---------------------------------------------- |
| Compases por escena y secciones musicales | `remotion/src/estructura.json`                 |
| Compases y pulsos → cuadros               | `remotion/src/guion.ts`                        |
| Cada escena                               | `remotion/src/escenas/flow.tsx`, `familia.tsx` |
| Placa final y avisos                      | `remotion/src/escenas/comun.tsx`               |
| Lista de tomas (si se suma una nueva)     | `remotion/src/clips.ts`                        |
| Música, efectos y "agachada" final        | `remotion/src/montaje.tsx`                     |
| Colores, tipografías y logo               | `remotion/src/tema.ts` (copiados de la app)    |
| Fondos, marcos, texto, cortinas, logo     | `remotion/src/piezas/`                         |

## Las tomas

Cada toma se graba con Playwright contra el export estático y deja un `.mp4` (30 fps, sin
audio) y un `.json` con sus **marcas**: el segundo exacto en que pasa algo (un clic, una
tarjeta, una respuesta). Las escenas se enganchan de esas marcas, así que si se regraba una
toma no hay que tocar tiempos a mano.

| Toma                                            | Qué graba                                                                                       | Equipo                | Modo       | Ritmo |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------- | ---------- | ----- |
| `inicio`                                        | Inicio: el hero, "Seguir viendo" y el puntero pasando por cuatro tarjetas que tiñen la pantalla | compu 1440×810 a 4/3x | screencast | 0,5   |
| `ficha`                                         | La ficha de "Concierto bajo la cordillera" y el clic en Reproducir                              | compu                 | screencast | 0,5   |
| `reproductor`                                   | El reproductor: velocidad 1,5x y el panel "Audio y subtítulos" (doblaje y subtítulos)           | compu                 | screencast | 0,5   |
| `vivo`                                          | La grilla de En vivo, canal por canal                                                           | compu                 | screencast | 0,5   |
| `celular`                                       | Inicio en el celular, con scroll                                                                | celu 390×844 a 2x     | screencast | 0,5   |
| `tele`                                          | Inicio en la tele, con el control remoto (flechas)                                              | tele 1920×1080        | screencast | 0,5   |
| `gestos`                                        | Control por gestos: "Así te ve el sensor" y el tutorial de las manos                            | compu                 | fotos      | 0,2   |
| `voz`                                           | Control por voz: "Te escucho", «buscá comedias» y los resultados                                | compu                 | screencast | 0,5   |
| `sala`                                          | La sala de juegos `/aura` en la tele                                                            | tele                  | screencast | 0,5   |
| `celulares-tv`, `-cel1`, `-cel2`                | Sabelotodo: la tele con el QR y el código, dos celulares que entran (Lola y Tomi) y responden   | tele + 2 celus        | screencast | 1     |
| `vuelo`, `autos`, `guantes`, `esquive`, `sable` | Los juegos con el cuerpo, jugados con teclado y mouse ("Jugar sin cámara")                      | juego 1280×720        | fotos      | 0,04  |
| `garabato-dibuja`, `garabato-adivina`           | Garabato: Ana dibuja en su pantalla y Beto adivina en la suya                                   | 2 compus              | screencast | 1     |
| `senas-mora`, `senas-chapita`                   | Señas: Mora dice "hola amigo" y Chapita "querés jugar" (recorte del personaje a 3x)             | compu                 | fotos      | 0,1   |

### Cómo se graba

- **Export estático, no el servidor de desarrollo:** es lo que se publica y anda más rápido.
  Todas las URLs llevan `?tier=high` para que el equipo no arranque en modo liviano (sin
  desenfoques) y el navegador está en `es-AR`, hora de Buenos Aires y tema oscuro.
- **Perfil demo:** antes de grabar se entra con "Seguir sin cuenta" y el perfil "Principal",
  y ese estado se reusa en todas las tomas. La intro animada y los sonidos se apagan.
- **Cámara lenta ("ritmo"):** la página corre más lento que el reloj real (se escalan
  `performance.now`, `Date`, los timers, `requestAnimationFrame`, las animaciones CSS por CDP y
  el `playbackRate` de los videos) y después se lleva a velocidad normal. Así se capturan
  suficientes cuadros aunque Chromium dibuje por software. Las escenas 3D van a 0,04 (25 veces
  más lento).
- **Dos modos de captura:** _screencast_ (CDP `Page.startScreencast`, con la hora de cada
  cuadro) para la interfaz, y _fotos_ (CDP `Page.captureScreenshot` en bucle) para 3D y canvas.
  En los dos casos los cuadros se acomodan a 30 fps exactos con ffmpeg (H.264, CRF 16).
- **WebGL por software:** Chromium con `--use-gl=swiftshader --enable-unsafe-swiftshader`.
- **Lo que se inyecta al grabar (CSS y scripts, sin tocar la app):** se ocultan los botones
  flotantes de voz y gestos y las barras de scroll; se fija el tipo de equipo (tele, compu,
  celu) porque el export lo pisa al hidratar; se reemplaza el video del reproductor por el arte
  del título (los streams de prueba son barras de color) y se bloquean los videos de internet;
  la cámara falsa de Chromium se cambia por un degradé suave; en la toma de voz, el
  reconocimiento de voz es simulado (la frase "buscá comedias" se inyecta como si se hubiera
  dicho). En la sala de Sabelotodo se oculta la línea con la dirección `localhost`.
- **Varias pantallas a la vez** (Sabelotodo, Garabato): cada pantalla es una pestaña con su
  propio contexto y las grabaciones arrancan y paran juntas, con las mismas marcas.

## Música

Las pistas de `public/audio/` son **provisorias**: las sintetiza `tools/musica.mjs` en
JavaScript puro (bombo, palmas, platillos, bajo, colchón, arpegios, campanas, reverb y eco),
siguiendo las secciones de `estructura.json`:

- `FlowAuraTrailer`: re menor (Rem – Sib – Fa – Do). Intro de colchón y arpegio mientras se
  escribe el logo, verso con bombo en negras, un compás de quiebre con redoble y subida antes
  del coro (el reproductor) y un final con golpe y acorde que se apaga bajo la placa.
- `AuraFamiliaTrailer`: fa mayor (Fa – Do – Rem – Sib), más luminosa y con campanas; baja a
  una sección suave en las señas y cierra con golpe.

La música se "agacha" (55 %) debajo de la placa final para que se lean los avisos. Los
efectos de interfaz (tick, select, open, success, coin, whoosh, intro) son las mismas
recetas de sonido de la app (`lib/sound/recipes.ts`); golpe, brillo y subida son propios del
tráiler. Para la música final, ver [suno.md](suno.md).

## Las voces

Los tráilers **no tienen voces grabadas** y no se simuló ninguna voz humana: todo lo cuenta
la tipografía cinética, con música y efectos. En la toma de control por voz, lo que se ve es la
interfaz de la app reaccionando a una frase inyectada; no suena ninguna voz.

Para sumar una locución haría falta:

1. Un texto de locución por tráiler (se puede partir de los títulos de storyboard.md),
   en español rioplatense y con voseo.
2. Una persona que la grabe, con su consentimiento y permiso de uso por escrito, en un lugar
   silencioso (WAV 48 kHz, 24 bits, sin música de fondo).
3. Ubicarla con `<Html5Audio>` en cada escena (como `Sfx` en `montaje.tsx`) y bajar la
   música unos 6 dB mientras se habla (sumando tramos a `agachar` en `estructura.json`).
4. Subtítulos quemados o un `.srt` aparte, para que se entienda sin sonido.

## Pendientes y cuidados

- **Licencia de Remotion:** Remotion es gratis para personas y para empresas de hasta 3
  empleados; una empresa más grande necesita una licencia de empresa
  (<https://www.remotion.dev/license>). Revisarlo antes de usarlo en serio.
- **Marca Flow:** Flow Aura es un prototipo de diseño **no oficial**, sin relación con Flow
  ni con sus dueños. Las dos placas finales lo dicen: "Prototipo de diseño no oficial, sin
  relación con Flow ni con sus dueños. Las marcas pertenecen a sus titulares." No publicar
  los tráilers como si fueran oficiales.
- **Arte y catálogo:** todo lo que se ve es el catálogo demo (títulos, canales y personas
  ficticios, con arte abstracto local). Si en algún momento la app muestra arte de TMDB o de
  terceros, esas imágenes tienen sus propios derechos y no se pueden usar en un tráiler sin
  permiso; hay que volver a grabar en modo demo.
- **Señas en borrador:** las señas de Mora y Chapita son un borrador, pendientes de revisión
  con la comunidad sorda. No es LSA certificada ni reemplaza a un intérprete; el tráiler lo
  dice así y no hay que prometer más.
- **Música provisoria:** se reemplaza por la pista final hecha con el prompt de
  [suno.md](suno.md), revisando los derechos de uso del plan con que se genere.
- **Versión vertical 9:16** (para redes y celulares): no está hecha. Habría que sumar una
  composición de 1080×1920 que reacomode los marcos (un dispositivo por vez) y achique los
  textos.
- **Detalles de la app vistos al grabar** (no se tocaron, se rodearon al capturar):
  - en el export estático, la hidratación da un error de React (#418) y el tipo de equipo
    vuelve a "compu" aunque se pida tele o celu;
  - con la compu a 1440 px de ancho, la barra de navegación compacta parte en dos líneas
    "En vivo" y "Mi Lista";
  - la sinopsis de "Distrito Neón" dice "de el Delta" (en vez de "del Delta").
- Las tomas (`.mp4`), el audio (`.wav`), `out/` y `node_modules/` no se versionan (están en
  `remotion/.gitignore`); los `.json` de las tomas sí.
