# Aura Flow — documentación técnica

Juego de dibujo y adivinanza **cooperativo**: la TV es la pizarra y los celulares son los
controles. Prompt de producto completo en [AURA_FLOW_PROMPT.md](AURA_FLOW_PROMPT.md).

> Estado: **G6 — Contenido y meta** completa: packs de palabras en tres idiomas y Kids, resultados con votación y timelapse, galería local y reglas de XP, logros y misiones listas para el Aura Hub. Con G7 se suman robustez y seguridad: freno a la fuerza bruta, tokens firmados, moderación de nombres, pruebas de carga, accesibilidad y regulador de cuadros. G8 deja el servicio listo para producción (Docker + Fly.io) y el sitio estático capaz de jugar contra él.

## Arquitectura

```
Celulares / TV ──(RealtimeTransport)──► Gateway ──► Room ──► reduce() (máquina pura)
                  ws | memory              │          │
                                           │          └─ BoardLog (trazos), timers, tokens
                                           └─ validación zod, rate limit, entrada a salas
```

| Pieza                | Archivo                                           | Responsabilidad                                                            |
| -------------------- | ------------------------------------------------- | -------------------------------------------------------------------------- |
| Protocolo            | `lib/games/aura-flow/protocol.ts`                 | Esquemas zod de todos los mensajes y de la vista de sala; tipos inferidos  |
| Máquina de estados   | `lib/games/aura-flow/state-machine.ts`            | Reglas del juego. Pura: estado + comando + contexto ⇒ estado + eventos     |
| Puntaje / adivinanza | `scoring.ts`, `guess.ts`, `moderation.ts`         | Aura de equipo, combos, estrellas; comparación de intentos y filtro        |
| Tablero              | `board-log.ts`                                    | Registro de trazos de la ronda (checkpoints, deshacer, límites)            |
| Sala                 | `engine/room.ts`                                  | Capa impura: conexiones, tokens, timers, relay de trazos, checkpoints      |
| Gateway              | `engine/gateway.ts`                               | Entrada de conexiones, validación, rate limit, registro y barrido de salas |
| Transportes          | `realtime/ws-transport.ts`, `memory-transport.ts` | WebSocket con reconexión; servidor en memoria con el mismo Gateway         |
| Servicio             | `services/realtime/`                              | WebSocket (`ws`): origen, `maxPayload`, heartbeat, `/health`               |
| Dibujo               | `lib/games/aura-flow/stroke/`                     | Codec, geometría, grabador, modelo del tablero, renderer, FX, vista        |

El servicio WebSocket y el adaptador en memoria usan **el mismo `Gateway`**: lo que se prueba en
memoria es exactamente lo que corre en producción.

## Pantallas y rutas

| Ruta                       | Pantalla                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------------------- |
| `/games/aura-flow`         | Presentación: usar esta pantalla como pizarra o unirse con el celular                        |
| `/games/aura-flow/board`   | TV / pantalla anfitriona: lobby con QR y ajustes, pizarra en vivo durante la ronda, revancha |
| `/games/aura-flow/gallery` | Galería de la pantalla: dibujos guardados, timelapse y borrado                               |
| `/j`                       | Entrada manual del código de 4 letras                                                        |
| `/j/[code]`                | Celular: nombre y color, sala de espera, pad de dibujo, vista previa de la pizarra, salir    |
| `/api/aura-flow/lan`       | Solo desarrollo: IPs de la red local para armar el QR cuando la TV abrió `localhost`         |

La TV se maneja solo con flechas y OK: `useSpatialNavigation` (`lib/device/spatial-navigation.ts`)
mueve el foco al elemento más cercano en cada dirección. Mientras la pizarra está abierta, la app usa
la escala de TV (`data-device="tv"`: texto desde 24 px y margen de overscan del 5 %).

### Cliente de sala

`AuraFlowClient` (`lib/games/aura-flow/client/session.ts`) es la capa entre la UI y el transporte:

- **Entrar:** la TV crea la sala o vuelve a la suya con su token; el celular se une o se reanuda.
- **Persistencia:** los tokens viven en `localStorage` (`aura-flow:board`, `aura-flow:player:<código>`) junto con el último nombre y color. Recargar no pide los datos de nuevo.
- **Reconexión:** al reabrirse el WebSocket se vuelve a presentar solo. Los cierres de aplicación (4000–4999: sesión reemplazada, expulsión, salida, sala cerrada, abuso) son definitivos y no reconectan; así dos pestañas no se roban la sesión una a la otra.
- **Reloj:** estima el desfase con `ping`/`pong` para que la cuenta regresiva coincida en todas las pantallas.
- **Ciclo de vida:** construirlo no tiene efectos; `start()` conecta y `stop()` corta sin perder la sesión (React lo desmonta y remonta en modo estricto). La UI lo lee con `useSyncExternalStore`.

