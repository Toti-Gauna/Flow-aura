# Juegos (Aura)

"Aura" en la navegación principal es el **hub de juegos** (`/aura`). Cada juego vive en su
ruta, a pantalla completa y fuera de la navegación (como el player). La gamificación ("Tu
Aura": nivel, racha, logros) no vive acá: está en `/cuenta/aura` (ver
[GAMIFICATION.md](GAMIFICATION.md)).

Cada equipo documenta su juego en una sección propia de este archivo (al final).

## Rutas

| Ruta             | Qué es                                               |
| ---------------- | ---------------------------------------------------- |
| `/aura`          | Hub: juego destacado y una grilla por familia.       |
| `/games/<slug>`  | Cada juego (lo que diga `href` en el registro).      |
| `/games/memoria` | Memoria: parejas de pósters del catálogo.            |
| `/games/trivia`  | Trivia: diez preguntas del catálogo contra el reloj. |
| `/cuenta/aura`   | Tu Aura (gamificación), en el área del usuario.      |
| `/aura/wrapped`  | Tu año en Aura (sin cambios).                        |

## Registro

`lib/games/registry.ts` es la única lista de juegos (`GAMES`): `slug`, `href`, `kind`
(`phones | motion | online | solo`), nombre y bajada en español e inglés, jugadores, dos
colores, el **nombre** de un ícono de lucide y, opcional, `art`. Para sumar un juego: una
entrada en el registro y su página. Si usa un ícono nuevo, hay que agregarlo al mapa
`GAME_ICONS` de `components/games/hub/icons.ts` (un nombre que no está cae en el gamepad, y
`tests/unit/games/hub/icons.test.ts` falla hasta que se agrega).

## Hub (`/aura`)

`app/[lang]/(app)/(shell)/aura/page.tsx` (servidor) + `components/games/hub/`:

| Archivo          | Qué hace                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------- |
| `games-hub.tsx`  | La página: encabezado, juego destacado (`GAMES[0]`), atajos y una sección por familia.      |
| `game-card.tsx`  | Tarjeta: arte, nombre, bajada, etiqueta de familia y de jugadores. Link + foco de TV.       |
| `game-art.tsx`   | Arte generado: degradé con los dos colores, anillos de luz, ícono gigante y barrido de luz. |
| `art.ts`         | Textura opcional de la tarjeta (solo servidor).                                             |
| `icons.ts`       | Nombre de ícono → componente, e íconos de cada familia.                                     |
| `copy.ts`        | Textos (es/en): títulos de familia, etiquetas, jugadores.                                   |
| `game-shell.tsx` | Marco a pantalla completa que comparten los juegos (ver abajo).                             |
| `use-stored.ts`  | `useStoredString` + `notifyStored`: récords en `localStorage` sin saltos de hidratación.    |

- **Familias**, en el orden de `GAME_KINDS`: "Con los celulares de control", "Con el sensor
  de movimiento", "Online" y "De a uno". Una familia sin juegos no se dibuja.
- **Textura**: `gameArt()` usa `entry.art` si el registro la declara y, si no, mira en el
  servidor si existe `public/textures/games/<slug>.webp`. Sin archivo no hay URL: el
  navegador nunca pide una imagen que no está (nada de 404) y queda el arte generado.
- **Entradas**: las tarjetas son links (mouse, toque, Tab + Enter). En TV son elementos de
  la navegación espacial (`FocusableLink`, clave `game:<slug>`); el foco inicial cae en
  "Jugar" del destacado y cada sección es una fila de foco (`data-focus-row`). En el celular
  cada familia es una fila que se desliza con imán; en desktop y TV, una grilla. Voz y gestos
  funcionan como en el resto del shell (los links tienen nombre visible).
- **Sin sombras**: la profundidad sale de anillos finos, degradés y vidrio. El barrido de luz
  se apaga con `prefers-reduced-motion` y en capacidad `lite`.
- **Voz**: «ir a aura» y «juegos» abren el hub; «aura flow» abre ese juego (`lib/voice`).

### Marco de los juegos (`GameShell`)

No hay un `layout.tsx` común en `app/[lang]/(app)/games/` (cada equipo tiene su carpeta):
el marco es un componente. `GameShell` pone el `FocusRoot` (Back en TV vuelve a `/aura`), la
luz ambiente con los dos colores del juego, la barra con "volver a Aura", el nombre y un
lugar para acciones, y el contenido en `<main id="main">` respetando el área segura.

```tsx
<GameShell game={findGame("memoria")!} actions={<Marcador />}>
  …
</GameShell>
```

## Memoria (`/games/memoria`)

- **Lógica** (`lib/games/memoria/`, pura y con el azar por parámetro): `createDeck` y
  `createGame` (mazo mezclado, cada título dos veces), `flip` (la primera carta no cuenta
  jugada; la segunda sí; dos que no coinciden quedan a la vista hasta `hideMiss` o hasta la
  carta siguiente), `stars`, `score`, `isBetterRecord` y `formatClock`. `storage.ts` guarda la
  mejor marca por tamaño en `localStorage` (`flow-aura:games:memoria`).
