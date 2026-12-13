# Comandos de voz

La app se puede manejar hablando: ir a una sección, buscar, abrir o reproducir un título por
su nombre, mover el foco, elegir, volver y manejar el player (pausa, saltos, volumen, pantalla
completa). Funciona en desktop, mobile y TV, en español rioplatense y en inglés, y no
reemplaza a ningún otro control: el mouse, el tacto, el teclado, el control remoto y los
[gestos](GESTURES.md) siguen andando igual.

## Cómo se usa

El botón flotante **Voz** (abajo a la derecha, arriba del de Gestos; en el player, arriba a la
derecha junto con los controles) prende el micrófono. La primera vez el navegador pide
permiso. La tecla **V** hace lo mismo (el player usa espacio, K, J, L, M, F, C y las flechas;
V queda libre) y en TV el botón se enfoca con las flechas del control remoto y se prende con
OK.

Mientras escucha, arriba aparece un cartel chico (el HUD) con:

- unas barras que laten mientras el micrófono está abierto (quietas con movimiento reducido);
- lo que se va oyendo, en vivo;
- la orden que se entendió (**Ir a En vivo**, **Adelantar 30 s**) o, si no fue una orden, un
  aviso tranquilo: _No entendí «…»_ y cómo pedir ayuda;
- dos botones: **Qué puedo decir** (la ayuda) y **Dejar de escuchar**.

El HUD informa y no toma el foco: lo que se estaba usando sigue con el foco. Para lectores de
pantalla es una región `role="status"` (`aria-live="polite"`) que anuncia la orden entendida,
no cada palabra que se va oyendo.

Si la voz quedó prendida, sigue prendida al volver a entrar y al pasar de una pantalla al
player (se guarda en el dispositivo, `flow-aura:voice:prefs`). Se apaga con el botón, con V,
con la X del HUD o diciendo «dejá de escuchar».

Si el navegador no tiene reconocimiento de voz (Firefox, por ejemplo), el botón no aparece.

### La palabra «Aura»

Cualquier orden se puede decir sola («pausá») o llamando a la app primero («Aura, pausá»).
**Con un video sonando, «Aura» es obligatoria**: así lo que dicen en la película no dispara
comandos. El HUD lo avisa («Hay un video sonando: decí «Aura» antes…») y, si llega una orden
sin la palabra, responde _Decí «Aura» antes de la orden_ en vez de ejecutarla. Lo que no es
una orden se ignora en silencio.

- «Aura» sola también vale: el HUD contesta _Te escucho, decí la orden_ y la frase siguiente
  (dentro de los 6 segundos) cuenta como dicha con la palabra.
- Con el video en pausa o en silencio no hace falta.
- Se puede cambiar en la ayuda: **Con un video** (por defecto), **Siempre** o **Nunca**.
- El reconocimiento a veces escribe «Laura», «aula» u «ora»: valen igual.

## Qué se puede decir

No hay frases fijas: valen las formas rioplatenses («andá a», «buscá», «poné», «pausá»,
«volvé»), las neutras («ir a», «buscar», «pausa») y el nombre solo («en vivo»). Mayúsculas,
tildes, signos y muletillas («che», «por favor», «a ver», _please_, _can you_) no cuentan. La
app escucha en el idioma en el que está, pero entiende los comandos del otro como respaldo
(«play», «home», «pausá» en inglés).

