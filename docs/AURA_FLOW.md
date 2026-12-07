# Aura Flow — documentación técnica

Juego de dibujo y adivinanza **cooperativo**: la TV es la pizarra y los celulares son los
controles. Prompt de producto completo en [AURA_FLOW_PROMPT.md](AURA_FLOW_PROMPT.md).

> Estado: **G2 — Lobby y emparejamiento** completa. La pizarra de dibujo llega en G3.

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
| Puntaje / adivinanza | `scoring.ts`, `guess.ts`                          | Aura de equipo, combos, estrellas; normalización y "¡Casi!"                |
| Tablero              | `board-log.ts`                                    | Registro de trazos de la ronda (checkpoints, deshacer, límites)            |
| Sala                 | `engine/room.ts`                                  | Capa impura: conexiones, tokens, timers, relay de trazos, checkpoints      |
| Gateway              | `engine/gateway.ts`                               | Entrada de conexiones, validación, rate limit, registro y barrido de salas |
| Transportes          | `realtime/ws-transport.ts`, `memory-transport.ts` | WebSocket con reconexión; servidor en memoria con el mismo Gateway         |
| Servicio             | `services/realtime/`                              | WebSocket (`ws`): origen, `maxPayload`, heartbeat, `/health`               |

El servicio WebSocket y el adaptador en memoria usan **el mismo `Gateway`**: lo que se prueba en
memoria es exactamente lo que corre en producción.

## Pantallas y rutas

| Ruta                     | Pantalla                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------- |
| `/games/aura-flow`       | Presentación: usar esta pantalla como pizarra o unirse con el celular                             |
| `/games/aura-flow/board` | TV / pantalla anfitriona: código, QR, equipo con presencia, ajustes, expulsar, empezar y revancha |
| `/j`                     | Entrada manual del código de 4 letras                                                             |
| `/j/[code]`              | Celular: nombre y color, sala de espera, anfitrión de respaldo, salir                             |
| `/api/aura-flow/lan`     | Solo desarrollo: IPs de la red local para armar el QR cuando la TV abrió `localhost`              |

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
- Tokens de reconexión opacos de 192 bits guardados en el servidor; se invalidan al salir o ser expulsado.
- La pantalla anfitriona también tiene token: sin él nadie puede volver a conectarse como TV (que puede expulsar, cambiar ajustes y empezar).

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

| Servidor → cliente                                                                                     | Uso                                                        |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `welcome`                                                                                              | Rol, código, `playerId` y token (de jugador o de pantalla) |
| `room.state`                                                                                           | Vista completa redactada (tras cada cambio)                |
| `stroke.relay`, `stroke.ended`, `board.checkpoint`                                                     | Tablero en vivo y estado completo del dibujo               |
| `player.*`, `guess.*`, `hint.revealed`, `word.passed`, `cheat.reported`, `round.*`, `game.*`, `kicked` | Eventos para animaciones                                   |
| `pong`, `error`, `room.closed`                                                                         | Reloj, errores tipados, cierre de sala                     |

- **Coordenadas** enteras de 0 a 32767 en un lienzo lógico 16:9; hasta 256 puntos por lote; cada lote con `seq` para detectar pérdidas y duplicados.
- **Checkpoint** del tablero al entrar o reconectar, al deshacer o limpiar, y cada 5 s durante el dibujo si cambió.
- **Reloj:** cada vista trae `serverNow` y `phaseEndsAt`; el cliente corrige su desfase con eso (y con `ping`/`pong`).

## Límites

| Límite                              | Valor                                  |
| ----------------------------------- | -------------------------------------- |
| Jugadores por sala                  | 2 a 8                                  |
| Mensaje                             | 16 KB (`maxPayload`)                   |
| Rate limit por conexión             | ráfaga de 120, 60 mensajes/s           |
| Trazos por ronda / puntos por trazo | 2 000 / 20 000                         |
| Sala inactiva                       | se cierra a las 4 h                    |
| Heartbeat                           | ping cada 15 s; sin respuesta se corta |