- **Tamaños**: 4×3, 4×4 y 6×4. En pantallas angostas el mismo mazo va en 3 o 4 columnas
  (`narrowCols`); desde `sm` el tablero se ajusta al alto de la pantalla.
- **Pantalla** (`components/games/memoria/`): el mazo se reparte con la primera carta (nada
  al azar en el HTML del servidor). Cada cara tiene un degradé determinista con la paleta
  del título, su nombre y el año; el póster va encima y, si no carga, la carta se ve
  completa igual. Jugadas, reloj, mejor marca, celebración al ganar (estrellas, puntos,
  "nueva mejor marca") y reiniciar.
- **Entradas**: mouse y toque; teclado con Tab o flechas + Enter; control remoto en TV
  (navegación espacial). Cada carta anuncia su estado y un `role="status"` dice si hubo
  pareja. El giro 3D no se anima con movimiento reducido.
- **Sonidos** (`playSound`): `tick` al dar vuelta, `success` en pareja, `back` si no
  coinciden, `coin` al ganar.
- La página (servidor) pasa solo `slug`, `name`, `year`, `poster` y `palette` de los 30
  títulos más populares (`loadGameTitles`).

## Trivia (`/games/trivia`)

- **Preguntas** (`lib/games/trivia/questions.ts`): `generateQuiz` arma 10 preguntas, cada
  una sobre un título distinto, rotando cuatro tipos: año de estreno, género, "¿cuál es una
  serie/película?" y sinopsis con el nombre tapado (`maskName`). Siempre cuatro opciones y
  **una sola correcta**: los años de relleno son distintos entre sí y del real (y nunca
  futuros); el género de relleno no es uno que el título tenga (ni por id ni por nombre); en
  película-o-serie las otras tres son del tipo contrario; en sinopsis los otros títulos
  tienen otro nombre y no aparecen en el texto. Si un tipo no se puede armar con un título,
  se usa el siguiente.
- **Puntaje** (`scoring.ts`): 15 s por pregunta (`QUESTION_MS`); acertar da 100 + hasta 100
  por rapidez + 25 por cada acierto seguido después del primero (tope 100). Errar o quedarse
  sin tiempo corta la racha. `storage.ts` guarda la mejor partida
  (`flow-aura:games:trivia`).
- **Pantalla** (`components/games/trivia/`): inicio con reglas y récord, pregunta con aro de
  cuenta regresiva y avance de las 10, la respuesta marcada (sigue sola a los 2,6 s o con
  "Siguiente"), y el resultado con repaso pregunta por pregunta.
- **Entradas**: mouse y toque; teclas **1 a 4** para responder y Enter/Espacio para seguir;
  Tab + Enter; control remoto en TV (el foco va a la primera opción de cada pregunta).
- **Sonidos**: `select` al empezar, `success` / `error` al responder, `coin` al terminar.
- La página (servidor) pasa nombre, año, tipo, géneros, sinopsis y paleta de los 40 títulos
  más populares (`loadTriviaTitles`) y los nombres de los géneros.

## Salas con celulares de control (`lib/games/sala`, `components/games/sala`)

La pantalla grande (tele o compu) hospeda la partida y es la autoridad del juego; los
celulares entran con el código o el QR y son los controles. El servicio realtime (`/sala`)
no conoce ningún juego: reenvía entradas (celular → pantalla) y estados (pantalla → todos, o
a un solo jugador si es privado), guarda los lugares para reconectarse con un token y el
último estado para quien vuelve.

- `lib/games/sala/protocol.ts`: mensajes (zod), topes de tamaño (32 KB) y de ritmo.
- `lib/games/sala/relay.ts`: `SalaRelay` (lugares, reconexión, espera de 2 minutos a la
  pantalla, expulsar, cerrar).
- `lib/games/sala/client.ts`: socket con reconexión y una foto para `useSyncExternalStore`.
- `components/games/sala/use-sala.ts`: `useSalaHost(game)`, `useSalaInputs`, `useSalaSeat`
  (el comentario del archivo explica el uso).
- `components/games/sala/sala-lobby.tsx`: sala de espera con QR, código y jugadores.
- `components/games/sala/controller-screen.tsx` + `controllers.tsx`: la ruta `/c?sala=CODE`
  del celular y el control de cada juego, cargado a pedido.

Para sumar un juego con celulares: una entrada en `lib/games/registry.ts`, su control en
`controllers.tsx`, un motor puro con `publicView`/`privateView` y la pantalla con
`useSalaHost`. La pantalla valida cada entrada (¿es su turno?) antes de aplicarla.

Sin servicio realtime (el sitio estático sin `NEXT_PUBLIC_REALTIME_URL`) estas salas no
abren: la sala de espera lo avisa.

