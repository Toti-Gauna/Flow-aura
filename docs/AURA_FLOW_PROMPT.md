# PROMPT MAESTRO: "Aura Flow" (dibujo y adivinanza cooperativa, TV + celulares)

> Pegá todo lo que está debajo de la línea en tu agente de código, dentro del repo `flow-aura`. Se ejecuta por fases (G1 a G8): terminar y validar una antes de pasar a la siguiente.

---

## 0. ROL Y OBJETIVO

Sos un equipo senior: Staff Fullstack Engineer (realtime), Game Designer, Creative Technologist (Canvas/WebGL), Motion Designer y especialista en UX de TV. Vas a construir **Aura Flow**, un juego de dibujo y adivinanza **cooperativo** para jugar en el living: **la TV es la pizarra** y **los celulares son los controles**. Es un módulo de la plataforma **Flow Aura** (mismo repo, mismo design system, mismo motor de gamificación), pero debe poder jugarse solo con una URL.

**Reglas de originalidad.** El género (dibujar y adivinar) es libre; lo concreto no. No uses el nombre "Pinturillo" ni el de otros juegos del estilo (Pictionary, Gartic, Skribbl, etc.), ni sus logos, mascotas, sonidos, pantallas exactas ni **listas de palabras**. Toda la lista de palabras, la identidad visual y los textos son originales.

### Qué es "10/10"

- Un grupo de 2 a 8 personas entra en menos de 15 segundos: escanea un QR, elige un nombre y ya está en la partida (**sin instalar nada ni crear cuenta**).
- Lo que dibuja una persona aparece en la TV con **menos de 100 ms** de latencia en la misma red y menos de 200 ms por internet.
- La TV renderiza a 60 fps en un Smart TV de gama media (30+ fps estables en modo lite) y se ve increíble en 4K.
- Trazos que se sienten "tinta de luz": suaves, con aura y respuesta inmediata en el celular.
- Es un juego **cooperativo de verdad**: todos ganan o pierden juntos. Nadie compite contra nadie.
- Funciona con reconexión: se apaga la pantalla de un celular o se cae el wifi y la persona vuelve a la partida sin romper nada.

---

## 1. REGLAS DEL JUEGO (diseño cooperativo)

**Equipo y objetivo.** Todos los jugadores forman un único equipo con una barra compartida llamada **Aura**. Se juega una cantidad de rondas (por defecto, 2 por jugador, mínimo 6) y el equipo gana de 1 a 3 estrellas según el porcentaje de Aura alcanzado (50 % / 75 % / 100 % del máximo posible).

**Una ronda.**

1. **Elección:** el sistema rota el dibujante (todos dibujan la misma cantidad de veces). En su celular ve 3 palabras de distintas dificultades y elige una en 8 s (si no elige, se asigna una al azar).
2. **Dibujo:** tiene 75 s (configurable 45 a 120 s). Solo el dibujante ve la palabra. En la TV aparece el tablero de guiones (`_ _ _ _ _ _`), la categoría y el temporizador.
3. **Adivinanza:** el resto adivina **escribiendo en su celular**. Los intentos aparecen en la TV como burbujas con el avatar de quien los hizo. Si **cualquiera** acierta, la ronda se resuelve **para todo el equipo**.
4. **Revelación:** la TV muestra la palabra y un momento de celebración (o de "casi"), y suma Aura.

**Puntaje de equipo por ronda resuelta:** `base por dificultad (1 / 2 / 3 → 100 / 150 / 220)` + `bonus por tiempo restante (hasta +50 %)` + `bonus de combo` (rondas resueltas seguidas, hasta ×2). El dibujante y quien acierta no reciben más puntos que el resto: es del equipo.

**Chispas (vidas compartidas).** El equipo empieza con 3. Una ronda sin resolver cuesta 1 chispa. Si se pierden todas, termina la partida (modo Maratón). En el modo Clásico las chispas no terminan la partida, pero cada una perdida reduce el máximo de Aura posible.

**Pistas compartidas.** 3 fichas de pista por partida. Cualquiera puede gastar una: revela la cantidad de letras de cada palabra, luego la primera letra, luego una letra al azar. Cada pista usada baja el puntaje de esa ronda un 20 %.

