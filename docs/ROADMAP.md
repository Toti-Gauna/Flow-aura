# Roadmap

| #   | Fase                                                        | Estado    |
| --- | ----------------------------------------------------------- | --------- |
| 1   | Fundaciones (scaffold, tokens, tooling, testing, Storybook) | Completa  |
| 2   | Design system + tokens de motion                            | Completa  |
| 3   | Capa de datos (Prisma, seed, ContentProvider, paleta aura)  | Completa  |
| 4   | Device tiers + navegación (incl. foco espacial TV)          | Completa  |
| 5   | Home, rails, cards, hero + re-tinción aura                  | Completa  |
| 6   | Detalle, búsqueda, Mi Lista, Kids                           | Completa  |
| 7   | Player custom + TV en vivo + EPG                            | Completa  |
| 8   | 3D: intro, perfiles, Top 10, landing, cartas                | Completa  |
| 9   | Auth + perfiles + activación por código en TV               | Completa  |
| 10  | Gamificación + Aura Hub + Watch Party + Wrapped             | Completa  |
| 11  | PWA/offline, i18n, accesibilidad, performance               | Completa  |
| 12  | QA final, documentación y empaquetado TV                    | Pendiente |

### Fase 2: para más adelante

- Fuente display (General Sans): sigue pendiente de descarga, ver [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md#tipografía).
- Migrar las animaciones CSS de la G5 de Aura Flow (`orb-land`, `pop-in`…) a los presets de `components/motion` donde aporten (coreografías con stagger o `layoutId`).
- Popover, Menu y Select del design system, cuando los pida una pantalla (fases 5–7).

### Fase 3: para más adelante

- `ContentProvider` sobre la base de datos (hoy el seed copia el mock a Postgres, pero la app lee del proveedor). Tiene sentido cuando haya catálogo editable o ingesta propia.
- Progreso por episodio: `WatchProgress` guarda el episodio actual por título; si hace falta historial por episodio, sumar una tabla (fase 7, player).
- Cache compartida de paletas y respuestas de TMDB (Redis o la base) para varias instancias; hoy es en memoria por proceso.

### Fase 4: para más adelante

- Pantalla de Ajustes para forzar plataforma y capacidad (la API ya existe: `setDeviceOverride`, `setCapabilityOverride`).
- Pausar la navegación espacial mientras hay un diálogo abierto y atrapar el foco del control dentro de él (hoy Back no navega con un diálogo abierto, pero las flechas siguen activas).
- Migrar la navegación por foco propia de Aura Flow (`lib/device/spatial-navigation.ts`) a Norigin.
- Salir de la app con Back en Inicio (Tizen `application.exit`, webOS `close`) al empaquetar (fase 12).

### Fase 5: para más adelante

- Avances de TMDB: son videos de YouTube (`previewUrl` es `null`); hace falta un reproductor embebido o avances propios (fase 7).
- Avisar cuando se estrena un título recordado (notificaciones push, fase 11). Mi Lista, los recordatorios y el progreso ya son de cada perfil y se sincronizan con la cuenta (fase 9); la actividad demo de "Seguir viendo" sigue detrás de lo visto.
- "En vivo ahora" con una grilla real (API de EPG) en lugar de la determinista.
- Presupuesto de JS inicial (< 170 KB gzip): hoy la Home carga ~285 KB gzip (sin contar los polyfills `nomodule`) y `/live`, solo con el shell de la fase 4, ~234 KB. React + Next ocupan ~122 KB, motion ~58 KB, Radix + toasts ~54 KB, `@tanstack/react-virtual` ~13 KB y la Home ~11 KB. Para la fase 11: `LazyMotion` con `m` y features cargadas a demanda, toasts y diálogos de Radix diferidos hasta el primer uso, y medir el presupuesto en CI.

### Fase 6: para más adelante

- Ficha de persona (`/person/[id]`) con filmografía y foto de TMDB; hoy el elenco lleva a la búsqueda por nombre con un avatar de iniciales.
- Conteos de reacciones reales (sumando las de todas las cuentas): la reacción ya es de cada perfil y se sincroniza (fase 9), pero los conteos siguen siendo una base estable por título.
- Progreso real de los logros vinculados en la ficha (fase 10); hoy se muestra el primer nivel de cada familia que suma.
- Búsqueda en el servidor (o un índice por partes) cuando el catálogo pase de unos cientos de títulos: hoy el índice entero viaja con `/search` (~216 títulos con el mock y con TMDB).
- Kids: ficha y reproducción dentro de Kids con su propio marco (hoy el player es el mismo para todos); los perfiles Kids por cuenta y el control parental de la cuenta llegaron en la fase 9.
- Ordenar Mi Lista con el control remoto agarrando la tarjeta (hoy, en TV, con los botones subir y bajar).
- Trampa de foco del control remoto dentro de los diálogos (ver fase 4): el teclado numérico de Kids pone el foco al abrirse, pero las flechas pueden salir del diálogo.

### Fase 7: para más adelante

- Guía con eje de tiempo (grilla horizontal por horas con la línea de "ahora" y días siguientes); hoy la guía muestra por canal el programa en curso y los tres que siguen.
- e2e de reproducción real con streams locales generados con ffmpeg (VP9/Opus en DASH): hoy los e2e cortan los manifiestos y cubren el estado de error, y la reproducción se verifica a mano con Sintel.
- Avances de TMDB en el player propio (son de YouTube): hoy se abren embebidos en un diálogo.
- Miniaturas en la línea de tiempo (sprites o `trickplay` de DASH), DRM (Widevine/PlayReady), Chromecast y AirPlay.
- Recordar el idioma de audio y los subtítulos elegidos por perfil (hoy se eligen en cada reproducción). El progreso ya es de cada perfil y se sincroniza con la cuenta (fase 9).
- Señal en vivo real (HLS con ventana DVR) en lugar del VOD en loop sincronizado con la grilla.

### Fase 8: para más adelante

- Hero 2.5D con parallax por mapa de profundidad: TMDB no da mapas de profundidad
  (`images.depthMap` ya existe en el esquema y hoy es `null`); generarlos al armar el
  snapshot con un modelo de profundidad monocular.
- Cartas coleccionables con arte propio (hoy reusan el póster y la paleta del título) y
  ganadas con misiones y logros (fase 10); hoy el álbum del perfil demo es fijo.
- Postprocesado en `high`/`ultra` (bloom, aberración cromática y grano, ya previstos en
  `CAPABILITY_FEATURES.postprocessing`) para el túnel y los orbes.
- Medir las escenas clave en una TV real (`balanced` en Tizen y webOS); hoy están probadas en
  Chromium con GPU y con SwiftShader.
- Escenas 3D del Aura Hub y del Wrapped (fase 10).

### Fase 9: para más adelante

Hecho: cuentas con email y contraseña (PBKDF2), hasta 6 perfiles por cuenta con avatar, aura,
Kids y PIN, activación de la TV con código y QR (como RFC 8628), dispositivos vinculados que se
pueden desvincular, datos de cada perfil (Mi Lista, recordatorios, búsquedas, reacciones,
progreso, XP de Aura Flow) sincronizados con la cuenta y control parental de la cuenta. Sin
servidor (Pages), las cuentas viven en el navegador. Detalle en [ACCOUNTS.md](ACCOUNTS.md).

- Ingresar con Google o Apple (el esquema ya tiene `Account` con la forma de Auth.js),
  verificar el email y recuperar la contraseña (hace falta un servicio de envío de mails).
- Límites de intentos en un almacén compartido (Redis) para varias instancias: hoy son en
  memoria por proceso.
- XP de Aura Flow validado por el servidor: que el servicio realtime informe el resultado de
  cada partida y el motor de gamificación (fase 10) lo acredite; hoy lo acredita el celular,
  con el tope diario y sin repetir partidas.
- PIN del control parental con PBKDF2 como el de los perfiles (hoy es un hash simple,
  heredado de la fase 6) y con límite de intentos en el servidor.
- Lista de sesiones abiertas (navegadores, no solo TVs) para cerrarlas desde "Mi cuenta".
- Sincronización en vivo entre dispositivos abiertos al mismo tiempo (hoy se baja al elegir el
  perfil y al volver a la pestaña).

### Fase 10: para más adelante

Hecho: motor de gamificación puro e idempotente (XP, 50 niveles en 6 rangos, racha con
congeladores, misiones diarias, semanales y de temporada, 60 logros, pase de 50 niveles y
cartas), Aura Hub en `/aura`, avisos de progreso, "Tu año en Aura" con imagen para compartir,
Watch Party con relay en el servicio realtime (y entre pestañas sin servicio) y, en gestos,
inclinar la mano para bajar y subir, modo puntero, bienvenida con la cámara, vista "Cámara +
mano" y el sandbox `/gestos`. La app pasó a llamarse Aura. Detalle en
[GAMIFICATION.md](GAMIFICATION.md), [WATCH_PARTY.md](WATCH_PARTY.md) y [GESTURES.md](GESTURES.md).

- Eventos validados por el servidor: hoy el navegador registra los eventos y el servidor
  valida el estado, se queda con la copia más rica y recorta el XP a lo plausible. Lo ideal
  es que el player y el servicio realtime informen los eventos y el servidor los aplique con
  el mismo motor.
- Aura+ de verdad: hoy el carril premium del pase se habilita al llegar al nivel 10, sin pagos.
- Equipar lo que se gana en el pase (avatares, marcos, tintas y fondos) en el perfil: hoy
  quedan desbloqueados en `unlocks`, pero no se aplican.
- Rankings entre amigos o globales (hoy es el ranking de la casa, con los perfiles del
  dispositivo o de la cuenta).
- Watch Party: chat de texto o voz, pasar el control a otro integrante, invitar a contactos,
  sincronizar audio y subtítulos, y un relay para varias instancias (Redis) en vez de salas
  en memoria. Sin servicio (Pages), solo funciona entre pestañas del mismo navegador.
- Wrapped: exportar un video corto y la tarjeta con pósters (hace falta un proxy de imágenes
  del mismo origen para no ensuciar el canvas) y comparar con el año anterior.
- Recordatorios de racha con notificaciones push (va con la PWA de la fase 11).
- Gestos: clic por permanencia en el modo puntero (sin pinza), más juguetes en el sandbox y
  modo para dos personas.

### Fase 11: para más adelante

Hecho: toda la app en español e inglés (rutas `/en`, detección del idioma del navegador en la
primera visita, selector, formatos con `Intl`, catálogo mock, TMDB, grilla, gamificación,
Aura Flow y gestos traducidos), PWA instalable con service worker (lo abierto se ve sin
conexión, página "Sin conexión" por idioma, aviso para actualizar e invitación a instalar),
axe sin violaciones (WCAG 2.1 AA) en las pantallas principales de los dos idiomas y un
presupuesto de JavaScript por ruta en CI. Detalle en [I18N.md](I18N.md), [PWA.md](PWA.md),
[ACCESSIBILITY.md](ACCESSIBILITY.md) y [PERFORMANCE.md](PERFORMANCE.md).

- Bajar el JavaScript inicial (hoy 330–435 KB gzip por pantalla; la meta original era
  ~170 KB): `LazyMotion` con `m.*` en vez de `motion.*`, `zod/mini` en el cliente y diferir lo
  que el layout arranca para todas las pantallas (cuentas, gamificación, Watch Party).
- Guardar pósters de TMDB para verlos sin conexión (hoy van directo a la red: otro origen) y
  bajar fichas enteras para ver sin conexión a pedido.
- Accesos directos del manifest por idioma (los lanzadores no permiten elegirlos) y
  manifest por idioma si los navegadores lo admiten.
- Notificaciones push (racha, recordatorios de estrenos y Watch Party).
- Más idiomas (portugués) y textos revisados por hablantes nativos; nombres de canales y
  programas de la grilla por región.
- Lo escrito en la búsqueda o en el código de sala de Aura Flow antes de que la página
  termine de cargar se pierde al hidratar (inputs controlados): rescatarlo en el primer
  render.
- axe en mobile y TV además de desktop, y pruebas con lectores de pantalla reales (NVDA,
  VoiceOver, TalkBack).

### Pulido premium (entre la 6 y la 7)

Hecho: catálogo real de TMDB en un snapshot versionado (`content/tmdb`, Pages sin secretos),
logos de título en el hero y la ficha, logo Flow en SVG y paleta teal, fuente display Outfit,
intro de marca (con partículas 3D desde la fase 8), control por gestos con la cámara ([GESTURES.md](GESTURES.md)) con un tutorial
a pantalla completa (manos en SVG, sin imagen de cámara) que calibra por persona, y un video
promocional hecho con HyperFrames
(`docs/media/flow-aura-promo.mp4`).

Para más adelante:

- Refrescar el snapshot de TMDB de forma periódica (workflow programado con el secreto que
  corra `pnpm tmdb:snapshot --prune` y abra un PR).
- Gestos: scroll continuo con la mano quieta en un borde, y que el modelo se descargue una
  sola vez y quede cacheado offline (fase 11, junto con la PWA).
- Gestos en TV: probar en Tizen y webOS con cámara USB; hoy está probado en Chromium.
- Música y efectos para el video promocional (hoy es mudo). El reel de 31 s
  (`docs/media/flow-aura-reel.mp4`, `video/flow-aura-reel/`) ya tiene los suyos, sintetizados; el
  trailer de 69 s (`video/flow-aura-trailer/`) usa una canción provisoria editada, con efectos sintetizados.

## Aura Flow (juego cooperativo TV + celulares)

Prompt completo en [AURA_FLOW_PROMPT.md](AURA_FLOW_PROMPT.md); documentación técnica en [AURA_FLOW.md](AURA_FLOW.md).

| #   | Fase                                                                          | Estado   |
| --- | ----------------------------------------------------------------------------- | -------- |
| G1  | Fundaciones de realtime (protocolo, máquina de estados, servicio `ws`)        | Completa |
| G2  | Lobby y emparejamiento (QR, `/j/[code]`, presencia, reconexión en UI)         | Completa |
| G3  | Motor de dibujo (DrawPad, suavizado, tablero de 3 capas)                      | Completa |
| G4  | Adivinanza avanzada (sinónimos, plurales, artículos) y ajuste de reglas       | Completa |
| G5  | Motion, FX y sonido                                                           | Completa |
| G6  | Contenido y meta (packs de palabras, resultados, gamificación)                | Completa |
| G7  | Robustez y seguridad (moderación, fuerza bruta, carga, e2e multi-dispositivo) | Completa |
| G8  | Lanzamiento (despliegue del servicio realtime, documentación)                 | Completa |

Para más adelante:

- Grosor según la presión del lápiz (hoy depende solo de la velocidad).
- Logros y misiones de Aura Flow en la cuenta y en el Aura Hub (fase 10). El XP ya se acredita al perfil de la cuenta (fase 9); las reglas están en `lib/games/aura-flow/meta/`.
- Entrada desde el Aura Hub (fase 10). El rail "Jugá en familia" de la Home ya lleva al lobby.
- Cosméticos aplicados en el juego (tintas y estelas) cuando exista el inventario de la cuenta.
- Escalar el servicio realtime a varias máquinas: enrutar cada código de sala a la máquina que la hospeda (por ejemplo, `fly-replay` por prefijo de código) o mover el estado de sala a un almacén compartido.
- Conservar las salas en un despliegue (hoy se cierran con aviso).