## Garabato (`/games/garabato`, online, 2 a 8)

Dibujar y adivinar, cada persona en su dispositivo. A diferencia de las salas, acá manda el
servidor (`lib/games/garabato/hub.ts`, en `/garabato`): guarda la palabra, lleva el reloj,
juzga los intentos, reparte el dibujo y da pistas de letras con el tiempo.

- Por turnos, quien dibuja elige entre tres palabras (15 s) y dibuja (45 a 100 s).
- Adivinar antes vale más (100 a 500, +50 a la primera persona); quien dibuja suma por cada
  acierto. Quien ya sabe la palabra chatea solo con quienes también la saben.
- Un corte no es irse: hay 12 s para volver al mismo lugar (token por pestaña) con el dibujo
  y el puntaje. La invitación es `/games/garabato?sala=CODE`.
- Reglas en `rules.ts`, protocolo en `protocol.ts`, cliente en `client.ts`, pizarra y
  pantallas en `components/games/garabato/`.

## Tests

- Unitarios: `tests/unit/games/memoria/engine.test.ts`, `tests/unit/games/trivia/trivia.test.ts`
  (con `seededRandom`: mazo, reglas, marcas; una sola opción correcta en 60 semillas, puntaje,
  récord) y `tests/unit/games/hub/icons.test.ts`.
- e2e: `tests/e2e/desktop-games.spec.ts` (el hub lista las cuatro familias y enlaza cada
  juego; Tu Aura se abre desde el usuario; Memoria da vuelta cartas con mouse y teclado;
  Trivia responde con el teclado) y axe en `desktop-a11y.spec.ts`.

<!-- Los demás juegos se documentan debajo, una sección `## <Juego>` por equipo. -->

## Kit de juegos con el sensor (`lib/games/motion`, `components/games/motion`)

Todo juego `motion` se arma sobre estas piezas (la API está documentada arriba de
`motion-stage.tsx` y de `input.ts`):

- **`lib/games/motion/input.ts`** (puro, con tests): `MotionInput` convierte cada cuadro de
  manos (y la cara) en `MotionControls`: `steer` (ángulo de la línea entre las dos palmas,
  como un volante; con una mano, su posición horizontal), `pitch` (altura de las manos contra
  el medio aprendido en el primer segundo), `throttle`/`boost` (manos hacia la cámara, con
  histéresis), `lean` (cabeza), `fists`, `present` y las dos `hands` (posición espejada 0–1,
  velocidad, puño/abierta). Suaviza con One Euro, tiene zona muerta, sostiene los valores
  320 ms si la mano se pierde y después vuelve al centro. `FallbackInput` da lo mismo con
  flechas/WASD + Espacio/Shift y con el puntero (mouse o dedo); `mixControls` los suma.
  También están las funciones sin estado `steerFromHands()` y `bodyLean()`.
- **`MotionStage`** (`motion-stage.tsx`): la carcasa a pantalla completa. Inicio (explica el
  juego y para qué es la cámara), cámara (con reintento y "Jugar sin cámara"), calibración
  con `SensorView`, cuenta 3-2-1, HUD (puntos, vidas, tiempo, barra, nota), pausa (Esc, P,
  puño quieto si `pauseGesture="fist"`, manos fuera de cuadro 2,6 s, pestaña oculta; se
  retoma mostrando las manos 1 s), final con récord por juego (`flow-aura:games:<slug>:best`),
  "Jugar de nuevo" y "Salir a Aura". Toma las manos (`captureHands`) mientras se juega. Fuera
  del shell no hay control por gestos montado: prende su propia cámara (`startHandCamera`) y
  la publica en `hand-bus`; adentro del shell usa la del control. Hooks: `useMotionGame()` y
  `useMotionControls()` (un ref que se actualiza en cada cuadro, sin re-render).
  - **Carteles**: una placa de vidrio oscuro con la luz del color del juego (`accent`), para
    que se lean encima de cualquier escena. El inicio muestra las dos formas de jugar, cada una
    con su pictograma ("Con la cámara" / "Teclado, mouse o dedo"), y los botones grandes.
  - **Cuenta 3-2-1**: el número dentro de un aro que se cierra con cada segundo y, al arrancar,
    un "¡Ya!" que se apaga solo.
  - **HUD**: el puntaje late con cada punto que entra; la nota (`note`: combo, racha, round) va
    en una pastilla del color del juego que late al cambiar; el reloj se pone rojo en los
    últimos 10 s.
  - **Final**: puntaje grande, insignia de "¡Nuevo récord!", las estadísticas en tarjetas y
    "Jugar de nuevo".
  - **`game.cue({ text, light, rgb })`**: un cartel que salta en el centro y un destello de luz
    sobre el juego, para las escenas que no dibujan en 2D (Vuelo: puntos de cada aro y choque;
    Autos: pasada finita, nitro y choque). `game.lite` avisa la capacidad `lite` (menos
    partículas). Con movimiento reducido no hay saltos y el destello queda casi apagado.