**Pasar.** El dibujante puede pasar la palabra una vez por ronda: se reemplaza por otra y se pierde el 50 % del puntaje de esa ronda.

**"¡Caliente!".** Si un intento está a una o dos letras de la respuesta, la TV y todos los celulares muestran "¡Casi!" sin revelar la palabra. Es información útil para todo el equipo.

**Modos:**

- **Clásico:** rondas fijas, estrellas al final.
- **Relámpago:** 40 s por ronda, palabras fáciles, combos más agresivos.
- **Maratón:** rondas infinitas hasta perder las 3 chispas; récord por sala y por perfil.

**Reglas para el dibujante** (se muestran en pantalla y se hacen cumplir con ayuda del sistema): no escribir letras ni números, no usar mímica oral que revele la palabra. El sistema no puede verificarlo por completo, así que cualquiera puede tocar "reportar trampa" y la ronda se anula sin penalidad.

---

## 2. EXPERIENCIA POR DISPOSITIVO

### TV (host y pizarra)

- Ruta `/games/aura-flow/board`. Pantalla completa 16:9, safe area de overscan del 5 %.
- **Lobby:** código de sala de 4 letras muy grande + **QR** + avatares de quienes entran con una animación de "orbe" que aterriza. Ajustes de partida con el control remoto (modo, rondas, tiempo, pack de palabras).
- **En partida:** pizarra grande en el centro, barra de Aura, temporizador circular, tablero de guiones, columna de intentos, fichas de pista, avatar del dibujante resaltado.
- **Resultados:** estrellas, estadísticas divertidas (más rápido, mejor dibujo votado por el equipo, mayor combo), **timelapse** del mejor dibujo, botón "Revancha".
- Navegación solo con control remoto (D-pad, OK, Atrás) usando el sistema de foco espacial del proyecto.
- También funciona en desktop o tablet como pantalla anfitriona.

### Celular (control)

- Ruta `/j/[code]` (corta para el QR). Entra sin login: nombre + color de aura. Si hay sesión de Flow Aura iniciada, usa su perfil y gana XP.
- Vista según el rol de la ronda:
  - **Dibujante:** pad de dibujo a pantalla completa (se sugiere horizontal) con proporción 16:9 y una guía tenue de la pizarra de la TV; paleta de 8 colores del aura + borrador, 3 grosores, deshacer, limpiar, ver la palabra todo el tiempo.
  - **Adivinante:** campo de texto grande y teclado abierto, feed de intentos del equipo, ficha de pista, vista previa en miniatura del dibujo.
- Háptica sutil (`navigator.vibrate`) al acertar y al agotar tiempo, `Screen Wake Lock` para que no se apague la pantalla, `touch-action: none` en el pad, sin zoom accidental, safe areas de iOS.
- El primer celular que entra es **anfitrión de respaldo**: puede iniciar la partida y cambiar ajustes si no hay control remoto cerca.

---

## 3. STACK Y ARQUITECTURA

Reutilizá todo lo existente (Next.js, Tailwind v4 con los tokens aura, Motion, design system, Zustand, zod, Vitest, Playwright, Storybook). Agregá solo lo necesario:

| Capa           | Tecnología                                                                                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Realtime       | **WebSocket** con un servicio Node propio (`ws`) en `services/realtime/`, desplegable fuera de Vercel (Fly.io, Railway o similar). Next.js solo sirve las pantallas. |
| Abstracción    | `RealtimeTransport` con dos adaptadores: `ws` (producción y desarrollo) y `memory` (tests, Storybook y demo en una sola pestaña con `BroadcastChannel`).             |
| Contratos      | Mensajes tipados con **zod** en `lib/games/aura-flow/protocol.ts`, compartidos entre cliente y servicio.                                                             |
| Estado de sala | Servidor autoritativo con máquina de estados (XState o implementación propia con tests). Sala en memoria, con Redis opcional para escalar.                           |
| Dibujo         | Canvas 2D por capas; `OffscreenCanvas` en Worker cuando exista; `PointerEvent` con `getCoalescedEvents()` y `getPredictedEvents()` en el celular.                    |
| FX             | Motion para UI; **React Three Fiber** solo para la celebración final en tiers ultra/high.                                                                            |
| QR             | `qrcode` (generación en el cliente, sin servicios externos).                                                                                                         |
| Audio          | Web Audio API con samples originales; todo desactivable.                                                                                                             |

