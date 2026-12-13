# Player y TV en vivo (fase 7)

## Rutas

| Ruta                      | Qué hace                                                            |
| ------------------------- | ------------------------------------------------------------------- |
| `/watch/[slug]`           | Película o serie a pantalla completa, sin la navegación principal.  |
| `/watch/[slug]?t=1&e=3`   | Ese episodio.                                                       |
| `/watch/[slug]?avance=42` | Arranca en el 42 % si el dispositivo no tiene nada guardado (demo). |
| `/live`                   | Guía de canales con filtros.                                        |
| `/live?canal=aura-uno`    | El canal en vivo, a pantalla completa (Atrás vuelve a la guía).     |

`/watch` se genera estático por título (como las fichas). El episodio y el punto de
reanudación salen de la URL y de `localStorage`, así que se deciden al hidratar: antes se ve
el fondo del título con un indicador de carga.

## Reproducción

`attachStream` (`components/player/stream.ts`) usa Shaka Player (chunk aparte, cargado a
pedido) para HLS y DASH siempre que haya Media Source, aunque el navegador tenga HLS nativo:
así hay pistas de audio, subtítulos y calidad. Sin Media Source (iPhone sin
`ManagedMediaSource`) el HLS va al `<video>` nativo; MP4/WebM van directo. Si en 20 s no
llegan los metadatos, la señal se da por caída y aparece "Reintentar".

El player:

- Controles propios que se ocultan a los 3,5 s sin actividad (no con pausa, panel abierto,
  arrastrando la línea de tiempo o con error).
- Línea de tiempo con lo descargado, burbuja de tiempo, flechas ±10 s y control remoto.
- Velocidad, doblaje y subtítulos con botón propio en la barra (ver abajo), calidad
  (automática o fija), pantalla completa, PiP y Media Session (teclas multimedia, pantalla
  bloqueada).
- Autoplay: si el navegador no deja reproducir con sonido, arranca mudo con "Activar sonido";
  si tampoco mudo, muestra un botón grande de play.
- Próximo episodio: aparece en los últimos 20 s con cuenta regresiva y arranca solo a los
  5 s del final; cambia de episodio con `history.replaceState` sin desmontar el player (sigue
  en pantalla completa).
- "Seguís desde 12:34" con "Desde el principio" al reanudar.

### Teclas

| Dispositivo | Teclas                                                                                                                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desktop     | `Espacio`/`K` pausa, `J`/`L` y ←/→ ±10 s, ↑/↓ volumen, `M` mudo, `F` pantalla completa, `C` subtítulos, `<`/`>` velocidad, `Esc` sale                                                              |
| TV          | Foco encerrado en el player; con los controles ocultos la primera tecla los muestra (←/→ saltan, ↑/↓ cambian de canal en vivo); teclas de medios, CH+/CH−, números y Back (cierra el panel o sale) |
| Mobile      | Tocar muestra u oculta los controles; doble toque a los costados ±10 s, al centro pausa. Play y ±10 s van grandes al centro. Sin botón de PiP (lo da el player del sistema)                        |

## Velocidad, doblaje y subtítulos

Los tres tienen control propio en la barra, siempre a la vista (no dependen de que el stream
traiga pistas):

- **Velocidad** (`player:speed`): una píldora con la velocidad actual ("1x"). Abre un panel
  con 0,5x · 0,75x · 1x · 1,25x · 1,5x · 1,75x · 2x; `<` y `>` bajan y suben un paso. Cada
  cambio muestra un aviso breve arriba ("1,5x"). El tono de las voces se conserva
  (`preservesPitch`). En vivo no hay velocidad: el botón no aparece y se reproduce a 1x aunque
  haya otra guardada.
- **Audio y subtítulos** (`player:language`): un panel de dos columnas.
  - **Doblaje**: una opción por pista de audio, con nombre legible ("Español
    (Latinoamérica)", "Inglés (original)") y variantes ("· Audiodescripción",
    "· Comentarios"). El original es el idioma original del título si el catálogo lo pasa
    (`originalLanguage`); si no, la pista `main` cuando el stream marca otras como `dub`; y
    con un solo audio, ese. Sin nada de eso no se marca ninguno. Con un solo audio el panel
    lo dice ("Este título tiene un solo audio").
  - **Subtítulos**: "Desactivados" y una opción por pista (las `caption` llevan "[CC]"; las
    forzadas no se listan). `C` los prende y apaga.
  - **Apariencia de los subtítulos** (al pie): tamaño S/M/L y fondo (sin fondo, translúcido,
    sólido). El player lo publica en `data-subtitle-size` y `data-subtitle-background`, y
    `globals.css` lo aplica a lo que dibuja Shaka (`.shaka-text-container`) y a los cues
    nativos (`video::cue`). "Sin fondo" usa un contorno (`-webkit-text-stroke` con
    `paint-order`), sin sombras; `::cue` no admite contorno, así que en el camino nativo queda
    solo la letra más pesada.