| Qué hace                            | Español                                                           | English                                               |
| ----------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------- |
| Ir a Inicio                         | «inicio», «andá a inicio», «volver al inicio»                     | “home”, “go to home”                                  |
| Ir a En vivo                        | «en vivo», «andá a en vivo», «poné la tele», «canales»            | “live”, “go to live”, “live TV”                       |
| Ir a Buscar                         | «buscar», «ir a buscar», «abrí el buscador»                       | “search”, “go to search”                              |
| Ir a Aura (hub de juegos)           | «ir a aura», «juegos»                                             | “go to aura”, “games”                                 |
| Ir a Tu Aura (nivel, racha, logros) | «mi aura», «tu aura», «mis logros»                                | “my aura”, “my achievements”                          |
| Ir a Mi Lista                       | «mi lista», «favoritos»                                           | “my list”, “watchlist”                                |
| Ir a Kids                           | «kids», «niños», «chicos»                                         | “kids”                                                |
| Ir a Perfiles                       | «perfiles», «cambiar de perfil»                                   | “profiles”, “switch profile”                          |
| Ir a Cuenta                         | «cuenta», «mi cuenta», «ajustes»                                  | “account”, “settings”                                 |
| Abrir Aura Flow                     | «aura flow»                                                       | “aura flow”                                           |
| Ir a Watch Party                    | «watch party»                                                     | “watch party”                                         |
| Ir al sandbox de gestos             | «ir a gestos», «jugar con las manos»                              | “go to gestures”, “sandbox”                           |
| Buscar un texto                     | «buscá comedias», «buscar Ricardo Darín»                          | “search for comedies”, “find Ricardo Darín”           |
| Abrir la ficha de un título         | «abrí Distrito Neón», «abrir la ficha de …»                       | “open Distrito Neón”                                  |
| Reproducir un título                | «poné Distrito Neón», «reproducir …», «quiero ver …»              | “play Distrito Neón”, “watch …”                       |
| Volver (o cerrar el diálogo)        | «volver», «volvé», «atrás», «cerrar», «salir»                     | “back”, “go back”, “close”                            |
| Mover el foco                       | «arriba», «abajo», «izquierda», «derecha», «mové a la derecha»    | “up”, “down”, “left”, “right”, “move left”            |
| Elegir lo que tiene foco            | «seleccionar», «ok», «aceptar», «abrir», «dale»                   | “select”, “ok”, “open”, “this one”                    |
| Desplazar la página                 | «bajá», «subí», «al principio», «al final»                        | “scroll down”, “scroll up”, “top”, “bottom”           |
| Reproducir                          | «play», «reproducir», «seguí», «continuar», «sacá la pausa»       | “play”, “resume”, “continue”                          |
| Pausar                              | «pausa», «pausá», «poné pausa», «pará», «frená»                   | “pause”, “stop”                                       |
| Silenciar / activar sonido          | «silencio», «mute» / «activar sonido»                             | “mute” / “unmute”, “sound on”                         |
| Subir / bajar el volumen            | «subí el volumen», «más fuerte» / «bajá el volumen», «más bajo»   | “volume up”, “louder” / “volume down”, “turn it down” |
| Adelantar (10 s si no se dice más)  | «adelantar», «adelantá 30 segundos», «adelantá un minuto y medio» | “forward”, “skip ahead 30 seconds”, “fast forward …”  |
| Retroceder (10 s si no se dice más) | «retroceder», «volvé un minuto», «10 segundos atrás»              | “rewind”, “go back 10 seconds”, “10 seconds back”     |
| Pantalla completa                   | «pantalla completa» / «salir de pantalla completa»                | “full screen” / “exit full screen”                    |
| Siguiente episodio                  | «siguiente episodio», «próximo capítulo», «siguiente»             | “next episode”, “next”                                |
| Subtítulos (prende y apaga)         | «subtítulos», «activar subtítulos»                                | “subtitles”, “captions”                               |
| Cambiar de canal (en vivo)          | «canal siguiente», «canal anterior»                               | “next channel”, “previous channel”                    |
| Prender / apagar los gestos         | «activar gestos», «prendé los gestos» / «apagá los gestos»        | “turn on gestures” / “turn off gestures”              |
| Ayuda                               | «ayuda», «¿qué puedo decir?»                                      | “help”, “what can I say”                              |
| Apagar la voz                       | «dejá de escuchar», «apagá el micrófono»                          | “stop listening”                                      |

Los números valen en cifras y en palabras, en los dos idiomas: «10 segundos», «treinta y
cinco segundos», «dos minutos», «un minuto y medio», «medio minuto», _twenty five seconds_,
_a minute and a half_, _half a minute_. Un número sin unidad son segundos («adelantar 30»).