**Desarrollo local.** `pnpm dev` sigue funcionando sin configuración. Agregá `pnpm dev:realtime` (servicio en `:4001`) y `pnpm dev:all` (Next + servicio con `concurrently`). Variables nuevas en `.env.example` y validadas en `lib/env.ts`: `NEXT_PUBLIC_REALTIME_URL` (por defecto `ws://localhost:4001`).

**Estructura:**

```
app/(app)/games/aura-flow/        # board (TV), selector de modo, resultados
app/j/[code]/                     # entrada corta para celulares
components/games/aura-flow/       # Board, DrawPad, GuessFeed, AuraMeter, HintTokens, QRLobby…
lib/games/aura-flow/
  protocol.ts                     # mensajes zod
  state-machine.ts                # fases y transiciones (puro, sin I/O)
  scoring.ts                      # puntaje, combos, estrellas
  guess.ts                        # normalización y comparación de intentos
  words/                          # packs es-AR, en, pt-BR (JSON)
  stroke/                         # codec, suavizado, render
  realtime/                       # transport ws + memory
services/realtime/                # servidor ws (usa lib/games/aura-flow)
tests/unit/ · tests/e2e/          # incluye e2e multi-dispositivo
```

---

## 4. PROTOCOLO Y MÁQUINA DE ESTADOS

**Fases:** `LOBBY → ROUND_INTRO → CHOOSING → DRAWING → REVEAL → (ROUND_INTRO | RESULTS)`. El servidor es la única fuente de verdad; los clientes nunca deciden quién acertó ni cuánto se suma.

**Cliente → servidor:** `join`, `resume` (con token), `setProfile`, `ready`, `updateSettings` (anfitrión), `start`, `chooseWord`, `stroke.chunk`, `stroke.end`, `undo`, `clear`, `guess`, `useHint`, `pass`, `reportCheat`, `kick` (anfitrión), `leave`.

**Servidor → clientes:** `snapshot` (estado completo para quien entra o vuelve), `player.joined/left/updated`, `phase`, `timer.sync`, `stroke.relay`, `board.checkpoint`, `guess.feed`, `guess.nearMiss`, `guess.solved`, `hint`, `round.result`, `game.result`, `error`.

Reglas del protocolo:

- **Coordenadas normalizadas** a una grilla 0 a 32767 en un lienzo lógico 16:9 (así el dibujo es idéntico en cualquier pantalla). Un trazo lleva `strokeId`, color, grosor y lista de puntos con deltas.
- **Lotes** de trazos a 30 Hz como máximo por dibujante, con payload típico menor a 1 KB. Cada mensaje de trazo lleva número de secuencia para detectar pérdidas.
- **Checkpoint** del tablero cada 5 s y al reconectar, para que la TV o un celular que vuelve recupere el dibujo completo.
- **Reloj:** el servidor envía el instante de fin de fase y cada cliente interpola; nadie depende de que su reloj local esté bien (se mide el desfase en el handshake).
- **Reconexión:** token firmado por jugador; al volver con `resume` recupera su rol y el estado actual. Si el dibujante se desconecta más de 10 s, la ronda se reinicia con otro dibujante sin penalizar al equipo.
- Todo mensaje se valida con zod y se descarta si no corresponde a la fase o al rol (por ejemplo, un `stroke.chunk` de alguien que no es el dibujante).

---

## 5. MOTOR DE DIBUJO

**Celular (entrada):** capturar con `PointerEvent`, usar eventos coalescidos para no perder puntos, aplicar suavizado en vivo (curvas cuadráticas entre puntos medios) y dibujar localmente de inmediato (la persona nunca espera al servidor). Presión y velocidad modulan el grosor si el dispositivo las entrega. Rechazo de palma básico (ignorar contactos grandes cuando hay uno de lápiz).