- **Escenas 3D** (`scene-kit.tsx`, solo desde chunks diferidos): `GameCanvas` (dpr 1–1,5,
  sin sombras, quieto en pausa o con la pestaña oculta, `SceneBoundary`),
  `GradientEnvironment` (reflejos sin HDR), `GlowSprites` (destellos aditivos instanciados) y
  `useGameScene()` (`use-game-scene.ts`): con WebGL y capacidad suficiente, 3D; si no,
  `MotionSceneNotice`. El movimiento reducido no apaga el juego: quita el giro, el zoom y el
  temblor de la cámara.
- **Texturas** (`textures.ts`): por nombre, generadas en canvas y reemplazables por archivos
  (`public/textures/manifest.json`). Ver [TEXTURES.md](TEXTURES.md).
- **Sonido** (`sound.ts`): `playSound()` (los que comparte con `lib/sound` salen por ese
  motor) y `EngineSound` (motor y viento sintetizados). Tecla **M** o el botón para callar.

## Vuelo (`/games/vuelo`)

Un avión por un fiordo sin fin, entre aros de luz. Lógica en `lib/games/vuelo/flight.ts`:

- El recorrido sale de una semilla y no se guarda: `terrainHeight(x, d)` (senos; el shader
  del terreno repite la misma cuenta en la GPU), `pathX(d)` (el eje del fiordo) y
  `ringAt(i)` (el aro número `i`: cada 62 u, siempre sobre el suelo, uno de cada seis dorado).
- `stepFlight(state, roll, pitch, dt)`: inclinación → velocidad lateral, manos arriba →
  trepa; la velocidad sube con la distancia (40 → 80 u/s) y cada aro da un impulso.
- **Puntaje**: 50 × combo (hasta ×8; dorado ×3) por aro, más la distancia. Errar un aro
  corta el combo.
- **Fin**: el combustible dura 26 s y cada aro lo recarga; tocar el suelo o el mar cuesta una
  de las 3 vidas (con 2,2 s de protección).
- `autopilot()` vuela solo detrás de los carteles (y prueba en los tests que se puede volar).
- Escena (`components/games/vuelo/`): cielo con sol y tres horas del día (una por partida),
  terreno facetado con niebla, mar con brillo del sol y espuma en la costa, nubes, aros con
  halo, avión de formas simples con estelas en las alas, cámara de persecución que se inclina.

## Autos (`/games/autos`)

Autopista nocturna de cuatro carriles, con curvas y tránsito. Lógica en
`lib/games/autos/race.ts`:

- `centerX(s)` es el eje de la ruta (y `curvature(s)` su curvatura): en las curvas el auto se
  va para afuera y hay que corregir. El guardarraíl frena, no saca vidas.
- Acelera solo (108 → 230 km/h con la distancia). **Nitro** (manos hacia la pantalla o
  Espacio): ×1,32 mientras dure la carga; se recarga sola y con cada pasada finita.
- **Tránsito**: hasta 10 autos más lentos, generados adelante con azar de semilla, nunca en el
  carril de los dos anteriores (siempre hay hueco).
- **Puntaje**: medio punto por metro + 100 × combo (hasta ×5) por pasar a menos de 3,3 m de
  un auto ("finito"). Chocar cuesta una de las 3 vidas, frena y da 2 s de protección.
- Escena (`components/games/autos/`): asfalto mojado (rugosidad + reflejos del entorno),
  líneas, guardarraíles con filo de neón, postes con su reflejo en la calzada, pórticos,
  edificios con ventanas encendidas, ciudad lejana, llovizna, velocímetro y cámara que abre
  el ángulo con la velocidad.

Tests: `tests/unit/games/{motion,vuelo,autos}` y `tests/e2e/desktop-motion-3d.spec.ts`
(teclado de respaldo, con SwiftShader).

## Juegos de mesa con celulares: Ludo y Generala

La tele (o la compu) es el tablero y la autoridad de la partida; cada celular entra con el
código (`/c?sala=CODE`) y es el control. Usan el marco de salas (`components/games/sala`,
`lib/games/sala`). Lo que comparten vive en `components/games/generala/`:

- `use-mesa.ts`: `useMesa` guarda el estado de la partida en la pantalla, lo publica (vista
  pública a todos, privada a cada jugador) y lo persiste en `sessionStorage`
  (`flow-aura:mesa:<juego>:<código>`): recargar la tele retoma la partida. `lock(ms)` marca
  que la pantalla está animando (las vistas salen con `locked` y no se toman entradas).
  `useGameRandom`: `Math.random`, o dados repetibles con `?seed=123` (para los e2e).
- `dice.tsx`: `Die3D` (cubo CSS 3D que rueda hasta el valor), `DieFace` (cara plana) y
  `useTumble` (el celular "rueda" un rato antes de mostrar el valor, a la par de la tele).