Las frases tienen que ser la orden entera: una palabra de orden dentro de otra frase («no sé
si pausar o seguir», «volver al futuro») no hace nada. Lo que se busca sí puede ser cualquier
cosa: «buscar volver al futuro» busca _volver al futuro_.

**Abrir y reproducir por nombre.** El catálogo que se puede buscar vive en la pantalla de
búsqueda (el índice se arma en el build y llega con esa página), así que «abrí …» y «poné …»
van ahí con el nombre; si el primer resultado empieza con lo que se dijo, se sigue de largo a
su ficha (o a su player). Si no es claro, quedan los resultados a la vista para elegir
(«abajo», «ok»).

## Privacidad

El reconocimiento lo hace **el navegador**, con la Web Speech API. En Chrome, Edge y Safari
eso puede significar que el audio del micrófono viaja al servicio de voz del fabricante del
navegador (Google, Microsoft, Apple) mientras la voz está prendida; es el navegador el que
pide el permiso y el que muestra que el micrófono está en uso.

Aura **no graba, no guarda y no envía** el audio ni lo que se dijo: el texto reconocido se
interpreta en el navegador, se muestra unos segundos en el HUD y se descarta. Lo único que se
guarda (en `localStorage`, en el dispositivo) es si la voz quedó prendida y cuándo pedir
«Aura». Con la voz apagada el micrófono está cerrado.

## Cómo está hecho

```
lib/voice               lógica pura, sin DOM, probada con frases
  ├─ commands.ts          interpretVoice() / parseVoiceCommand(): de la frase a un VoiceCommand
  │                       tipado. Normaliza, saca la palabra «Aura» (hasWakeWord) y las
  │                       muletillas, y prueba en orden: buscar, frases exactas (player, gestos,
  │                       volver, elegir, desplazar), foco, secciones, saltos y títulos.
  │                       VOICE_SECTIONS: cada sección con su ruta
  ├─ numbers.ts           parseNumber() y parseDuration(): cifras y palabras en es y en
  └─ store.ts             preferencias (prendida la última vez, cuándo pedir «Aura») en
                          flow-aura:voice:prefs y requiresWakeWord()
components/voice        micrófono, acciones y UI
  ├─ speech.ts            envoltorio de SpeechRecognition / webkitSpeechRecognition: soporte,
  │                       idioma, escucha continua con parciales, reinicio cuando el navegador
  │                       corta y errores con nombre
  │                       createSharedSpeechSession(): un solo reconocimiento repartido
  │                       entre los comandos de voz y Señas (SIGNS.md)
  ├─ voice-actions.ts     runVoiceCommand(): lo que cada orden hace en la app (router, foco,
  │                       desplazamiento, el <video> del player, los gestos)
  ├─ voice-owner.ts       un solo micrófono aunque haya dos controles montados
  ├─ copy.ts              textos en es y en, la ayuda y cómo se nombra cada orden
  └─ voice-control.tsx    <VoiceControl>: botón, HUD, ayuda, tecla V y el ciclo de escucha
```

- **Dónde se monta:** `<VoiceControl />` va en el dock flotante de `gesture-control.tsx`
  (todas las pantallas del shell) y `<VoiceControl standalone />` en `watch-screen.tsx`, porque
  el player vive fuera del shell: ahí el botón se ubica solo, arriba a la derecha, y aparece y
  desaparece con los controles del player (`data-controls`). Next deja el shell montado (oculto)
  debajo del player, así que puede haber dos controles a la vez: `voice-owner.ts` le da el
  micrófono al último que apareció y se lo devuelve al otro al salir.
- **Reconocimiento:** `continuous` + `interimResults`, en `es-AR` o `en-US` según el idioma de
  la app (`LOCALE_TAGS`). Los navegadores cortan solos por silencio o por tiempo: mientras la
  voz esté prendida, `speech.ts` vuelve a abrir (a los 250 ms, y cada vez más espaciado, hasta
  5 s, si sigue cortando sin oír nada). `not-allowed` y `audio-capture` apagan la voz y lo
  explican con un aviso; `network` reintenta y a la tercera se rinde; `no-speech` no es un
  error.