**TV (salida):** tres capas de canvas.

1. **Base:** trazos ya cerrados, se redibuja solo al hacer `undo`, `clear` o al recibir un checkpoint.
2. **Live:** trazo en curso con interpolación para que la línea avance de forma continua aunque lleguen lotes cada 33 ms.
3. **FX:** brillo de aura, destellos al final de cada trazo y partículas. Se degrada por tier (`lite` dibuja líneas planas sin glow).

Requisitos: resolución interna escalada por `devicePixelRatio` con tope según el tier; sin fugas de memoria en partidas largas; **registro de trazos** (log) como fuente para el timelapse y la galería; `undo` por trazo; `clear` solo del dibujante; borrador como trazo con modo de composición.

---

## 6. ADIVINANZA

`guess.ts` normaliza antes de comparar: minúsculas, sin tildes ni signos, sin artículos iniciales (el, la, los, las, un, una), singular/plural simple, espacios múltiples. Un intento es **correcto** si coincide con la palabra o con cualquiera de sus **sinónimos aceptados** (por ejemplo, `auto` / `coche`, `pochoclo` / `pororó` / `palomitas`). Es **casi** si está a distancia de edición 1 o 2 (según el largo). Palabras de menos de 4 letras exigen coincidencia exacta.

Anti-spam: máximo 3 intentos por segundo y 120 caracteres por jugador, filtro de insultos (es, en y pt) y mensaje neutro si se bloquea. El intento correcto **nunca se muestra como texto** al resto: aparece "¡Lo tenemos!" con el nombre de quien acertó.

---

## 7. CONTENIDO: PACKS DE PALABRAS

Formato JSON por idioma y pack: `{ id, texto, categoria, dificultad (1 a 3), sinonimos[], sensible: boolean }`.

- **Pack base es-AR** con al menos **600 palabras originales** en 12 categorías (animales, comida, objetos del hogar, lugares, deportes, profesiones, naturaleza, transporte, cultura argentina, cine y series genéricos, acciones, conceptos). Incluí modismos y cosas locales (mate, asado, colectivo, alfajor, ñoquis, etc.).
- Packs `en` y `pt-BR` base de 300 palabras cada uno.
- **Pack Kids** (sin conceptos abstractos ni temas sensibles).
- Se generan originales: **no copies listas de otros juegos**. Un script de validación (`pnpm words:check`) verifica duplicados, tildes consistentes, dificultad válida y que ningún sinónimo colisione con otra palabra del mismo pack.
- Los packs temáticos se pueden desbloquear con el pase de temporada (ver sección 9).

---

## 8. MOTION, VISUAL Y SONIDO

Mismo ADN "Aura": negro profundo, trazos de luz y color dinámico. La pizarra de la TV es una **superficie oscura con grano sutil**; los trazos son **tinta luminosa** con halo del color del dibujante.

Momentos obligatorios:

1. **Entrada al lobby:** los avatares caen como orbes de aura y se acomodan alrededor del QR.
2. **Inicio de ronda:** el nombre del dibujante se revela con máscara de texto; la palabra se "carga" en su celular con un pulso.
3. **Trazo:** el cabezal del trazo deja una estela breve; al soltar el dedo, un destello suave.
4. **Pista:** los guiones se revelan letra por letra con un giro corto.
5. **Acierto:** onda de luz que se expande desde el tablero, el dibujo "respira" y las burbujas de intentos se funden; la barra de Aura sube con un resorte (`bouncy`).
6. **Casi:** vibración leve del tablero y texto "¡Casi!".
7. **Sin tiempo:** el dibujo se apaga con un fundido y se revela la palabra.
8. **Victoria:** celebración 3D con partículas y estrellas (R3F) solo en tiers ultra/high; en `lite`, animación 2D equivalente.

Todo respeta `prefers-reduced-motion` y el tier de capacidad. **Sonido:** tinta, tictac de los últimos 10 s, acierto, casi, fin de partida; volumen independiente y mute rápido en el celular. Samples originales o generados con Web Audio.

---