- `use-shake.ts`: agitar el celular (`devicemotion`, con permiso en iOS) y `buzz` (vibración).
- `podium.tsx`: podio final con "Jugar de nuevo" (misma sala, los conectados) y "Salir a Aura".

Las entradas de los celulares se validan con zod en el motor (`applyInput`) y además por
reglas (turno, fase, jugada legal). Si quien juega no responde, la pantalla juega por él
(Ludo: 20 s; Generala: 45 s; 3,5–4 s si está sin conexión). Sin sombras: degradés, filos y
luminancia.

### Ludo (`/games/ludo`, 2 a 4)

- Motor: `lib/games/ludo/board.ts` (grilla 15×15, pista de 52 casillas, pasillos, asientos) y
  `engine.ts` (`createLudo`, `roll`, `move`, `pass`, `autoPick`, `finishNow`, `publicView`,
  `privateView`, `applyInput`).
- Reglas: 4 fichas; con 6 se sale y se tira de nuevo; el tercer 6 seguido pierde el turno;
  capturar manda la ficha rival a su casa y da otro tiro; llegar a la meta (número justo)
  también; salidas y estrellas son seguras; dos fichas del mismo color forman un bloqueo que
  no se captura (no corta el paso). De a dos, esquinas opuestas. La partida sigue hasta que
  queda uno solo sin terminar (podio completo); "Terminar partida" la corta y ordena por avance.
- Pantalla (`components/games/ludo/ludo-screen.tsx`, `ludo-board.tsx` en SVG): el dado rueda,
  la ficha camina casilla por casilla, un solo movimiento posible se juega solo y sin jugadas
  pasa el turno. Control (`controller.tsx`): dado grande (o agitar), elección de ficha con lo
  que hace cada una (sale, avanza, captura, llega) y el avance de las propias.

### Generala (`/games/generala`, 1 a 6)

- Motor: `lib/games/generala/engine.ts` (`createGenerala`, `roll`, `hold`, `score`,
  `scoreFor`, `scoreOptions`, `autoCategory`, `standings`, vistas y `applyInput`).
- Reglas: hasta 3 tiros guardando dados; 1 al 6 (suma), escalera 20 (1-5, 2-6 o 3-4-5-6-1),
  full 30, póker 40, generala 50, doble generala 100 (solo con la generala ya anotada); +5
  servida en escalera, full y póker; cada categoría una vez, se puede tachar. La generala
  servida corta la partida solo si se prende la opción en la sala de espera (apagada por
  defecto). Termina con todas las planillas llenas; los empates comparten puesto.
- Pantalla (`generala-screen.tsx`): cinco dados 3D, los guardados marcados, y la planilla de
  todos. Control (`controller.tsx`): dados para guardar, "Tirar" (o agitar) y la planilla con
  los puntos que daría cada categoría libre.

Tests: `tests/unit/games/{ludo,generala}` y `tests/e2e/desktop-{ludo,generala}.spec.ts` (una
pestaña de tele y dos de celular; necesitan el servicio realtime).

## Juegos 2D con el sensor (Sable, Arquero, Ritmo, Esquive, Guantes, Globos)

Seis juegos sobre `MotionStage` que se dibujan en un `<canvas>` 2D. Todos comparten la misma
forma:

- **Lógica pura** en `lib/games/<slug>/` (azar con semilla, física, golpes, puntaje, curva de
  dificultad; arreglos fijos, eventos sin crear objetos) con tests en `tests/unit/games/<slug>/`.
- **Vista** en `components/games/<slug>/`: `<slug>-scene.ts` (una clase `Scene` que simula y
  dibuja), `<slug>-game.tsx` (textos es/en y `MotionStage`), `<slug>-screen.tsx` (carga
  diferida, solo en el navegador) y la página `app/[lang]/(app)/games/<slug>/page.tsx`.
- **Kit de lienzo** en `components/games/sable/kit/` (vive ahí por orden de llegada; se puede
  mudar a `components/games/motion`):
  - `canvas.ts`: `useScene()` (un solo `requestAnimationFrame`, que corre en la cuenta
    regresiva y jugando; en pausa dibuja un cuadro y para; `devicePixelRatio` ≤ 2), `Backdrop`
    (fondo horneado una vez por tamaño), `glowSprite`/`Particles`/`Ribbon`/`Popups` (luz aditiva
    sin objetos por cuadro; los carteles entran con un salto y llevan filo oscuro para leerse
    sobre fondos claros), `HudSync` y `namedImage()` (texturas 2D por nombre, ver
    `docs/TEXTURES.md`).
  - `Impact` (en `canvas.ts`): la respuesta a un golpe, igual en los seis juegos. `hit(fuerza,
rgb)` da un destello de luz, un temblor corto de cámara y, desde fuerza 0,5, una pausa de
    30 a 70 ms ("hit-stop"); `ring(x, y, radio, color)` abre una onda; `light()` es solo luz.
    `step(dt)` devuelve el `dt` de la simulación (0 durante la pausa). Aciertos comunes: 0,15 a
    0,3; choques y premios grandes: 0,6 a 1. Ritmo usa solo luz y ondas (ahí manda el compás) y
    Globos no pausa. Con movimiento reducido no hay temblor ni pausa.
  - `hands.ts`: `readHands()` pasa las manos del kit a altos de pantalla, con la posición
    anterior; sin manos ni puntero, las flechas mueven una mano virtual.
  - `audio.ts`: `AudioContext` propio (música de Ritmo, notas de Globos y Sable); respeta el
    silencio de la carcasa.
  - `stage-options.tsx`: selector de modo arriba al centro en los carteles (teclas 1, 2, 3).