- **Calidad** sigue en el panel del engranaje, que aparece si el stream tiene más de una.

En TV todo se maneja con el control (navegación espacial; Back cierra el panel y devuelve el
foco al botón); en el celular los botones quedan en la barra, sin texto.

La lógica vive en `lib/player`: `tracks.ts` (nombres, original, CC, idioma preferido),
`playback.ts` (velocidades, pasos, formato) y `preferences.ts`. Las preferencias se guardan
por perfil en `localStorage` y valen para todos los títulos:

| Clave                 | Contenido                                                          |
| --------------------- | ------------------------------------------------------------------ |
| `flow-aura:subtitles` | `{ size: "s" / "m" / "l", background: "none" / "semi" / "solid" }` |
| `flow-aura:playback`  | `{ audio, text, speed }`: idiomas BCP 47 (`text: null` = apagados) |

Al cargar un stream se pide el audio guardado (sin preferencia, el idioma de la app) y se
prenden los subtítulos del idioma guardado si el título los tiene. No se sincronizan con la
cuenta: son del dispositivo.

`useActiveCueText(video, container)` (`use-media-state.ts`) devuelve el texto del subtítulo
que está en pantalla (Shaka o nativo), para lo que lo acompaña; el `<video>` se obtiene con
`onVideoElement`.

### Qué traen los streams de demo

Relevado de los manifiestos (`lib/content/mock/streams.ts`):

| Stream                        | Audio            | Subtítulos                             |
| ----------------------------- | ---------------- | -------------------------------------- |
| Sintel (DASH, Shaka assets)   | Uno, inglés      | nl, en, fr, de, it, pl, pt, ru, es, vi |
| Tears of Steel (DASH, TTML)   | Uno, inglés      | en, de                                 |
| Big Buck Bunny (HLS, Mux)     | Sin relevar (\*) | Sin relevar (\*)                       |
| Tears of Steel (HLS, Unified) | Sin relevar (\*) | Sin relevar (\*)                       |

(\*) No se pudieron leer sus manifiestos desde el entorno de desarrollo; el player muestra lo
que informe cada uno.

- **Doblaje**: ningún stream de demo relevado trae más de un audio, así que en la demo el
  panel muestra un solo audio ("Inglés (original)"). No se simula un doblaje. Con un stream
  de varios audios el panel los lista y cambia de pista (cubierto por los tests con un stream
  propio de dos audios).
- **Subtítulos**: si el stream no trae ninguno, el player carga aparte los de demostración
  (`DEMO_SUBTITLES`: `public/content/subtitles/demo.es.vtt` y `demo.en.vtt`, texto propio y
  genérico que no transcribe el video; se listan como "Español · demo"). Con Shaka van por
  `addTextTrackAsync`; en el camino nativo, como `<track>`. `VideoPlayer` los recibe en
  `fallbackSubtitles`.

## Cromo

Sin sombras: lo que se lee sobre el video sale de degradés, velos y vidrio.

- **Arriba**: degradé de cine, "volver" en un disco de vidrio, título y episodio (en vivo, la
  etiqueta al lado del título).
- **Abajo**: una barra flotante de vidrio (el vidrio va en una capa hermana) con la línea de
  tiempo y los controles en grupos separados por líneas finas: transporte (play en un disco
  blanco, ±10 s), volumen con su deslizador (desktop), "Siguiente episodio", velocidad, audio y
  subtítulos, calidad, PiP y pantalla completa.
- **Línea de tiempo** (`scrubber.tsx`): pista de 3 px que engorda con el puntero, el foco o al
  arrastrar; lo descargado, el avance con el degradé del aura, una estela hasta el puntero y
  una burbuja de vidrio con el tiempo. Con `chapters` (`VideoPlayer` y `Scrubber` lo aceptan;
  hoy el catálogo no trae capítulos) dibuja las marcas y suma el nombre a la burbuja.