## 9. INTEGRACIÓN CON FLOW AURA (gamificación)

Si el jugador tiene sesión, la partida alimenta el motor de eventos existente:
`AURAFLOW_GAME_COMPLETED`, `AURAFLOW_WORD_SOLVED`, `AURAFLOW_PERFECT_ROUND`, `AURAFLOW_STARS_EARNED`. XP con tope diario y validación en servidor (no suma XP una partida abandonada ni jugada en soledad). Sin sesión se juega igual, sin XP.

Contenido nuevo para el Aura Hub: logros (por ejemplo "Pincel de oro": 10 rondas resueltas en menos de 20 s), misiones ("Jugá 3 partidas de Aura Flow esta semana"), cosméticos desbloqueables (colores de tinta, estelas, marcos de avatar, packs de palabras temáticos). Sin ventajas pagas dentro de la partida.

En Flow Aura, el juego se lanza desde el Hub y desde un rail "Jugá en familia" del Home. En TV se abre como una pantalla propia (no un overlay) y vuelve al punto de partida con "Atrás".

---

## 10. SEGURIDAD, PRIVACIDAD Y MODERACIÓN

- Sin datos personales de invitados: solo nombre (máx. 16 caracteres, filtrado), color y un identificador efímero. No se guardan dibujos salvo que el equipo toque "Guardar en la galería" (y se avisa).
- Código de sala de 4 letras sin caracteres ambiguos (sin I, O, 0, 1), con **rate limit** de unión por IP y bloqueo temporal tras intentos fallidos. Las salas vencen a las 4 h de inactividad.
- Control de **origen** en el handshake del WebSocket, tokens de jugador firmados (HMAC), tamaño máximo de mensaje, límites de mensajes por segundo y desconexión ante abuso.
- El anfitrión puede **expulsar** a un jugador. Los packs Kids y el filtro de insultos se activan por defecto cuando hay un perfil infantil en la sala.
- El servicio no confía en el cliente: puntaje, aciertos, rol y tiempos se calculan siempre en el servidor.

---

## 11. RENDIMIENTO Y TIERS

| Tier     | Brillo/glow | Partículas | Celebración 3D | Resolución del tablero |
| -------- | ----------- | ---------- | -------------- | ---------------------- |
| ultra    | Sí          | 3 000      | Sí             | hasta 4K               |
| high     | Sí          | 1 000      | Sí             | 1440p                  |
| balanced | Reducido    | 300        | Versión 2D     | 1080p                  |
| lite     | No          | 0          | No             | 1080p, trazos planos   |

Presupuesto: mensajes de trazo menores a 1 KB, hasta 8 jugadores y 1 dibujante por sala con menos de 40 KB/s de tráfico total, sin pérdida de cuadros perceptible en la TV y consumo de memoria estable durante 20 rondas. Si el FPS de la TV cae por debajo de 45 durante 2 s, baja un tier automáticamente.

---

## 12. ACCESIBILIDAD

- Paletas pensadas para daltonismo (siempre con grosor y orden distinguibles, no solo color).
- Texto en TV a 24 px como mínimo; contraste AA en todas las superficies.
- El teclado del celular es el del sistema (compatible con dictado por voz y lectores de pantalla).
- Tiempo extra opcional por ronda para jugadores que lo necesiten, ajustable por el anfitrión.
- Movimiento reducido: sin partículas ni vibraciones del tablero, solo fundidos.

---

## 13. TESTING

- **Unitarios:** máquina de estados (todas las transiciones y rechazos), puntaje y estrellas, `guess.ts` con una tabla amplia de casos (tildes, plurales, sinónimos, near-miss), codec de trazos (ida y vuelta sin pérdida).
- **Propiedades:** ninguna secuencia aleatoria de mensajes puede dejar la sala en un estado inválido.
- **Integración:** servicio ws real con 8 clientes simulados jugando una partida completa y reconectando a mitad de ronda.
- **E2E (Playwright):** un contexto "TV" (1920×1080, solo teclado) y varios contextos "celular" (iPhone 14) en la misma sala: el trazo dibujado en un celular debe aparecer en la TV con p95 menor a 150 ms en localhost; el acierto de un celular debe actualizar a todos.
- **Visual y de rendimiento:** capturas del tablero por tier y medición de FPS en la TV.
- Storybook: todas las piezas de UI (Board, DrawPad, GuessFeed, AuraMeter, HintTokens…) con sus estados y el adaptador `memory`.