### Motor de dibujo

```
DrawPad (celular)                                 TV / quien adivina
  PointerEvent + coalesced ─► StrokeRecorder ─► stroke.chunk ─► Room ─► stroke.relay ─► BoardModel
        │                       (lotes ≤ 33 ms, cola offline)      │                         │
        └─► BoardModel local ─► BoardView                          └─ board.checkpoint ──────┤
              (sin esperar a la red)                                  (sync/undo/clear/reset) ▼
                                                                                       BoardView
```

- **Lienzo lógico 16:9** de 0 a 32767 por eje: el dibujo es idéntico en cualquier pantalla. El grosor es una fracción del ancho y se modula con la velocidad (largo del segmento) de forma determinista, así el celular y la TV pintan exactamente lo mismo.
- **Codec con deltas:** el primer par de cada lote es absoluto y el resto son diferencias (lotes independientes: perder uno no corrompe los demás). Los checkpoints codifican el trazo entero igual. Prueba de ida y vuelta sin pérdida con datos aleatorios.
- **Suavizado:** curvas cuadráticas entre puntos medios (cada punto registrado es el control). Se filtran los puntos a menos de ~0,1 % del ancho (temblor).
- **Tres capas de canvas** (`BoardCanvas`): _tinta_ incremental (cada segmento se pinta una sola vez; el borrador usa `destination-out`), _vivo_ (la punta provisoria y un cabezal luminoso, por cuadro) y _efectos_ (destello y partículas al terminar cada trazo). Solo se repinta todo con deshacer, limpiar, checkpoint o cambio de tamaño.
- **Interpolación en la TV:** cada lote se revela a lo largo de 2 cuadros, así la línea avanza continua aunque los lotes lleguen cada 33 ms. El bucle de cuadros corre solo mientras hay algo que animar.
- **Densidad de píxeles** acotada por tier (2 / 2 / 1,5 / 1) y a 2560 px de ancho por capa. Con `prefers-reduced-motion` no hay partículas.
- **Quien dibuja es dueño de su tablero:** pinta en el mismo evento, aplica deshacer y limpiar al instante e ignora los checkpoints `undo`/`clear` (ya los aplicó) y los `sync` mientras tenga trazos en vuelo. Los `reset` (nueva ronda, pasar) siempre se aplican.
- **Entrada:** eventos coalescidos (no se pierde detalle en trazos rápidos), punto predicho en la capa viva, captura del puntero y rechazo de palma básico (un puntero a la vez; con lápiz reciente, el dedo no dibuja; contactos enormes se ignoran). Ctrl/Cmd + Z deshace en desktop.

### Adivinanza

`judgeGuess` normaliza el intento (minúsculas, sin tildes ni signos, espacios simples y sin artículos al inicio en español, inglés y portugués: _el, la, un, the, a, an, o, os, uma…_; solo si después hay otra palabra) y lo compara con la palabra y sus **sinónimos** (`Word.synonyms`, por ejemplo `colectivo` / `bondi` / `micro`). Acepta el singular o plural simple palabra por palabra (`gatos`, `camiones`, `lápices`, `cities`, `limões`, `animais`). Es **"¡Casi!"** a 1 letra de distancia en palabras de 4 a 7 letras y a 2 en las más largas; las de menos de 4 exigen coincidencia exacta.

- El intento correcto **nunca se muestra como texto**: resuelve la ronda y aparece "¡Lo tenemos!" con el nombre de quien acertó.
- **Filtro de insultos** (`moderation.ts`, es/en/pt): compara palabra por palabra y tolera letras estiradas. Un intento bloqueado no llega a la TV y quien lo mandó recibe un aviso neutro (`guess_blocked`).
- **Anti-spam:** hasta 3 intentos por segundo por jugador (cubeta de tokens en la sala, `rate_limited`) y 120 caracteres.
- El cliente arma el **feed de la ronda** (`state.feed`) con intentos, "¡Casi!", pistas, pases, reportes y el acierto; se vacía al empezar otra ronda.

### Motion, FX y sonido

Cada animación orienta, da feedback o festeja; todas respetan `prefers-reduced-motion` y el tier de capacidad (`useBoardCapability`, que también acepta `?tier=lite|balanced|high|ultra` en la URL para comparar tiers).

| Momento          | TV                                                                                          | Celular                                         |
| ---------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Entrada al lobby | Orbes que caen y rebotan (`orb-land`)                                                       | Tu orbe aterriza al entrar                      |
| Inicio de ronda  | "Dibuja Ana" se revela detrás de una máscara de luz (`mask-reveal`)                         | La palabra de quien dibuja "carga" con un pulso |
| Trazo            | Cabezal luminoso con estela breve; destello y partículas al soltar                          | Igual, en el pad (efectos reducidos)            |
| Pista            | Cada letra nueva gira sobre su eje, en secuencia (`letter-flip`)                            | Igual                                           |
| Acierto          | Onda de luz desde el tablero, el dibujo "respira", los intentos se funden, Aura con resorte | Vibración a todos                               |
| ¡Casi!           | Vibración leve del tablero y cartel "¡Casi!"                                                | Vibración mínima a quien estuvo cerca           |
| Sin tiempo       | La tinta se apaga con un fundido y después se revela la palabra                             | Vibración                                       |
| Victoria         | Celebración 3D (React Three Fiber) en ultra/high; 2D en balanced; nada en lite              | Vibración larga                                 |