- **Pulso central** al pausar o reproducir; al saltar 10 s, una onda de luz desde el borde.
- **Carga** (`player-spinner.tsx`): aro fino con un arco del aura. **Error** y **fin**: velo
  con un foco de luz y un panel de vidrio con ícono.
- **Próximo episodio**: tarjeta con la imagen, un aro de cuenta regresiva y "Siguiente en N".
- **Ocultar**: el cromo se desvanece (500 ms) y se desliza apenas; en pausa la imagen baja un
  punto.
- **TV**: controles grandes y foco bien marcado (disco blanco, anillo del aura en play).
- **Celular**: play y ±10 s grandes al centro de la pantalla (no en la barra, así cada control
  existe una sola vez), perilla siempre visible y la barra con menos botones.

`lib/player/progress.ts` guarda en `localStorage` (`flow-aura:progress`) un registro por
título: episodio, posición y duración. Se guarda cada 5 s reproduciendo, al pausar, saltar,
terminar, salir o esconder la pestaña; se recuerdan los 40 títulos más recientes y se
sincroniza entre pestañas. No se reanuda por debajo de 15 s y cuenta como visto al 95 % o en
los últimos 30 s.

`playTarget` decide adónde lleva "Reproducir": lo guardado en el dispositivo manda; si no hay
nada, la actividad del perfil demo (con `?avance=`); si lo guardado ya terminó, el player
elige el episodio siguiente o la película desde el principio. Lo usan el hero, la ficha, los
episodios y "Seguir viendo" (que muestra primero lo visto en el dispositivo).

## Señas

El botón «Señas» de la barra de controles (`useSignsToggle`) prende un recuadro con un
personaje que pasa a señas el subtítulo activo, sincronizado con la reproducción
(`components/signs/player-signs.tsx`, cargado aparte recién al prenderlo). Para leer los
subtítulos, `stream.ts` envuelve el dibujante de texto de Shaka con `tapTextDisplayer`: se
ven igual. Sin subtítulos lo avisa y ofrece señar desde el audio. No se prende sola. Las
señas son un **borrador sin revisar por la comunidad sorda** y no siguen la gramática de la
LSA: ver [SIGNS.md](SIGNS.md).

## TV en vivo

La guía (`components/live/live-guide.tsx`) usa la grilla determinista de
`lib/content/mock/epg.ts`: por canal, el programa en curso con su avance y los tres que
siguen. La señal en vivo se simula con un video en loop: `liveOffset` calcula dónde estaría
la emisión si el video se repitiera desde que empezó el programa, así cambiar de canal cae
"en el medio", como en la tele. Zapping con CH+/CH−, ↑/↓ (con los controles ocultos), los
botones del player o tecleando el número del canal.

## Tests

- Unitarios: `tests/unit/player/player.test.ts` (tiempos, episodios, progreso, destino de
  "Reproducir", atajos).
  `tests/unit/player/tracks.test.ts` (nombres de idiomas, original, CC, idioma preferido).
  `tests/unit/player/preferences.test.ts` (velocidades y preferencias guardadas).
  `tests/unit/player/language.test.tsx` (botones y paneles de velocidad, doblaje, subtítulos
  y apariencia; en vivo; texto del subtítulo en pantalla).
  `tests/unit/player/chrome.test.tsx` (cromo: encabezado, cada control una sola vez en
  desktop, celular y TV, carga, error, próximo episodio, en vivo y la línea de tiempo).
- e2e: `tests/e2e/player.spec.ts` en mobile, desktop y TV. Cortan los manifiestos a
  propósito (no dependen de la red ni de los códecs de CI): cubren abrir el player desde la
  ficha, el episodio de la URL, el error con "Reintentar", salir, la guía, abrir un canal,
  cambiar con el número y cerrar con Atrás. Los de velocidad, doblaje y subtítulos sí
  reproducen: sirven un stream propio de 24 s (`tests/e2e/media/aura-demo.mpd`, VP9 y Opus,
  audio en inglés `main` y en español `dub`, sin subtítulos) en lugar del de demo.

Pendientes en [ROADMAP.md](ROADMAP.md#fase-7-para-más-adelante).