- **Del texto a la orden:** `normalize()` de `lib/search` (minúsculas, sin tildes ni signos) y
  después reglas por idioma. Las frases exactas son expresiones ancladas (la frase entera
  tiene que calzar), las secciones salen de una tabla de alias, los saltos aceptan solo verbos
  de salto, números y relleno, y lo que se busca o se abre conserva el texto original (con
  tildes y mayúsculas) para mostrarlo en el buscador.
- **Foco, elegir y volver:** las mismas acciones que los gestos (`moveFocus`, `selectFocused`,
  `goBack` de `components/gestures/gesture-actions.ts`): en TV mueven el foco de Norigin (el
  del control remoto) y en el resto, el vecino más cercano en esa dirección. «Volver» cierra el
  diálogo abierto o va a la pantalla anterior.
- **Player:** sobre el `<video>` de `[data-player]` (play, pausa, silencio, volumen de a 10 %,
  saltos acotados a la duración); los controles se actualizan solos porque leen los eventos del
  video. Subtítulos y canales mandan la misma tecla que el teclado o el control remoto;
  «siguiente episodio» hace clic en el botón del player.
- **HUD:** un portal al `body` (o al elemento en pantalla completa, que es lo único que se ve
  ahí) con `data-gesture-ui`: el foco de los gestos lo saltea. La ayuda es un `Sheet` del
  design system (abajo en mobile, al costado en desktop y TV).
- **Gestos:** «activar gestos» y «apagar gestos» usan `requestCamera()` y `releaseCamera()` de
  `hand-bus.ts`, igual que el sandbox.

## Límites conocidos

- **Pantalla completa por voz:** los navegadores solo dejan entrar a pantalla completa después
  de un toque o una tecla reciente. «Pantalla completa» lo pide igual, pero el navegador puede
  negarse; salir («salir de pantalla completa») siempre anda.
- **Chrome en Android** hace un sonido cada vez que el micrófono se reabre y a veces repite
  resultados en modo continuo; no hay forma de evitarlo desde la web.
- **Firefox** no implementa el reconocimiento: no hay botón.
- La ayuda se dibuja en el `body`: al pedirla en pantalla completa, se sale de pantalla
  completa para que se vea.

## Pruebas

- Unitarias (`pnpm exec vitest run tests/unit/voice`):
  - `commands.test.ts`: secciones, búsqueda, títulos, foco, player, saltos con números en
    cifras y palabras, la palabra «Aura», normalización, muletillas, el otro idioma como
    respaldo y lo que **no** es una orden, en español y en inglés.
  - `numbers.test.ts` (números y duraciones) y `store.test.ts` (preferencias).
  - `speech.test.ts`: la sesión de escucha con un `webkitSpeechRecognition` de mentira
    (parciales y finales, reinicio, espera creciente, errores, cambio de idioma).
  - `voice-control.test.tsx`: el componente en jsdom con ese mismo reconocimiento de mentira:
    botón, HUD, navegación, «Aura» con un video sonando, comandos del player sobre un
    `<video>`, ayuda, errores de permiso, tecla V y dos controles montados a la vez.
- End to end (`tests/e2e/desktop-voice.spec.ts` y `tv-voice.spec.ts`): `voice-helpers.ts`
  reemplaza `webkitSpeechRecognition` con `page.addInitScript` y el test "dice" las frases:
  «ir a buscar» navega, «buscá …» busca, «volver» regresa, «abrí …» llega a la ficha y «poné …»
  al player (donde la voz sigue prendida), la ayuda, la palabra «Aura», la tecla V, el inglés,
  el navegador sin voz y, en TV, el botón con el control remoto.
- Manual con micrófono de verdad: Chrome o Edge de escritorio, `/home`, botón **Voz**.