- **Celebración 3D:** dos mallas instanciadas (partículas de luz del aura y estrellas doradas), cargada con `React.lazy` (three.js no entra en el bundle hasta el final de la partida), 6,5 s y se desmonta. Sin WebGL o si la escena falla, cae a la versión 2D (canvas). Las partículas son deterministas por sala y partida.
- **Temporizador circular** en la TV que late en los últimos 10 segundos.
- **Sonido** (`lib/games/aura-flow/audio`): tonos sintetizados con Web Audio, sin samples (pentatónica, seno y triángulo). Cues: tinta, tictac de los últimos 10 s, entrada al lobby, pista, casi, acierto, tiempo agotado y victoria. La **TV es la banda sonora compartida**; el **celular solo da feedback personal** (acierto a quien acertó y a quien dibuja, "casi" a quien estuvo cerca, tictac a quien dibuja), así ocho celulares no suenan a la vez. Cada dispositivo guarda su mute y su volumen; el audio se habilita con el primer gesto (tap o tecla del control remoto).

### Palabras

Los packs viven en `lib/games/aura-flow/words/packs/*.json` y se validan con zod (`words/schema.ts`):

| Pack    | Palabras | Categorías | Notas                                                        |
| ------- | -------: | ---------: | ------------------------------------------------------------ |
| `es-AR` |      808 |         12 | Rioplatense: _bondi, mate, alfajor, colectivo, choclo_…      |
| `en`    |      585 |         12 |                                                              |
| `pt-BR` |      596 |         12 |                                                              |
| Kids    |      517 |         11 | `es-AR` con dificultad ≤ 2, sin conceptos ni temas sensibles |

Cada palabra tiene id estable, categoría, dificultad 1–3, **sinónimos** y una marca `sensible`
(nunca entra en Kids). En inglés y portugués, Kids filtra el pack base con la misma regla.
El idioma y Kids se eligen en los ajustes del lobby.

`pnpm words:check` (parte de `pnpm check`) valida mínimos por pack y por categoría, ids únicos,
minúsculas, sinónimos repetidos, duplicados con y sin tildes y choques entre palabras (que un
sinónimo de una sea otra palabra o su plural).

### Resultados, galería y meta