- **Sin sombras**: la profundidad sale de degradados y de luz aditiva. Con movimiento reducido
  los destellos de pantalla quedan casi apagados y los carteles no se desplazan. En capacidad
  `lite` (`game.lite`) los estallidos usan menos partículas.
- **Tests e2e**: `tests/e2e/desktop-motion-2d.spec.ts` juega los seis con mouse y teclado. Los
  lienzos publican `data-target` (dónde está el blanco) para que el test pueda jugar.

| Juego   | Ruta             | Con la cámara                                                       | Sin cámara                                    |
| ------- | ---------------- | ------------------------------------------------------------------- | --------------------------------------------- |
| Sable   | `/games/sable`   | Mano rápida = tajo (≥ 1,1 altos/s). Varias auras en un tajo: combo. | Mouse/dedo rápido; flechas mueven la mano.    |
| Arquero | `/games/arquero` | Las manos son los guantes; acercarlas los agranda.                  | Mouse/dedo = un guante; flechas.              |
| Ritmo   | `/games/ritmo`   | Llevar la mano al parche cuando llega la nota.                      | Teclas D F J K; mouse/dedo sobre los parches. |
| Esquive | `/games/esquive` | Inclinarse (`controls.lean`, cara) y agacharse (cabeza más baja).   | Flechas ←/→ (o arrastrar) y ↓ para agacharse. |
| Guantes | `/games/guantes` | Golpe rápido, empuje o puño sobre el blanco; esquivar los anuncios. | Mouse rápido o clic sobre el blanco; flechas. |
| Globos  | `/games/globos`  | Cualquier mano revienta; dos manos, dos colores (1–2 jugadores).    | Mouse/dedo; flechas.                          |

### Sable

Auras que saltan en arco (`launchOrb`: suben hasta entre el 12 % y el 45 % de la pantalla). El
tajo es el segmento entre la posición anterior y la actual de la mano (`segmentHitsCircle`) y
solo corta por encima de `SABLE.bladeSpeed`. Cada aura vale 10 (+5 por cada una anterior del
mismo tajo); un tajo de 3 o más suma 10 por aura al cerrarse; la dorada vale 50. **Clásico**:
3 vidas, se pierde una por aura que cae o por bomba de estática. **Arcade**: 60 s, sin vidas,
la bomba resta 100. El récord se guarda por modo (`sable` y `sable-arcade`).

### Arquero

La pelota recorre `p` de 0 a 1 desde el punto del penal hasta el plano del arco
(`ballPosition`: perspectiva, comba y globo); un aro dorado marca dónde llega. Ataja el guante
que tapa el destino al llegar. 100 puntos por atajada, ×2…×5 cada 3 seguidas; 3 goles y
termina. Con los tiros, vuelan más rápido (1,7 s → 0,8 s), buscan los ángulos y, al final,
salen de a dos.

### Ritmo

Tres temas originales escritos como patrones de un secuenciador de semicorcheas
(`lib/games/ritmo/tracks.ts`: Brisa 96 BPM pentatónica mayor, Neón 118 BPM menor, Pulso 138
BPM dórico). `Sequencer` (`components/games/ritmo/synth.ts`) sintetiza bombo, redoblante,
platillo, bajo y melodía con osciladores y ruido, agendados sobre `AudioContext.currentTime`;
la posición del tema sale del mismo reloj (sin audio, de `performance.now()`), así que las
notas —que `buildChart` saca de la melodía— siempre caen con la música. Ventanas: perfecto
±80 ms, bien ±170 ms; con la cámara se compensan 70 ms. Precisión, combo y nota (S–D) al
final. En silencio se juega igual: el pulso late en el punto de fuga y en los parches.

### Esquive

Túnel de neón en primera persona: el mundo se corre al revés que el cuerpo, así que el hueco
queda en el centro cuando estás alineado. Paredes con hueco (inclinarse) y vigas rosas
(agacharse). 10 puntos por pared (×2…×5 cada 5 seguidas), 50 por esquirla; 3 choques. Agacharse
usa `HeadTracker` (`components/games/esquive/head.ts`), que escucha el mismo seguimiento de
cara de la carcasa y compara la altura de la cabeza con la del primer segundo; sin cara, sirve
bajar las manos o la flecha abajo.