---

## 14. PLAN DE EJECUCIÓN POR FASES

Al terminar cada fase: lint, typecheck, tests y build en verde; commit convencional; resumen con capturas. **No avances a la siguiente sin mi confirmación.**

| #   | Fase                    | Alcance                                                                                                                         | Tamaño | Modelo     | Esfuerzo |
| --- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------- | -------- |
| G1  | Fundaciones de realtime | Protocolo zod, máquina de estados pura, servicio `ws` mínimo, adaptador `memory`, tests de estados                              | L      | Opus 5.5   | high     |
| G2  | Lobby y emparejamiento  | Sala, código y QR en la TV, `/j/[code]`, presencia, anfitrión de respaldo, reconexión con token                                 | M      | Sonnet 5.5 | high     |
| G3  | Motor de dibujo         | DrawPad del celular, codec y suavizado, tablero de 3 capas en la TV, undo y clear, checkpoints                                  | XL     | Opus 5.5   | high     |
| G4  | Lógica del juego        | Rondas, elección de palabra, adivinanzas, matcher, pistas, pasar, puntaje, chispas, estrellas, modos                            | L      | Sonnet 5.5 | high     |
| G5  | Motion, FX y sonido     | Trazos de luz, momentos del punto 8, celebración 3D con fallback, audio, háptica                                                | L      | Opus 5.5   | high     |
| G6  | Contenido y meta        | Packs de palabras y script de validación, resultados, timelapse, galería, integración con gamificación y Hub                    | L      | Sonnet 5.5 | high     |
| G7  | Robustez y seguridad    | Límites, moderación, rate limit, pruebas de carga con 8 clientes, tests e2e multi-dispositivo, accesibilidad, rendimiento en TV | L      | Opus 5.5   | high     |
| G8  | Lanzamiento             | Despliegue del servicio realtime, variables de entorno, documentación (`docs/AURA_FLOW.md`), README con capturas                | S      | Sonnet 5.5 | medium   |

Tareas mecánicas (generar y revisar palabras, sinónimos, traducciones, stories repetitivas): Haiku 5.5 o Sonnet 5.5 en low o medium.

---

## 15. CRITERIOS DE ACEPTACIÓN

- [ ] Con `pnpm dev:all`, una persona abre la TV, 4 celulares escanean el QR y se juega una partida completa de punta a punta.
- [ ] El dibujo del celular llega a la TV en menos de 150 ms (p95) en localhost.
- [ ] Desconectar y reconectar un celular, incluida la persona que dibuja, no rompe la partida.
- [ ] El servidor rechaza mensajes fuera de fase o de rol (verificado por tests).
- [ ] La TV se maneja solo con control remoto (teclado en los tests) y mantiene 60 fps en tier high.
- [ ] Todas las celebraciones 3D tienen su equivalente 2D por tier y respetan `prefers-reduced-motion`.
- [ ] Ninguna palabra, nombre, asset ni sonido proviene de otro juego; `pnpm words:check` en verde.
- [ ] Sin cuenta se juega completo; con cuenta se gana XP y logros.
- [ ] `pnpm check`, `pnpm e2e` y `pnpm build-storybook` en verde.

---

## 16. REGLAS PARA EL AGENTE

- Antes de cada fase, mostrá un plan breve; después, un resumen con capturas y las decisiones que tomaste.
- No inventes APIs: verificá la documentación de las versiones instaladas (Next.js trae su doc en `node_modules/next/dist/docs`).
- Mantené el servidor autoritativo y los módulos de lógica puros (sin I/O) para poder testearlos.
- No dejes TODOs ni código comentado; lo que quede fuera de alcance va a `docs/ROADMAP.md`.
- Cada animación tiene una razón (orientar, dar feedback o deleitar); si no la tiene, se elimina.