- **Historial de la partida:** cada ronda queda registrada (`GameResult.rounds`: palabra, quién dibujó y acertó, tiempo, pistas, si se pasó). Con eso la TV muestra **momentos**: el acierto más rápido, el mayor combo y el **mejor dibujo, votado por el equipo** desde los celulares (`drawing.vote`; un voto por persona, se puede cambiar).
- **Timelapse:** la sala guarda el dibujo final de cada ronda hasta la revancha (máximo 40). En resultados, la TV vuelve a trazar el mejor dibujo de principio a fin en ~6 s y en bucle; el celular pide los dibujos para votar (`drawing.get`, uno por vez).
- **Galería local:** solo se guarda si el equipo toca **"Guardar en la galería"**, con el aviso "Se guarda solo en esta pantalla". Vive en `localStorage` de la TV (24 dibujos, ~1,5 MB) y no viaja a ningún servidor. `/games/aura-flow/gallery` los muestra con timelapse y permite borrarlos.
- **Eventos de gamificación** (`lib/games/aura-flow/meta/`): el servidor arma un `GameReport` al terminar la partida (`EngineDeps.onGameEnded`) y de ahí salen `AURAFLOW_GAME_COMPLETED`, `AURAFLOW_WORD_SOLVED`, `AURAFLOW_PERFECT_ROUND` (sin pistas, sin pasar, en menos de 20 s) y `AURAFLOW_STARS_EARNED`. Nunca los calcula el cliente.
- **XP:** 40 por partida, 10 por palabra, 15 por ronda perfecta y 20 por estrella, con **tope diario de 300**. No cuenta una partida en soledad ni de menos de 2 rondas válidas, ni para quien se fue antes del final. Los invitados juegan igual y ven cuánto XP habrían sumado con una cuenta.
- **Logros** (_Primer trazo_, _Pincel de oro_: 10 rondas resueltas en menos de 20 s dibujando, _Equipazo_, _Maratonista_, _Lectura de mente_), **misión semanal** (3 partidas) y **cosméticos** (tintas, estelas, marcos y packs temáticos del pase de temporada; sin ventajas de juego).
- Hoy el servicio registra cada partida en sus logs (`telemetry.ts`, sin nombres ni palabras escritas). Con un perfil de una cuenta elegido en el celular, la pantalla de resultados acredita el XP a ese perfil (fase 9, respetando el tope diario y sin repetir partidas; ver [ACCOUNTS.md](ACCOUNTS.md#xp-de-aura-flow)). Validarlo en el servidor y sumar logros y misiones espera al motor de gamificación con el Aura Hub (fase 10).

### Rendimiento

- **Regulador de cuadros** (`fps-governor.ts`): mide en tramos de 500 ms; si la pantalla sostiene menos de 45 fps durante 2 s, todos los lienzos y la celebración bajan un tier (nunca vuelven a subir en la misma visita). Una pausa larga (pestaña oculta) no cuenta como lentitud. Con `?tier=` en la URL el tier queda fijo y el regulador no actúa.
- **Memoria estable:** una prueba juega 20 rondas con trazos y gente que entra y sale, y verifica que la sala no acumula conexiones, tokens, anti-spam ni trazos; la revancha suelta los dibujos y el historial.

### Jugar en la red local

`pnpm dev:all` y abrir la pizarra en la compu. Si se abrió como `localhost`, el QR apunta a la IP de
la red local (`/api/aura-flow/lan`), y el celular habla con el servicio realtime en esa misma IP,
puerto 4001. `next.config.ts` habilita los rangos privados en `allowedDevOrigins`.

## Máquina de estados

```mermaid
stateDiagram-v2
  [*] --> LOBBY
  LOBBY --> ROUND_INTRO: game.start (≥ 2 conectados)
  ROUND_INTRO --> CHOOSING: 3 s
  CHOOSING --> DRAWING: word.choose / 8 s (al azar)
  DRAWING --> REVEAL: acierto / tiempo / anulada por reportes
  REVEAL --> ROUND_INTRO: 5 s, quedan rondas
  REVEAL --> RESULTS: rondas completas / maratón sin chispas
  RESULTS --> ROUND_INTRO: game.start (revancha)
  ROUND_INTRO --> LOBBY: < 2 conectados
```

Reglas implementadas:

- **Turnos:** rota quien dibuja priorizando a quien dibujó menos y nunca dos veces seguidas si hay alternativa.
- **Rondas:** automáticas (2 por jugador, mínimo 6) o fijas (2–30). Maratón: sin límite hasta perder las 3 chispas.
- **Puntaje de equipo:** base por dificultad (100/150/220) + hasta 50 % por tiempo restante, × combo (+25 % por ronda seguida, tope ×2), −20 % por pista, −50 % si se pasó la palabra.
- **Estrellas:** 50/75/100 % del Aura de referencia (base + bonus de tiempo completo de cada ronda jugada).
- **Pistas:** 3 por partida. Los guiones se ven desde el inicio; cada pista revela una letra (primero la inicial) y nunca la palabra entera.
- **Pasar:** una vez por ronda, misma dificultad; el tablero se limpia.
- **Reportar trampa:** la ronda se anula sin penalidad cuando reporta la mitad (redondeada hacia arriba) de quienes adivinan.
- **Desconexiones:** quien dibuja tiene 10 s de gracia; si no vuelve, la ronda se reinicia con otra persona. El anfitrión pasa al siguiente conectado.
- **Relámpago:** 40 s por ronda y opciones de dificultad 1, 1 y 2.

### Seguridad del estado

- El servidor decide aciertos, puntaje, turnos y tiempos. Los mensajes fuera de fase o de rol se rechazan con un código de error.
- **La vista se redacta por cliente:** la TV nunca recibe la palabra antes de REVEAL; las opciones solo las ve quien dibuja. Lo verifica un test de propiedades (fuzz) en cada paso.
- **Tokens de reconexión firmados** con HMAC-SHA256 (`engine/tokens.ts`): 96 bits aleatorios + 96 bits de firma que atan el token a la sala y al rol (jugador o pantalla). Un token inventado o de otra sala se descarta antes de buscarlo, con comparación en tiempo constante. La sala además los registra para revocarlos al salir o ser expulsado. El secreto sale de `TOKEN_SECRET` (obligatorio en producción).
- La pantalla anfitriona también tiene token: sin él nadie puede volver a conectarse como TV (que puede expulsar, cambiar ajustes y empezar).
- **Fuerza bruta de códigos** (`engine/join-guard.ts`): cada código inexistente o token inválido cuenta como fallo para la IP de origen (detrás de Fly.io, `Fly-Client-IP` con `TRUST_PROXY=true`). Con 8 fallos en un minuto, esa IP queda bloqueada 5 minutos (`too_many_attempts`); el celular muestra "Demasiados intentos". Con 20⁴ códigos, recorrerlos es inviable.
- **Moderación:** intentos y **nombres** pasan por el filtro de insultos (es/en/pt, también con letras separadas: "F.U.C.K"); un nombre ofensivo se reemplaza por "Jugador N". Los **códigos de sala** que formen una mala palabra se descartan al generarlos.

### Demo estática (GitHub Pages)

`pnpm build:pages` exporta el sitio a `out/` sin servidor (`output: "export"`, `NEXT_PUBLIC_AURA_FLOW_DEMO=1`) y el workflow `Pages` lo publica en cada push a `main`, con el prefijo del repo (`NEXT_PUBLIC_BASE_PATH`).

- **Sin servidor de salas:** la pestaña de la TV corre el mismo `Gateway` en memoria y lo abre a las otras pestañas del navegador por `BroadcastChannel` (`realtime/broadcast-transport.ts`), un canal por código de sala.
- **Los "celulares" son ventanas** que abre el botón "Abrir un celular" del lobby. Cada pestaña guarda su token en `sessionStorage`, así varias pueden jugar a la vez y recargar sin perder el lugar.
- **El celular entra por `/j/?code=XXXX`**: un sitio estático no puede tener una página por código. Las rutas que necesitan servidor (`/j/[code]` y `/api/aura-flow/lan`) usan la extensión `.server.tsx` / `.server.ts` y solo entran en el build con servidor (`pageExtensions` en `next.config.ts`).
- Cache Components y Partial Prefetching se apagan en este build porque todavía no funcionan con `output: "export"`.
- Si se cierra o recarga la pestaña de la TV, la sala se pierde (vive en esa pestaña).

**Activar Pages (una vez):** en el repo, _Settings → Pages → Build and deployment → Source: GitHub Actions_, y volver a correr el workflow `Pages` desde _Actions_.

## Protocolo

Mensajes JSON con campo `type`, validados con zod en ambos extremos.

| Cliente → servidor                                    | Quién                    |
| ----------------------------------------------------- | ------------------------ |
| `ping`                                                | cualquiera               |
| `room.create`, `board.attach` (con token)             | TV / pantalla anfitriona |
| `join`, `resume`                                      | celular                  |
| `settings.update`, `game.start`, `player.kick`        | anfitrión o TV           |
| `profile.update`, `leave`                             | jugador                  |
| `word.choose`, `word.pass`, `stroke.*`, `board.clear` | quien dibuja             |
| `guess`, `hint.use`, `cheat.report`                   | quienes adivinan         |
| `drawing.vote`, `drawing.get` (en resultados)         | jugadores                |

| Servidor → cliente                                                                                     | Uso                                                        |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `welcome`                                                                                              | Rol, código, `playerId` y token (de jugador o de pantalla) |
| `room.state`                                                                                           | Vista completa redactada (tras cada cambio)                |
| `stroke.relay`, `stroke.ended`, `board.checkpoint`                                                     | Tablero en vivo y estado completo del dibujo               |
| `player.*`, `guess.*`, `hint.revealed`, `word.passed`, `cheat.reported`, `round.*`, `game.*`, `kicked` | Eventos para animaciones                                   |
| `drawing`                                                                                              | Dibujo final de una ronda (timelapse y votación)           |
| `pong`, `error`, `room.closed`                                                                         | Reloj, errores tipados, cierre de sala                     |

- **Coordenadas** enteras de 0 a 32767 en un lienzo lógico 16:9; hasta 256 puntos por lote; cada lote con `seq` para detectar pérdidas y duplicados.
- **Checkpoint** del tablero al entrar o reconectar, al deshacer o limpiar, y cada 5 s durante el dibujo si cambió (este último solo a la TV).
- **Relay:** la TV recibe cada lote apenas llega (30 Hz); los celulares de quienes adivinan, de a dos lotes unidos (~15 Hz, nunca más de 70 ms de espera).
- **Reloj:** cada vista trae `serverNow` y `phaseEndsAt`; el cliente corrige su desfase con eso (y con `ping`/`pong`).

## Límites

| Límite                              | Valor                                   |
| ----------------------------------- | --------------------------------------- |
| Jugadores por sala                  | 2 a 8                                   |
| Mensaje                             | 16 KB (`maxPayload`)                    |
| Rate limit por conexión             | ráfaga de 120, 60 mensajes/s            |
| Intentos de entrada fallidos por IP | 8 por minuto; después, 5 min de bloqueo |
| Intentos de adivinanza              | 3 por segundo por jugador               |
| Tráfico por sala (8 jugadores)      | ~32 KB/s dibujando sin pausa (tope 40)  |
| Trazos por ronda / puntos por trazo | 2 000 / 20 000                          |
| Sala inactiva                       | se cierra a las 4 h                     |
| Heartbeat                           | ping cada 15 s; sin respuesta se corta  |

## Despliegue

### Servicio realtime (Fly.io)

El servicio se empaqueta en un solo archivo (`pnpm build:realtime` → `services/realtime/dist/index.mjs`, con `ws` y `zod` adentro) y la imagen final solo lleva Node 22 Alpine y ese archivo (~62 MB, usuario sin privilegios, `HEALTHCHECK` sobre `/health`).

```bash
docker build -f services/realtime/Dockerfile -t aura-flow-realtime .
docker run -p 8080:8080 -e ALLOWED_ORIGINS=https://tu-app.example -e TOKEN_SECRET=$(openssl rand -hex 32) aura-flow-realtime
```

Primera vez en Fly.io (una sola vez, desde la raíz del repositorio):

```bash
flyctl apps create aura-flow-realtime        # o el nombre que quieras (y cambialo en fly.toml)
flyctl secrets set --config services/realtime/fly.toml \
  TOKEN_SECRET=$(openssl rand -hex 32) \
  ALLOWED_ORIGINS=https://tu-app.example,https://usuario.github.io
flyctl deploy . --config services/realtime/fly.toml --dockerfile services/realtime/Dockerfile
flyctl tokens create deploy --config services/realtime/fly.toml   # → secreto FLY_API_TOKEN en GitHub
```

Después, el workflow **Deploy realtime** corre los tests del juego, el bundle y una prueba de carga corta, y despliega en cada push a `main` que toque el servicio o la lógica compartida. Sin el secreto `FLY_API_TOKEN` el despliegue se omite con un aviso (el workflow queda en verde).

- **Una sola máquina, siempre encendida** (`min_machines_running = 1`, sin auto-stop): las salas viven en memoria. Para dimensionar: cada sala dibujando sin pausa genera ~32 KB/s de salida, y `pnpm load:test -- --rooms 20` corre 20 salas completas en un solo proceso con p95 de 2,3 ms trazo → TV.
- **Despliegues:** Fly manda `SIGTERM`; el servicio avisa `room.closed` a cada sala y cierra. Las partidas en curso se pierden: conviene desplegar fuera de horario.
- **Variables:** ver [`.env.example`](../.env.example). En producción `ALLOWED_ORIGINS` y `TOKEN_SECRET` son obligatorias (el proceso no arranca sin ellas); `TRUST_PROXY=true` ya viene en `fly.toml`.

### Sitio estático (GitHub Pages)

`pnpm build:pages` exporta el sitio a `out/`. El celular entra por `/j/?code=ABCD` (un sitio estático no puede tener una página por código).

| Variable del repositorio `AURA_FLOW_REALTIME_URL` | Resultado                                                                     |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| sin definir                                       | Demo en un solo navegador: la TV hospeda la sala y los celulares son ventanas |
| `wss://aura-flow-realtime.fly.dev`                | Se juega con celulares reales contra el servicio de Fly.io                    |

Con el servicio real, agregá el origen de Pages (`https://usuario.github.io`) a `ALLOWED_ORIGINS`.

## Desarrollo

```bash
pnpm dev:all          # Next.js (3000) + realtime (4001)
pnpm dev:realtime     # solo el servicio, con recarga
pnpm build:realtime && pnpm start:realtime
```

`NEXT_PUBLIC_REALTIME_URL` (opcional) apunta al servicio; por defecto `ws://localhost:4001`.
En desarrollo el servicio acepta orígenes de la red local, así se puede jugar con celulares reales.

## Tests

| Archivo                                           | Qué cubre                                                               |
| ------------------------------------------------- | ----------------------------------------------------------------------- |
| `tests/unit/aura-flow/state-machine.test.ts`      | Todas las fases, reglas, rechazos, redacción y fuzz con invariantes     |
| `tests/unit/aura-flow/gateway.test.ts`            | Partidas completas por el transporte en memoria con reloj manual        |
| `tests/unit/aura-flow/realtime-server.test.ts`    | Servicio WebSocket real: latencia, reconexión, origen, `maxPayload`     |
| `tests/unit/aura-flow/client-session.test.ts`     | Cliente de sala: entrar, reanudar, cortes, expulsión, sala cerrada      |
| `client-urls`, `lobby-helpers`                    | URLs del servicio y del QR, red local, navegación espacial, ajustes     |
| `tests/unit/aura-flow/stroke.test.ts`             | Codec (propiedad), geometría, grabador, modelo y vista con canvas falso |
| `tests/unit/aura-flow/client-drawing.test.ts`     | Dibujo de punta a punta en memoria: deshacer, limpiar, cortes, pasar    |
| `draw-input`                                      | Rechazo de palma, ids de trazo, nivel de efectos                        |
| `tests/e2e/aura-flow-lobby.spec.ts`               | TV (1920×1080, solo teclado) y 3 celulares (iPhone 14) reales           |
| `tests/e2e/aura-flow-drawing.spec.ts`             | Trazo celular → TV con latencia medida, deshacer, recarga, limpiar      |
| `protocol`, `guess-scoring`, `words-random-board` | Contrato, adivinanza, puntaje, palabras, aleatoriedad, tablero          |
| `tests/unit/aura-flow/audio.test.ts`              | Cues, motor de audio con contexto falso, qué suena en cada pantalla     |
| `tests/unit/aura-flow/celebration.test.tsx`       | Celebración por tier, partículas deterministas, letras que giran        |
| `tests/unit/aura-flow/words-packs.test.ts`        | Packs válidos, Kids sin sensibles, validador y elección por ajustes     |
| `tests/unit/aura-flow/meta.test.ts`               | Eventos, XP con tope diario, invitados, logros y semana de la misión    |
| `tests/unit/aura-flow/results-gallery.test.ts`    | Más rápido, mejor dibujo con desempate, galería local y sus límites     |
| `tests/e2e/aura-flow-game.spec.ts`                | Partida completa, votación, timelapse, guardar y abrir la galería       |
| `tests/unit/aura-flow/security.test.ts`           | HMAC contra `node:crypto`, tokens, fuerza bruta, nombres, configuración |
| `tests/unit/aura-flow/phone-relay.test.ts`        | Unión de lotes y relay a ~15 Hz hacia los celulares                     |
| `tests/unit/aura-flow/fps-governor.test.ts`       | Regulador de cuadros y bajada de tiers                                  |
| `realtime-server` (8 celulares)                   | WebSocket real: partida completa con 8 jugadores y reconexiones         |
| `gateway` (estabilidad)                           | 20 rondas con entradas y salidas sin que crezca la memoria de la sala   |
| `tests/e2e/aura-flow-a11y.spec.ts`                | axe (WCAG 2.1 AA) en TV y celular; también en partida y resultados      |
| `tests/e2e/aura-flow-performance.spec.ts`         | El regulador baja el tier con cuadros lentos en un navegador real       |
| `scripts/load-test.ts`                            | Carga: tráfico por sala y latencia con salas completas                  |

Medición local (200 lotes a 30 Hz, 8 puntos por lote): **p50 0,75 ms, p95 1,03 ms**, unos 197 bytes por lote.

**Carga** (`pnpm load:test`, 20 salas × 9 conexiones, quien dibuja sin pausa a 30 Hz con 8 puntos por lote y el resto adivinando): **~32 KB/s por sala** (tope 40 KB/s) y trazo → TV **p95 2,3 ms** en localhost. El script falla si alguna sala supera el tope.

Latencia visible trazo → TV en el e2e (localhost, desde que el celular pinta el punto hasta que la TV lo muestra, incluidos el lote de 33 ms y la interpolación): **p50 50 ms, p95 91 ms**.

## Decisiones de la G8

- **Bundle autocontenido en lugar de `node_modules` en la imagen:** la etapa final no instala nada, arranca en milisegundos y tiene menos superficie. El build usa el mismo lockfile que el resto del proyecto.
- **Fly.io con una máquina:** WebSocket de larga duración y estado en memoria encajan mejor en una VM persistente que en funciones serverless. Escalar horizontalmente queda en el roadmap (enrutar cada código de sala a su máquina).
- **El despliegue depende de un secreto, no de una rama:** así el repositorio sigue en verde para quien lo clone sin cuenta en Fly.io.
- **"Sitio estático" y "demo" son cosas distintas:** el sitio estático define cómo se arman las rutas; la demo, si hay servidor de salas. Pages puede ser cualquiera de las dos.

## Decisiones de la G7

- **HMAC en TypeScript puro** (`crypto/hmac.ts`, verificado contra `node:crypto`): el `Gateway` corre igual en Node y dentro del navegador (demo sin servidor), y Web Crypto solo es asíncrono. Reemplaza la decisión de la G1 de usar tokens opacos: ahora además de registrarse, se firman.
- **El freno cuenta fallos, no entradas:** quien entra bien no consume cupo, y un bloqueo no castiga a quien comparte la red con alguien que sí acierta.
- **Presupuesto de tráfico:** sacamos el `drawerId` repetido en cada lote, el checkpoint periódico va solo a la TV y los celulares reciben los lotes de a dos. De ~70 a ~32 KB/s por sala sin tocar la latencia de la TV.
- **axe encontró tres problemas reales:** `aria-label` en párrafos sin rol (código de sala y palabra enmascarada) y botones de jugador cuyo nombre accesible no empezaba con el texto visible (WCAG 2.5.3). Están corregidos.
- **El regulador nunca sube de tier** en la misma visita: subir y bajar alternadamente se nota más que quedarse en un tier un poco menor.

## Decisiones de la G6

- **Packs en JSON, generados desde listas legibles.** Las listas se escriben con un formato compacto (categoría, dificultad, sinónimos, marca de sensible) y se convierten a JSON validado; el JSON es la fuente que usa el juego y la que revisa `pnpm words:check`.
- **El "mejor dibujo" es del equipo:** lo vota el equipo y no da puntos individuales, para no romper el espíritu cooperativo. Las estadísticas de resultados tampoco rankean personas.
- **Los dibujos no se persisten en el servidor:** viven en memoria de la sala hasta la revancha. Guardarlos es una decisión explícita y local de la TV.
- **Las reglas de meta son puras y del servidor,** listas para conectarse al motor de gamificación de Flow Aura. Desde la fase 9, el celular acredita el XP de la partida al perfil de la cuenta elegido (con el tope diario); a los invitados se les muestra como vista previa.

## Decisiones de la G5

- **CSS y Web Animations en lugar de una librería de motion:** el proyecto todavía no tiene Motion instalado (llega con el design system, fase 2). Los momentos usan keyframes en `globals.css` y `element.animate` para la vibración del tablero; se pueden migrar sin cambiar la coreografía.
- **Los momentos salen del estado cuando se puede** (acierto y tiempo agotado se derivan de `REVEAL` + `outcome`): sobreviven a una recarga de la TV. Solo el "¡Casi!" depende de un evento.
- **Sonidos sintetizados:** cero archivos que descargar y garantía de originalidad. El tictac y la tinta se limitan para no saturar.
- **La celebración rodea a las estrellas, no las reemplaza:** las estrellas de los resultados son HTML (accesibles y nítidas); el 3D es el festejo de fondo.

## Decisiones de la G4

- **Las reglas ya estaban en la máquina de estados desde la G1**; la G4 sumó la adivinanza avanzada, la moderación, el anti-spam y toda la interfaz de la partida en la TV y el celular.
- **Pistas:** como la cantidad de letras se ve desde el inicio, la primera pista revela la primera letra y las siguientes, letras al azar.
- **Los sinónimos no viajan al celular** de quien dibuja: las opciones solo llevan texto, categoría y dificultad.
- **El anti-spam vive en la sala**, no en la máquina de estados: depende del reloj real y no cambia el estado del juego.
- **Pasar y reportar piden confirmación** porque cuestan puntaje o anulan la ronda.
- **Háptica:** el celular vibra al acertar y cuando se acaba el tiempo (`navigator.vibrate`, si existe).

## Decisiones de la G3

- **Sin presión del lápiz.** El grosor varía con la velocidad, no con la presión: la presión no viaja en el protocolo y haría que la TV y el celular pinten distinto. Queda en el roadmap.
- **Checkpoints con motivo** (`sync`, `undo`, `clear`, `reset`): quien dibuja puede ignorar los que ya aplicó sin que su pantalla salte hacia atrás.
- **El pad respeta el 16:9 de la TV** también en vertical, para que lo que se dibuja en el borde se vea en el borde. Se sugiere girar el celular para un lienzo más grande.
- **Máscara por casilleros** (`WordMask`): una raya por letra, así se cuentan de un vistazo.

## Decisiones de la G2

- **Token de pantalla.** En la G1 cualquiera con el código podía reconectarse como TV; ahora `board.attach` exige el token que se entregó al crear la sala.
- **El QR se genera en el cliente** con `qrcode` (módulos propios en SVG, oscuros sobre tarjeta clara para que lo lea cualquier cámara). Sin servicios externos.
- **Se puede entrar con la partida empezada**, como establece la máquina de estados: quien llega tarde se suma al equipo y le toca dibujar en la rotación.
- **El celular mantiene la pantalla encendida** (`Screen Wake Lock`) mientras está en la sala.
- **El botón y los ajustes eran propios de Aura Flow.** Desde la Fase 2 el juego usa el `Button` del design system (`components/ui/button.tsx`); el `secondary` pasó de superficie opaca a vidrio.
- **Arreglo transversal:** `cn` no conocía la escala tipográfica propia y descartaba el color de texto al combinarla (`text-bg text-lead` perdía `text-bg`). Ahora `tailwind-merge` la conoce.

## Decisiones de la G1

- **Reglas completas en la máquina de estados.** Pistas, pasar, chispas, modos, puntaje y reportes viven en la G1 porque son transiciones de estado; la G4 se concentra en la adivinanza avanzada (sinónimos, plurales, artículos, variantes regionales) y en el ajuste fino.
- **Tokens opacos en lugar de HMAC.** Un token aleatorio guardado en el servidor es igual de seguro, se puede revocar al expulsar y funciona también en el adaptador en memoria dentro del navegador, sin manejar secretos.
- **Pistas sobre guiones visibles.** La cantidad de letras se ve desde el inicio, así que las pistas revelan letras.
- **Reportes por mayoría.** Un solo reporte no alcanza para anular la ronda, para evitar abusos.

Pendiente para fases siguientes: ver `docs/ROADMAP.md`.