## Desarrollo

```bash
pnpm dev:all          # Next.js (3000) + realtime (4001)
pnpm dev:realtime     # solo el servicio, con recarga
pnpm build:realtime && pnpm start:realtime
```

`NEXT_PUBLIC_REALTIME_URL` (opcional) apunta al servicio; por defecto `ws://localhost:4001`.
En desarrollo el servicio acepta orígenes de la red local, así se puede jugar con celulares reales.

## Tests

| Archivo                                           | Qué cubre                                                           |
| ------------------------------------------------- | ------------------------------------------------------------------- |
| `tests/unit/aura-flow/state-machine.test.ts`      | Todas las fases, reglas, rechazos, redacción y fuzz con invariantes |
| `tests/unit/aura-flow/gateway.test.ts`            | Partidas completas por el transporte en memoria con reloj manual    |
| `tests/unit/aura-flow/realtime-server.test.ts`    | Servicio WebSocket real: latencia, reconexión, origen, `maxPayload` |
| `tests/unit/aura-flow/client-session.test.ts`     | Cliente de sala: entrar, reanudar, cortes, expulsión, sala cerrada  |
| `client-urls`, `lobby-helpers`                    | URLs del servicio y del QR, red local, navegación espacial, ajustes |
| `tests/e2e/aura-flow-lobby.spec.ts`               | TV (1920×1080, solo teclado) y 3 celulares (iPhone 14) reales       |
| `protocol`, `guess-scoring`, `words-random-board` | Contrato, adivinanza, puntaje, palabras, aleatoriedad, tablero      |

Medición local (200 lotes a 30 Hz, 8 puntos por lote): **p50 0,75 ms, p95 1,03 ms**, unos 197 bytes por lote.

## Decisiones de la G2

- **Token de pantalla.** En la G1 cualquiera con el código podía reconectarse como TV; ahora `board.attach` exige el token que se entregó al crear la sala.
- **El QR se genera en el cliente** con `qrcode` (módulos propios en SVG, oscuros sobre tarjeta clara para que lo lea cualquier cámara). Sin servicios externos.
- **Se puede entrar con la partida empezada**, como establece la máquina de estados: quien llega tarde se suma al equipo y le toca dibujar en la rotación.
- **El celular mantiene la pantalla encendida** (`Screen Wake Lock`) mientras está en la sala.
- **El botón y los ajustes son propios de Aura Flow** (`components/games/aura-flow/button.tsx`). Cuando exista el design system de Flow Aura (Fase 2), pasan a ser variantes.
- **Arreglo transversal:** `cn` no conocía la escala tipográfica propia y descartaba el color de texto al combinarla (`text-bg text-lead` perdía `text-bg`). Ahora `tailwind-merge` la conoce.

## Decisiones de la G1

- **Reglas completas en la máquina de estados.** Pistas, pasar, chispas, modos, puntaje y reportes viven en la G1 porque son transiciones de estado; la G4 se concentra en la adivinanza avanzada (sinónimos, plurales, artículos, variantes regionales) y en el ajuste fino.
- **Tokens opacos en lugar de HMAC.** Un token aleatorio guardado en el servidor es igual de seguro, se puede revocar al expulsar y funciona también en el adaptador en memoria dentro del navegador, sin manejar secretos.
- **Pistas sobre guiones visibles.** La cantidad de letras se ve desde el inicio, así que las pistas revelan letras.
- **Reportes por mayoría.** Un solo reporte no alcanza para anular la ronda, para evitar abusos.

Pendiente para fases siguientes: filtro de insultos y bloqueo de fuerza bruta de códigos (G7), pack completo de palabras (G6), adaptador multi-pestaña con `BroadcastChannel` (ver `docs/ROADMAP.md`).
