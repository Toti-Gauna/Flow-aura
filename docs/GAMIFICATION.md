# Gamificación: Aura Levels

Todo lo que se hace en Aura (mirar, terminar un episodio, ver un tráiler, armar Mi Lista,
calificar, jugar Aura Flow, mirar en una Watch Party) suma a un perfil: XP y niveles, una
racha diaria, misiones, logros, un pase de temporada y cartas coleccionables. Se ve en **Tu
Aura** (`/cuenta/aura`) y, una vez al año, en **Tu año en Aura** (`/aura/wrapped`). Se puede
pausar (y apagar los avisos) desde el mismo hub.

> **Dónde vive.** "Aura" en la navegación principal es el hub de juegos (`/aura`, ver
> [GAMES.md](GAMES.md)). Tu Aura es del usuario y se abre desde su área: el acceso "Tu Aura"
> junto al avatar (barra superior en desktop, riel lateral en TV, cápsula del avatar en la Home
> del celular) y la tarjeta de resumen de **Mi cuenta** (`AuraSummaryCard`: nivel, racha,
> logros y cartas). Por voz: «mi aura» / “my aura”.

## El motor

`lib/gamification/engine.ts` es **puro**: estado viejo + evento → estado nuevo + `Outcome`
(lo que pasó: XP, nivel nuevo, logros, misiones, cartas, racha, congeladores y premios del
pase). No toca el DOM ni el almacenamiento, así corre igual en el navegador, en los tests y en
el servidor.

| Evento      | Lo manda                                                  | XP                     |
| ----------- | --------------------------------------------------------- | ---------------------- |
| `watch`     | El player y la TV en vivo, uno por minuto realmente visto | 1 por minuto           |
| `complete`  | El player, al 40 % o a los 10 minutos vistos              | 10 episodio, 40 peli   |
| `trailer`   | "Ver tráiler" (una vez por título y día)                  | 3                      |
| `list`      | Agregar a Mi Lista (una vez por título)                   | 2                      |
| `rate`      | Calificar (una vez por título)                            | 5                      |
| `aura-flow` | Los resultados de Aura Flow                               | el de la partida       |
| `party`     | Entrar a una Watch Party (una vez por sala)               | 25 (40 el anfitrión)   |
| `visit`     | La primera visita del día                                 | 0 (cuenta para logros) |

Cada evento actualiza métricas de toda la vida y de su **día**, **semana ISO** y
**temporada**; de ahí salen las misiones y los logros. Un `watch` también lleva el género, si
fue en la TV, si se retomó, si se eligió desde la búsqueda y si fue de madrugada.

### Anti-trampa

- **Idempotencia:** cada evento tiene un `id` (el del player es `ver:<sesión>:<título>:<parte>:<minuto>`).
  Un id repetido no suma. Los ids vistos se guardan con hash (FNV, los últimos 1500). Lo que
  cuenta una sola vez (calificar un título, el tráiler del día, una sala de Watch Party) se
  deduplica además por su propia clave.
- **Fechas:** nada de más de 8 días atrás (la cola sin conexión) ni de más de 5 minutos
  adelante (relojes corridos).
- **Valores acotados:** 1 a 10 minutos por `watch`, 1 a 20 rondas por partida, textos con
  largo máximo, hasta 8 géneros.
- **Topes diarios:** por tipo de evento (por ejemplo, 6 Watch Parties), **600 XP de
  actividad** por día y, de eso, **240 de minutos mirados**; Aura Flow tiene su propio tope de 300. Las misiones, los logros y el pase no tienen tope: dependen de métricas que sí lo
  tienen.
- **Servidor:** al sincronizar, `parseState` descarta lo que no reconoce, recalcula el nivel
  desde el XP y recorta el XP a `plausibleXp` (4000 por día de vida del perfil).

## Niveles y rangos

50 niveles; el nivel `n` pide `round(100·(n−1)^1.7 / 10)·10` XP en total (el 2 pide 100, el
10 unas 4200, el 50 unas 75 000: meses de uso diario). Seis rangos con su degradé, que tiñen
el orbe del hub y los avisos:

| Rango      | Desde el nivel |
| ---------- | -------------- |
| Chispa     | 1              |
| Resplandor | 6              |
| Flujo      | 13             |
| Prisma     | 23             |
| Aurora     | 35             |
| Supernova  | 50             |

## Racha y congeladores

Un día cuenta para la racha si se miró algo, se jugó Aura Flow o se entró a una Watch Party
(abrir la app no alcanza). Cada 7 días seguidos se gana un **congelador** (hasta 2), que cubre
un día sin actividad. El hub muestra el estado: sin racha, hecha hoy, pendiente (todavía no
se miró nada hoy), congelada (los congeladores la van a salvar) o cortada.

