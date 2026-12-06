# Aura Flow — documentación técnica

Juego de dibujo y adivinanza **cooperativo**: la TV es la pizarra y los celulares son los
controles. Prompt de producto completo en [AURA_FLOW_PROMPT.md](AURA_FLOW_PROMPT.md).

> Estado: **G1 — Fundaciones de realtime** completa. Todavía no hay pantallas (llegan en G2 y G3).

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

## Protocolo

Mensajes JSON con campo `type`, validados con zod en ambos extremos.

| Cliente → servidor                                    | Quién                    |
| ----------------------------------------------------- | ------------------------ |
| `ping`                                                | cualquiera               |
| `room.create`, `board.attach`                         | TV / pantalla anfitriona |
| `join`, `resume`                                      | celular                  |
| `settings.update`, `game.start`, `player.kick`        | anfitrión o TV           |
| `profile.update`, `leave`                             | jugador                  |
| `word.choose`, `word.pass`, `stroke.*`, `board.clear` | quien dibuja             |
| `guess`, `hint.use`, `cheat.report`                   | quienes adivinan         |

| Servidor → cliente                                                                                     | Uso                                           |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| `welcome`                                                                                              | Rol, código, `playerId` y token de reconexión |
| `room.state`                                                                                           | Vista completa redactada (tras cada cambio)   |
| `stroke.relay`, `stroke.ended`, `board.checkpoint`                                                     | Tablero en vivo y estado completo del dibujo  |
| `player.*`, `guess.*`, `hint.revealed`, `word.passed`, `cheat.reported`, `round.*`, `game.*`, `kicked` | Eventos para animaciones                      |
| `pong`, `error`, `room.closed`                                                                         | Reloj, errores tipados, cierre de sala        |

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
| `protocol`, `guess-scoring`, `words-random-board` | Contrato, adivinanza, puntaje, palabras, aleatoriedad, tablero      |

Medición local (200 lotes a 30 Hz, 8 puntos por lote): **p50 0,75 ms, p95 1,03 ms**, unos 197 bytes por lote.

## Decisiones de la G1

- **Reglas completas en la máquina de estados.** Pistas, pasar, chispas, modos, puntaje y reportes viven en la G1 porque son transiciones de estado; la G4 se concentra en la adivinanza avanzada (sinónimos, plurales, artículos, variantes regionales) y en el ajuste fino.
- **Tokens opacos en lugar de HMAC.** Un token aleatorio guardado en el servidor es igual de seguro, se puede revocar al expulsar y funciona también en el adaptador en memoria dentro del navegador, sin manejar secretos.
- **Pistas sobre guiones visibles.** La cantidad de letras se ve desde el inicio, así que las pistas revelan letras.
- **Reportes por mayoría.** Un solo reporte no alcanza para anular la ronda, para evitar abusos.

Pendiente para fases siguientes: filtro de insultos y bloqueo de fuerza bruta de códigos (G7), pack completo de palabras (G6), adaptador multi-pestaña con `BroadcastChannel` (ver `docs/ROADMAP.md`).