Las paredes son rejas de láser con una puerta de luz (el hueco) y las vigas, una reja rosa con
filo amarillo; la nave se ladea hacia donde te movés, se aplasta al agacharte y titila con el
escudo; desde el punto de fuga salen líneas de velocidad (no con movimiento reducido ni en
`lite`).

### Guantes

Tres rounds de 45 s con 8 s de descanso. Blancos rojos (izquierda) y violetas (derecha): pegar
es entrar al blanco con la mano rápida, empujándola hacia la cámara o con el puño cerrado; con
la mano del color vale ×1,5. Cada 6–10 s se anuncia un golpe 1,15 s antes: viene de un costado
(inclinarse al otro) o alto (agacharse). No se pierde: al final muestra golpes, precisión,
esquives y energía.

La escena es un ring de noche (focos, tribuna, cuerdas y postes de los dos colores) con un
**entrenador**: un robot de práctica de diseño propio que flota en el medio y sostiene las
manoplas (los blancos) con los brazos; mira al blanco, retrocede con cada golpe y el núcleo del
pecho muestra el multiplicador del combo. El golpe anunciado es su guante ámbar, que viene
desde su lado y crece, con tres flechas que indican hacia dónde ir. Tus manos son dos guantes
de boxeo (rojo y violeta). Guantes, manoplas y robot se hornean una vez en sprites.

### Globos

Para los más chicos: 90 s, sin vidas ni castigos. El toque perdona (30 % más que el globo, más
el radio de la mano). Cada globo suena con una nota de pentatónica según dónde está (grave a
la izquierda, agudo a la derecha); el globo estrella revienta a los vecinos. Al final:
"¡Reventaste N globos!".

### Pendiente en el kit (`MotionStage`)

- No hay lugar para opciones en el cartel de inicio (se resolvió con `StageOptions`, que no
  entra en el foco del control remoto de la TV).
- Los controles no traen la altura de la cabeza (se resolvió con `HeadTracker`).
- Con la cámara, la carcasa pausa si no ve manos durante 2,6 s, aunque el juego use solo el
  cuerpo (Esquive pide dejar una mano a la vista).
- `sound.ts` no expone su `AudioContext` (los juegos 2D usan uno propio).

## Juegos de sala donde la tele es la autoridad: Gran Barrio, Sabelotodo y Ruleta del Saber

Los tres usan las salas con celulares (`components/games/sala`): la tele abre la sala
(`useSalaHost`), guarda el estado de la partida, **valida con zod** cada entrada que llega de
un celular y publica una vista pública (`sala.send`) y una privada por jugador (`sala.sendTo`).
Los celulares solo dibujan la última vista y mandan intenciones.

- **Motor puro** en `lib/games/<slug>/engine.ts`: máquina de estados sin `Math.random` ni
  `Date.now` (entran por `Ctx = { random, now }`). Una entrada ilegal devuelve **el mismo
  estado** (misma referencia). `publicView` y `privateView` arman lo que viaja.
- **Piezas comunes** en `components/games/gran-barrio/host-kit.tsx`: `useHostGame` (el estado
  vive en un ref y se guarda en `sessionStorage` como `flow-aura:<slug>:<código>`: si la tele
  se recarga, recupera la sala y la partida), `useRemaining` (reloj; en el celular se corrige
  con la hora de la tele que viaja en la vista), `OptionGroup` (opciones de la sala de espera),
  `TimeBar`, `Podium` y `buzz` (vibración).
- **Relojes**: cada fase tiene vencimiento y una acción automática, así un celular dormido no
  frena la partida. Si quien tiene que jugar está desconectado, se espera 6 s en vez del reloj
  entero. Quien se reconecta vuelve con el mismo id y recibe su última vista (la guarda el
  relay).
- **Sin sombras**: profundidad con degradados, filos de 1 px (`inset-ring`, `outline`) y vidrio.
- Las páginas (`app/[lang]/(app)/games/<slug>/page.tsx`) son Server Components con
  `localizedMetadata` y cargan la pantalla con `next/dynamic` (`ssr: false`) desde
  `components/games/<slug>/loader.tsx`.
- Tests: `tests/unit/games/{gran-barrio,sabelotodo,ruleta}` y
  `tests/e2e/desktop-{gran-barrio,sabelotodo,ruleta}.spec.ts` (una tele y dos o tres celulares
  en contextos separados; necesitan el servicio realtime).

### Gran Barrio (`/games/gran-barrio`, 2 a 6)

Juego **propio** de comprar y negociar: armar el mejor barrio de una ciudad rioplatense
imaginaria. Nombres, tablero, cartas, fichas y reglas son originales.