## Misiones

Rotan por perfil y período (la semilla es el perfil y la fecha): **3 diarias** (de 10), **4
semanales** (de 12) y **4 de temporada** (de 8), con el tiempo que falta para que se renueven.
Completar todas las semanales da una carta ("Semana completa").

## Temporadas y pase

Temporadas de 90 días desde el 1 de noviembre de 2026 (Aurora, Boreal, Cénit, Marea, Eclipse,
Halo). El pase tiene 50 niveles de **500 XP de temporada** cada uno. El carril **gratis**
premia cada 5 niveles con XP extra (nivel × 5); el carril **Aura+** premia todos los niveles
(avatares, marcos, tintas, fondos y cartas) y se habilita al llegar al nivel 10. Los
cosméticos quedan en `unlocks`.

## Logros

60 logros en 12 familias de 5 niveles (común, común, rara, épica y legendaria): maratón, cine, racha, géneros, en vivo, Watch Party, Mi Lista, opinión,
cartas, Aura Flow, nivel y **Trasnoche**, que es secreta (aparece como "???" hasta
conseguirla). El hub los muestra por familia, con filtros (todos, conseguidos, por conseguir).

## Cartas

24 por temporada (el álbum de la fase 8), sin repetidas y ponderadas por rareza
(legendaria 1, épica 3, rara 6, común 10). Salen cada 5 niveles, de los logros épicos o
legendarios, de la semana completa, de cada misión de temporada, cada 6 misiones diarias y
de las cartas del pase. Con el álbum completo, una carta más da 50 XP.

## Guardado y sincronización

- `lib/gamification/store.ts`: `flow-aura:gamification@<perfil>`, con `track(evento)`,
  `useGamification()` y `onOutcome()` (los avisos; los que pasan sin nadie escuchando, como en
  el player, llegan al volver).
- **Perfiles demo:** traen 45 días de historial generados por el mismo motor
  (`lib/gamification/demo.ts`, determinista), así los logros, las misiones, la racha y el pase
  salen de eventos reales. **Perfiles de cuenta:** arrancan en cero y suman una vez el XP de
  Aura Flow de antes (`flow-aura:aura-xp`). Nada se guarda hasta el primer evento.
- **Sincronización:** la clave `gamification` viaja con la cuenta como las demás, pero gana la
  copia con **más progreso** (`pickRicher`: más XP y, a igual XP, más eventos contados), no la
  más nueva. El servidor copia el XP y el nivel a `Profile`.
- **Preferencias:** `flow-aura:gamification-prefs` (`enabled`, `toasts`).

## Pantallas

- **Avisos** (`components/gamification/gamification-toasts.tsx`): subir de nivel (grande, con
  el rango), logros con su rareza, misiones, cartas, congeladores y premios del pase. Hasta 3
  a la vez durante 5,2 s, `role="status"`; abajo a la derecha (sobre la barra en mobile),
  arriba a la derecha en TV.
- **Tu Aura** (`/cuenta/aura`): orbe del nivel (3D donde hay WebGL) con el anillo de avance, racha y
  congeladores, temporada, "Tu año en Aura", misiones, pase en un carril de 50, logros,
  álbum, ranking de la casa (los perfiles del dispositivo o de la cuenta), actividad reciente
  y ajustes. En TV todo se recorre con el control.
- **Tu año en Aura** (`/aura/wrapped`): 8 diapositivas a pantalla completa (intro, horas, top
  5 con pósters, géneros, horario con su personaje, meses, el Aura y el resumen), con flechas,
  toques a los costados o el control remoto. El resumen se exporta como PNG de 1080 × 1350
  dibujado en canvas (sin pósters, que ensuciarían el canvas) y se comparte con Web Share o se
  guarda. Con menos de una hora en el año muestra un **ejemplo** avisado como tal. En enero,
  si el año nuevo todavía no tiene datos, muestra el anterior.

## Pruebas

- `tests/unit/gamification/engine.test.ts`: niveles, calendario, eventos, topes, idempotencia,
  racha y congeladores, misiones, pase, cartas, lectura segura, sincronización y demo.
- `store.test.ts` (store, legado de Aura Flow, pausa, avisos pendientes, hook) y
  `wrapped.test.ts` (año, top, personajes, ejemplo).
- `tests/unit/accounts/sync.test.ts`: la copia con más progreso gana en los dos sentidos.
- `tests/db/accounts.test.ts`: el servidor valida, se queda con la copia más rica, recorta el
  XP imposible y copia el nivel al perfil.