- **Tablero** (`lib/games/gran-barrio/board.ts`): un **anillo de 28 casilleros** alrededor de
  la plaza: 18 locales en 6 cuadras de 3 (Puerto, Estación, Mercado, Parque, Río, Mirador),
  3 líneas de colectivo, 2 servicios, 3 Sorpresas, **La Plaza** (salida; sueldo de $200 al
  pasar) y **La Siesta**. Se dibuja en SVG como un mapa nocturno (`board.tsx`); textura
  opcional `gran-barrio-board` (ver [TEXTURES.md](TEXTURES.md)).
- **Plata**: cada jugador arranca con $2.000. `sum(cash) + bank` no cambia nunca (test).
- **Turno**: tirar dos dados desde el celular y avanzar. Local libre: comprar o mandarlo a
  **subasta** entre los demás (+10 / +50 / paso, 10 s que se reinician con cada oferta). Local
  ajeno: pagar alquiler (precio ÷ 10; ×2 con la cuadra completa; ×4, ×9, ×16 con puesto, local
  y galería). Colectivos: $30 / $70 / $150 según cuántos tenga el dueño. Servicios: dados ×5
  (uno) o ×12 (los dos). Dobles: se vuelve a tirar; al tercero, a La Siesta.
- **La Siesta**: quien cae (o es mandado) pierde el próximo turno, o paga $50 para despertarse.
- **Mejoras**: con la cuadra completa y sin hipotecas, hasta 3 niveles por local ($50 a $175
  según la cuadra); el banco recompra a mitad de precio. **Hipoteca**: la mitad del precio;
  levantarla cuesta un 10 % más; un local hipotecado no cobra.
- **Trueques**: en su turno, un jugador ofrece (un local y/o plata) por (un local y/o plata);
  el otro acepta o rechaza en su celular (30 s). No se truequean locales de cuadras con mejoras.
- **Sorpresas**: 24 cartas (cobros, gastos, movimientos, cumpleaños, feriado sin alquileres,
  inspección por mejora…).
- **Final**: duración elegida en la sala de espera (corta 12 rondas, media 20, larga hasta que
  quede uno). Gana el mayor patrimonio (efectivo + locales, los hipotecados a la mitad, +
  mejoras). Quien no puede pagar vende, hipoteca o quiebra (sus locales pasan al acreedor o
  vuelven al banco) y sigue mirando.
- **Tele**: tablero con fichas que caminan (mate, bici, perro, pelota, guitarra, paraguas),
  marcas de dueño, puntos de mejora, panel de jugadores, registro y, en el centro, el panel de
  lo que pasa (compra, subasta, carta, pago, trueque). **Celular**: efectivo, botón grande de
  lo que toca, subasta, trueque y mis locales por cuadra con sus acciones.

### Sabelotodo (`/games/sabelotodo`, 2 a 8)

Quiz del living: la pregunta y las 4 opciones salen en la tele; cada celular tiene cuatro
botones grandes (color + forma + letra).

- **Banco** (`lib/games/sabelotodo/questions.{es,en}.ts`): 168 preguntas originales en
  español e inglés (mismas preguntas, mismo orden; 21 por categoría: cine y series, ciencia,
  geografía, deportes, música, naturaleza, historia, Argentina y Latinoamérica). Cada entrada
  es `[pregunta, correcta, distractor ×3]`; el motor mezcla las opciones con el azar inyectado.
- **Partida**: 10, 15 o 20 preguntas, de una categoría o de todas, sin repetir. Cada pregunta:
  4 s para leerla, 20 s para responder (o hasta que contesten todos) y el revelado (correcta,
  cuántos eligieron cada opción y posiciones con subas y bajas).
- **Puntaje**: 500 por acertar + hasta 500 por velocidad; racha: +100 por cada acierto seguido
  después del primero (tope +500); la última pregunta vale doble.
- **La respuesta no se filtra**: el estado con la correcta queda en la tele. Ni la vista
  pública ni la privada la incluyen antes de `reveal` (tests). Cuenta solo la primera respuesta
  de cada jugador; las que llegan tarde o para otra pregunta se descartan.
- Quien entra con la partida empezada juega desde la pregunta siguiente.

### Ruleta del Saber (`/games/ruleta`, 2 a 6)

Trivia por turnos con ruleta, de diseño propio. Reusa el banco de Sabelotodo con seis
categorías (cine y series, ciencia, geografía, deportes, música, historia).

- **Turno**: quien juega gira desde el celular; la ruleta de la tele (SVG, 7 gajos) frena en
  una categoría o en el **Comodín**. Responde en su celular (4 opciones, 20 s); el resto ve la
  pregunta en modo espectador.
- Si acierta, sigue girando. A los **3 aciertos seguidos**, o si sale el Comodín, elige una
  categoría que le falte y juega **por su insignia**. Si falla, pasa el turno.
- Gana quien junta las 6 insignias (partida corta: 3).
- La respuesta correcta viaja recién en `reveal`, para todos por igual.
