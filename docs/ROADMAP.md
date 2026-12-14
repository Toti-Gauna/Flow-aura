# Roadmap

Qué se hizo, qué quedó pendiente en cada fase y **lo que falta** para que Flow Aura sea un
producto real. Lo que la app hace hoy, explicado para usarla y operarla, está en
[MANUAL.md](MANUAL.md).

Índice:

- [Fases](#fases)
- [Después de la fase 11: lo que se sumó](#después-de-la-fase-11-lo-que-se-sumó)
- [Pendientes por fase (historial)](#pendientes-por-fase-historial)
- [Aura Flow (juego cooperativo TV + celulares)](#aura-flow-juego-cooperativo-tv--celulares)
- [Lo que falta](#lo-que-falta)
- [Microservicios y backend (propuesta)](#microservicios-y-backend-propuesta)

## Fases

| #   | Fase                                                        | Estado                                                                  |
| --- | ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1   | Fundaciones (scaffold, tokens, tooling, testing, Storybook) | Completa                                                                |
| 2   | Design system + tokens de motion                            | Completa                                                                |
| 3   | Capa de datos (Prisma, seed, ContentProvider, paleta aura)  | Completa                                                                |
| 4   | Device tiers + navegación (incl. foco espacial TV)          | Completa                                                                |
| 5   | Home, rails, cards, hero + re-tinción aura                  | Completa                                                                |
| 6   | Detalle, búsqueda, Mi Lista, Kids                           | Completa                                                                |
| 7   | Player custom + TV en vivo + EPG                            | Completa                                                                |
| 8   | 3D: intro, perfiles, Top 10, landing, cartas                | Completa                                                                |
| 9   | Auth + perfiles + activación por código en TV               | Completa                                                                |
| 10  | Gamificación + Aura Hub + Watch Party + Wrapped             | Completa                                                                |
| 11  | PWA/offline, i18n, accesibilidad, performance               | Completa                                                                |
| 12  | QA final, documentación y empaquetado TV                    | Pendiente (documentación: [MANUAL.md](MANUAL.md); QA y empaquetado, no) |

## Después de la fase 11: lo que se sumó

Hecho, fuera de la tabla de fases (detalle en cada documento):

- **Comandos de voz** para navegar, buscar, abrir y reproducir por nombre y manejar el player,
  con la palabra «Aura» cuando hay un video sonando ([VOICE.md](VOICE.md)).
- **Gestos con aprendizaje:** la pose se reconoce combinando geometría, la red de gestos y un
  modelo personal que entrena el tutorial; puntero estable, vista de sensor infrarrojo y
  tutorial con una llama en 3D ([GESTURES.md](GESTURES.md)).
- **Desbloqueo de perfiles con la cara** (prueba de vida) **y con contraseña de señas**, todo
  en el dispositivo ([BIOMETRICS.md](BIOMETRICS.md)).
- **Rediseño premium** con vidrio, **sin sombras**, la entrada como primera pantalla
  (ingresar o seguir sin cuenta), la intro en cada carga, el wordmark "flow aura" y sonidos de
  interfaz sintetizados ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), [MOTION.md](MOTION.md)).
- **Aura pasó a ser la sala de juegos** (`/aura`) y Tu Aura se mudó a `/cuenta/aura`
  ([GAMES.md](GAMES.md)):
  - salas con celulares de control (`/sala`): Ludo, Generala, Gran Barrio, Sabelotodo y
    Ruleta del Saber;
  - Garabato en línea (`/garabato`, el servidor es la autoridad);
  - juegos con el sensor de movimiento: Vuelo y Autos en 3D; Sable, Arquero, Ritmo, Esquive,
    Guantes y Globos en 2D, con efectos de impacto;
  - Memoria y Trivia de a uno.
- **Player:** velocidad a la vista, panel de doblaje y subtítulos, apariencia de los
  subtítulos, preferencias por perfil ([PLAYER.md](PLAYER.md)). **Ficha simple** con una sola
  acción principal.
- **Señas:** intérprete con personajes propios desde el texto, los subtítulos, el micrófono o
  (experimental) el audio. **Borrador sin revisar** ([SIGNS.md](SIGNS.md)).
- **Pruebas:** los e2e esperan `data-hydrated` antes de interactuar; presupuesto de JS
  actualizado tras la intro global y las rutas nuevas.
- **Documentación:** prompt de la app actual con telemetría opcional
  ([PROMPT_APP.md](PROMPT_APP.md)) y este roadmap con el [manual](MANUAL.md).

## Pendientes por fase (historial)

Se conservan los pendientes de cada fase tal como se escribieron. Donde algo cambió, una
nota al principio del punto lo dice (**Hecho**, **En parte** o **A confirmar**). Lo que sigue
abierto también está ordenado por área y prioridad en [Lo que falta](#lo-que-falta).

### Fase 2: para más adelante

- **Hecho de otra forma:** la fuente display es Outfit (ver
  [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md#tipografía)). Texto original: Fuente display (General
  Sans): sigue pendiente de descarga.
- Migrar las animaciones CSS de la G5 de Aura Flow (`orb-land`, `pop-in`…) a los presets de `components/motion` donde aporten (coreografías con stagger o `layoutId`).
- Popover, Menu y Select del design system, cuando los pida una pantalla (fases 5–7).

### Fase 3: para más adelante

- `ContentProvider` sobre la base de datos (hoy el seed copia el mock a Postgres, pero la app lee del proveedor). Tiene sentido cuando haya catálogo editable o ingesta propia.
- Progreso por episodio: `WatchProgress` guarda el episodio actual por título; si hace falta historial por episodio, sumar una tabla (fase 7, player).
- Cache compartida de paletas y respuestas de TMDB (Redis o la base) para varias instancias; hoy es en memoria por proceso.

### Fase 4: para más adelante

- Pantalla de Ajustes para forzar plataforma y capacidad (la API ya existe: `setDeviceOverride`, `setCapabilityOverride`).
- Pausar la navegación espacial mientras hay un diálogo abierto y atrapar el foco del control dentro de él (hoy Back no navega con un diálogo abierto, pero las flechas siguen activas). **En parte:** el tutorial de gestos ya encierra el foco del control en sus botones; el resto de los diálogos, **a confirmar**.
- Migrar la navegación por foco propia de Aura Flow (`lib/device/spatial-navigation.ts`) a Norigin.
- Salir de la app con Back en Inicio (Tizen `application.exit`, webOS `close`) al empaquetar (fase 12).

### Fase 5: para más adelante

- Avances de TMDB: son videos de YouTube (`previewUrl` es `null`); hace falta un reproductor embebido o avances propios (fase 7).
- Avisar cuando se estrena un título recordado (notificaciones push, fase 11). Mi Lista, los recordatorios y el progreso ya son de cada perfil y se sincronizan con la cuenta (fase 9); la actividad demo de "Seguir viendo" sigue detrás de lo visto.
- "En vivo ahora" con una grilla real (API de EPG) en lugar de la determinista.
- Presupuesto de JS inicial (< 170 KB gzip): hoy la Home carga ~285 KB gzip (sin contar los polyfills `nomodule`) y `/live`, solo con el shell de la fase 4, ~234 KB. React + Next ocupan ~122 KB, motion ~58 KB, Radix + toasts ~54 KB, `@tanstack/react-virtual` ~13 KB y la Home ~11 KB. Para la fase 11: `LazyMotion` con `m` y features cargadas a demanda, toasts y diálogos de Radix diferidos hasta el primer uso, y medir el presupuesto en CI. **Actualizado:** el presupuesto ya se mide en CI; los números de hoy están en [PERFORMANCE.md](PERFORMANCE.md) y el pendiente sigue en la fase 11.

### Fase 6: para más adelante

- Ficha de persona (`/person/[id]`) con filmografía y foto de TMDB; hoy el elenco lleva a la búsqueda por nombre con un avatar de iniciales.
- Conteos de reacciones reales (sumando las de todas las cuentas): la reacción ya es de cada perfil y se sincroniza (fase 9), pero los conteos siguen siendo una base estable por título.
- Progreso real de los logros vinculados en la ficha (fase 10); hoy se muestra el primer nivel de cada familia que suma. **Sigue pendiente** (lo dice `components/detail/related-achievements.tsx`).
- Búsqueda en el servidor (o un índice por partes) cuando el catálogo pase de unos cientos de títulos: hoy el índice entero viaja con `/search` (~216 títulos con el mock y con TMDB).
- Kids: ficha y reproducción dentro de Kids con su propio marco (hoy el player es el mismo para todos); los perfiles Kids por cuenta y el control parental de la cuenta llegaron en la fase 9.
- Ordenar Mi Lista con el control remoto agarrando la tarjeta (hoy, en TV, con los botones subir y bajar).
- Trampa de foco del control remoto dentro de los diálogos (ver fase 4): el teclado numérico de Kids pone el foco al abrirse, pero las flechas pueden salir del diálogo.

### Fase 7: para más adelante

- Guía con eje de tiempo (grilla horizontal por horas con la línea de "ahora" y días siguientes); hoy la guía muestra por canal el programa en curso y los tres que siguen.
- e2e de reproducción real con streams locales generados con ffmpeg (VP9/Opus en DASH): hoy los e2e cortan los manifiestos y cubren el estado de error, y la reproducción se verifica a mano con Sintel. **En parte:** los e2e de velocidad, doblaje y subtítulos ya reproducen un stream propio de 24 s (`tests/e2e/media/aura-demo.mpd`, VP9 y Opus, dos audios); el resto sigue cortando los manifiestos.
- Avances de TMDB en el player propio (son de YouTube): hoy se abren embebidos en un diálogo.
- Miniaturas en la línea de tiempo (sprites o `trickplay` de DASH), DRM (Widevine/PlayReady), Chromecast y AirPlay.
- **Hecho:** la velocidad, el idioma de audio y los subtítulos elegidos se guardan por perfil en el dispositivo (`flow-aura:playback`); falta sincronizarlos con la cuenta. Texto original: Recordar el idioma de audio y los subtítulos elegidos por perfil (hoy se eligen en cada reproducción). El progreso ya es de cada perfil y se sincroniza con la cuenta (fase 9).
- Señal en vivo real (HLS con ventana DVR) en lugar del VOD en loop sincronizado con la grilla.

### Fase 8: para más adelante

- Hero 2.5D con parallax por mapa de profundidad: TMDB no da mapas de profundidad
  (`images.depthMap` ya existe en el esquema y hoy es `null`); generarlos al armar el
  snapshot con un modelo de profundidad monocular.
- Cartas coleccionables con arte propio (hoy reusan el póster y la paleta del título) y
  ganadas con misiones y logros (fase 10); hoy el álbum del perfil demo es fijo. **En parte:**
  desde la fase 10 las cartas se ganan con niveles, misiones y logros; el arte propio sigue
  pendiente.
- Postprocesado en `high`/`ultra` (bloom, aberración cromática y grano, ya previstos en
  `CAPABILITY_FEATURES.postprocessing`) para el túnel y los orbes.
- Medir las escenas clave en una TV real (`balanced` en Tizen y webOS); hoy están probadas en
  Chromium con GPU y con SwiftShader.
- Escenas 3D del Aura Hub y del Wrapped (fase 10). **En parte:** Tu Aura tiene el orbe del
  nivel en 3D donde hay WebGL; el Wrapped en 3D, **a confirmar**.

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
(Después, `/aura` pasó a ser la sala de juegos y el hub de gamificación se mudó a
`/cuenta/aura`.)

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
  **Actualizado:** con la intro de marca en el layout raíz, hoy va de ~318 a ~454 KB gzip por
  pantalla ([PERFORMANCE.md](PERFORMANCE.md)); cargar la intro aparte es lo primero para
  recuperar peso.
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
  spot de 63 s en 9:16 y 16:9 (`video/flow-aura-trailer/`) usa una canción provisoria editada, con
  efectos sintetizados.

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
- **Hecho en Tu Aura:** hay una familia de logros de Aura Flow y misiones diaria y semanal de
  rondas. Texto original: Logros y misiones de Aura Flow en la cuenta y en el Aura Hub (fase 10). El XP ya se acredita al perfil de la cuenta (fase 9); las reglas están en `lib/games/aura-flow/meta/`. **A confirmar:** si los logros propios de `meta/` (_Primer trazo_, _Pincel de oro_…) quedan como están o se unifican con los del motor.
- **Hecho:** Aura es la sala de juegos y Aura Flow es su juego destacado. Texto original:
  Entrada desde el Aura Hub (fase 10). El rail "Jugá en familia" de la Home ya lleva al lobby.
- Cosméticos aplicados en el juego (tintas y estelas) cuando exista el inventario de la cuenta.
- Escalar el servicio realtime a varias máquinas: enrutar cada código de sala a la máquina que la hospeda (por ejemplo, `fly-replay` por prefijo de código) o mover el estado de sala a un almacén compartido.
- Conservar las salas en un despliegue (hoy se cierran con aviso).

---

## Lo que falta

Mirada hacia adelante, ordenada por área. Cada punto dice **qué**, **por qué**, la
**prioridad** (Alta, Media, Baja), el **esfuerzo** (S: días, M: semanas, L: meses) y de qué
**depende**. Incluye los pendientes de las fases de arriba y los de los documentos de cada
área ([SIGNS.md](SIGNS.md), [PLAYER.md](PLAYER.md), [GAMES.md](GAMES.md),
[PERFORMANCE.md](PERFORMANCE.md)), para que nada se pierda.

### Las 10 prioridades

| #   | Qué                                                                                                      | Área            |
| --- | -------------------------------------------------------------------------------------------------------- | --------------- |
| 1   | Revisión de las señas con personas sordas e intérpretes de LSA, **antes de mostrarlas a chicos**         | Señas           |
| 2   | Pruebas en equipos reales: TVs, celulares, cámaras, micrófonos, audio a oído                             | Calidad         |
| 3   | Legal y privacidad: menores, datos biométricos, consentimiento, licencia y derechos del contenido        | Legal           |
| 4   | Base de operación: observabilidad, entornos, secretos, copias de seguridad                               | Infraestructura |
| 5   | Escalar el servicio realtime (varias máquinas, Redis, ruteo por código) y guardar resultados de partidas | Backend         |
| 6   | Eventos de gamificación validados en el servidor, y que todos los juegos sumen (hoy solo Aura Flow)      | Gamificación    |
| 7   | Seguridad: límites de intentos compartidos, PIN parental con PBKDF2, auditoría de dependencias           | Seguridad       |
| 8   | Empaquetado para TV (fase 12): Tizen, webOS y Android TV                                                 | TV              |
| 9   | Bajar el JavaScript inicial: intro de marca aparte y `LazyMotion`                                        | Performance     |
| 10  | Contenido real con derechos: streams propios, doblaje multi-audio, subtítulos reales y DRM               | Contenido       |

### Señas

| Qué                                                                                                                                                                       | Por qué                                                                                              | Prioridad | Esfuerzo | Depende de                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --------- | -------- | -------------------------------------------- |
| **Revisión con personas sordas e intérpretes de LSA**: primero abecedario y números, después el vocabulario; registrar quién revisó cada seña                             | Ninguna seña está validada; mostrar señas erróneas a chicos sordos hace daño. Es la #1               | Alta      | M        | Acuerdo con la comunidad sorda e intérpretes |
| No mostrar Señas en Kids (o mostrarla con aviso reforzado) hasta que exista esa revisión                                                                                  | Kids es el público más sensible                                                                      | Alta      | S        | Decisión de producto                         |
| Gramática propia de la LSA para frases frecuentes del contenido infantil (orden, espacio, clasificadores, rasgos no manuales)                                             | Hoy es español señado palabra por palabra, no LSA                                                    | Alta      | L        | Revisión anterior                            |
| Más vocabulario, guiado por las palabras más usadas en los subtítulos del catálogo                                                                                        | El vocabulario es chico y lo demás se deletrea                                                       | Media     | M        | Revisión; catálogo con subtítulos reales     |
| Probar el micrófono con equipos y ambientes reales                                                                                                                        | Solo se probó con un reconocedor simulado                                                            | Media     | S        | Equipos reales                               |
| Probar el modelo de transcripción en el dispositivo en equipos reales; si anda, empaquetarlo como dependencia en un chunk aparte y servir los pesos desde el propio sitio | Nunca se verificó que cargue ni transcriba; hoy baja la librería de un CDN y los pesos de un tercero | Media     | M        | Equipos reales; presupuesto de JS            |
| Señas grabadas por intérpretes (video o captura de movimiento) para los títulos principales; el personaje como complemento                                                | La calidad de una persona intérprete no se alcanza con un personaje                                  | Media     | L        | Derechos y producción                        |
| Rasgos que faltan en el personaje: mejillas, mirada dirigida, giro del torso, choques entre dedos                                                                         | Varias señas no se pueden representar bien                                                           | Baja      | M        | Revisión (saber cuáles importan)             |
| Servicio de señas en el servidor (léxico versionado, panel de curaduría, transcripción en el servidor)                                                                    | Ver [Microservicios](#señas-1)                                                                       | Media     | L        | Backend                                      |

### Pruebas en equipos reales y calidad

| Qué                                                                                                    | Por qué                                                                           | Prioridad | Esfuerzo | Depende de                   |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | --------- | -------- | ---------------------------- |
| Probar en Smart TVs reales (Tizen, webOS, Android TV): navegación, player, 3D y rendimiento            | Todo se probó en Chromium con user agent de TV                                    | Alta      | M        | Equipos; empaquetado TV      |
| Probar los juegos con celulares reales (iOS y Android) en la misma red y a distancia, incluido agitar  | Los e2e usan pestañas del mismo navegador; el sensor de movimiento nunca se probó | Alta      | S        | Servicio realtime desplegado |
| Probar gestos, juegos con el cuerpo y desbloqueo facial con cámaras reales y distintas luces           | Solo hay pruebas con puntos sintéticos y cámaras falsas                           | Alta      | M        | Equipos                      |
| Escuchar y ajustar sonidos, música de Ritmo y la intro a oído                                          | El audio se prueba con un `AudioContext` simulado                                 | Media     | S        | —                            |
| Medir y bajar los e2e intermitentes: registrar cuántos pasan solo al reintentar (CI reintenta 2 veces) | Los reintentos esconden fallas; ya se corrigió el clic antes de la hidratación    | Media     | S        | —                            |
| Lectores de pantalla reales (NVDA, VoiceOver, TalkBack) y axe en mobile y TV                           | axe corre solo en desktop                                                         | Media     | M        | —                            |
| e2e de reproducción real para todo el player (no solo velocidad, doblaje y subtítulos)                 | Los demás e2e cortan los manifiestos                                              | Baja      | S        | —                            |

### Contenido, derechos y reproducción

| Qué                                                                     | Por qué                                                                    | Prioridad | Esfuerzo | Depende de                          |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------- | --------- | -------- | ----------------------------------- |
| Catálogo con derechos: acuerdos, metadatos propios, ventanas por región | Hoy son videos de demostración de Blender y metadatos de TMDB              | Alta      | L        | Negocio; legal                      |
| Doblaje real: streams con varias pistas de audio (y audiodescripción)   | El panel de doblaje está listo, pero ningún contenido trae más de un audio | Alta      | M        | Contenido; transcodificación        |
| Subtítulos reales por título (hoy los de demo no transcriben el video)  | También alimentan las Señas                                                | Alta      | M        | Contenido                           |
| DRM (Widevine, PlayReady, FairPlay) y servidor de licencias             | Requisito de cualquier contenido con derechos                              | Alta      | L        | Contenido; servicio de reproducción |
| Señal en vivo real (HLS con ventana DVR) y EPG real con guía por horas  | Hoy es un video en loop con una grilla armada por la app                   | Media     | L        | Proveedor de señales; servicio EPG  |
| Avances propios (los de TMDB son de YouTube)                            | El hero y la preview no pueden reproducir avances de TMDB                  | Media     | M        | Contenido                           |
| Miniaturas en la línea de tiempo, capítulos, Chromecast y AirPlay       | Calidad de reproductor premium                                             | Media     | M        | Transcodificación                   |
| Sincronizar las preferencias del reproductor con la cuenta              | Hoy son de cada dispositivo                                                | Baja      | S        | —                                   |
| Refrescar el snapshot de TMDB con un workflow programado que abra un PR | Hoy se graba a mano                                                        | Baja      | S        | Secreto `TMDB_API_KEY`              |
| Ficha de persona, conteos de reacciones reales, búsqueda en el servidor | Ver pendientes de la fase 6                                                | Media     | M        | Servicio de catálogo                |

### TV (fase 12)

| Qué                                                                                               | Por qué                                        | Prioridad | Esfuerzo | Depende de               |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------- | --------- | -------- | ------------------------ |
| Empaquetar para Tizen, webOS y Android TV (Capacitor), con íconos, firma y publicación en tiendas | Sin empaquetado no se instala en una TV        | Alta      | L        | Cuentas de desarrollador |
| Salir de la app con Atrás en Inicio (`application.exit` en Tizen, `close` en webOS)               | Requisito de las tiendas de TV                 | Alta      | S        | Empaquetado              |
| Trampa de foco del control dentro de todos los diálogos                                           | Las flechas pueden salir de un diálogo abierto | Media     | S        | —                        |
| Medir las escenas 3D y el presupuesto de JS en TVs reales                                         | Las TVs son los equipos más lentos             | Media     | S        | Equipos                  |
| Gestos en TV con cámara USB                                                                       | Nunca se probó                                 | Baja      | S        | Equipos                  |
| Pantalla de Ajustes para forzar plataforma y capacidad                                            | La API existe; falta la pantalla               | Baja      | S        | —                        |

### Juegos

| Qué                                                                                                                                                                                                                                      | Por qué                                                   | Prioridad | Esfuerzo | Depende de                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | --------- | -------- | ----------------------------- |
| Que todos los juegos sumen XP, logros y misiones (hoy solo Aura Flow manda eventos a Tu Aura)                                                                                                                                            | La sala de juegos no se conecta con la gamificación       | Alta      | M        | Eventos validados en servidor |
| Pulir los juegos con celulares en equipos reales: latencia, reconexión, permisos de vibración y movimiento                                                                                                                               | Nunca se jugaron con celulares reales de forma registrada | Alta      | M        | Pruebas en equipos reales     |
| Tarjetas con arte en `/aura`: crear `public/textures/games/<slug>.webp` para cada juego                                                                                                                                                  | Hoy todas usan el arte generado (degradé e ícono)         | Media     | S        | Arte                          |
| Generar las texturas de [TEXTURES.md](TEXTURES.md) (hay prompts listos) y listarlas en `public/textures/manifest.json`                                                                                                                   | Hoy el manifiesto está vacío y todo se dibuja por código  | Media     | S        | Arte                          |
| Memoria: qué falta pulir, **a confirmar** con el equipo (no hay pendiente escrito en GAMES.md)                                                                                                                                           | Pedido en la planificación                                | Media     | S        | Definición                    |
| Kit de movimiento: no pausar si el juego usa solo el cuerpo (hoy pausa sin manos 2,6 s), compartir el `AudioContext` de `sound.ts`, opciones de inicio en el foco del control remoto, mover el kit de lienzo a `components/games/motion` | Pendientes del kit en [GAMES.md](GAMES.md)                | Media     | S        | —                             |
| Aura Flow: grosor según la presión del lápiz, cosméticos aplicados en el juego, conservar salas en un despliegue                                                                                                                         | Pendientes de Aura Flow                                   | Baja      | M        | Inventario; realtime escalado |
| Migrar la navegación por foco propia de Aura Flow a Norigin y sus animaciones CSS a `components/motion`                                                                                                                                  | Un solo sistema de foco y de motion                       | Baja      | S        | —                             |

### Performance

| Qué                                                                                                          | Por qué                                                                        | Prioridad | Esfuerzo | Depende de |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | --------- | -------- | ---------- |
| Cargar la intro de marca aparte (lazy) para recuperar el peso que sumó en todas las pantallas                | La intro en el layout raíz subió los topes del player, la entrada y la pizarra | Alta      | S        | —          |
| `LazyMotion` con `m.*`, `zod/mini` en el cliente y diferir lo que el layout arranca para todas las pantallas | Hoy ~318–454 KB gzip por pantalla; la meta original era ~170 KB                | Media     | M        | —          |
| Cache compartida de paletas y respuestas de TMDB (Redis o la base)                                           | Hoy es en memoria por proceso                                                  | Baja      | S        | Redis      |
| Modelo de gestos y pósters de TMDB cacheados para usar sin conexión                                          | Hoy van directo a la red                                                       | Baja      | S        | —          |

### Accesibilidad e idiomas

| Qué                                                              | Por qué                         | Prioridad | Esfuerzo | Depende de |
| ---------------------------------------------------------------- | ------------------------------- | --------- | -------- | ---------- |
| Lectores de pantalla reales y axe en mobile y TV                 | Ver calidad                     | Media     | M        | —          |
| Rescatar lo escrito antes de hidratar (búsqueda, código de sala) | Se pierde al terminar de cargar | Media     | S        | —          |
| Textos revisados por hablantes nativos de inglés                 | Calidad                         | Baja      | S        | —          |
| Portugués (Aura Flow ya tiene un pack en portugués)              | Mercado regional                | Baja      | M        | —          |
| Nombres de canales y programas por región                        | Hoy son los mismos para todos   | Baja      | S        | EPG real   |

### Legal, privacidad y menores

| Qué                                                                                                                                         | Por qué                                                                                   | Prioridad | Esfuerzo | Depende de         |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------- | -------- | ------------------ |
| Política de privacidad y términos en lenguaje simple, revisados por asesoría legal (Ley 25.326 de datos personales y normas vigentes)       | Hay cuentas, perfiles de menores, cámara, micrófono y datos biométricos en el dispositivo | Alta      | M        | Asesoría legal     |
| Consentimiento explícito y registrado para el desbloqueo facial; texto claro de qué se guarda y dónde                                       | Son datos biométricos, aunque no salgan del dispositivo                                   | Alta      | S        | Asesoría legal     |
| Reglas para menores: perfiles Kids sin datos que identifiquen, sin telemetría, sin chat abierto; consentimiento de madres, padres o tutores | Kids, Garabato (chat) y los juegos los usan chicos                                        | Alta      | M        | Asesoría legal     |
| Aviso sobre el servicio de voz del navegador (el audio puede ir al fabricante)                                                              | La voz depende de un tercero                                                              | Media     | S        | —                  |
| Licencia del proyecto (hoy `UNLICENSED`, "A definir") y revisión de marcas (Flow es de terceros)                                            | Para publicar o abrir el código                                                           | Media     | S        | Decisión de dueños |
| Atribuciones de TMDB y de los videos de demostración conforme a sus términos                                                                | Ya hay créditos; revisar que alcancen para uso público                                    | Baja      | S        | —                  |

### Telemetría opcional

| Qué                                                                                                                                                                                                                           | Por qué                                              | Prioridad | Esfuerzo | Depende de                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | --------- | -------- | ----------------------------- |
| Construir la telemetría de [PROMPT_APP.md §14](PROMPT_APP.md#14-opcional-telemetría) **solo si se pide**: apagada por defecto, consentimiento primero, lista cerrada de eventos, nunca en Kids, panel local para ver y borrar | Saber qué se usa y qué falla sin identificar a nadie | Baja      | M        | Legal; servicio de telemetría |

---

## Microservicios y backend (propuesta)

> **Esto es una propuesta, no está implementado.** Hoy Flow Aura es una app de Next.js (que
> además sirve la API de cuentas), **un** servicio de tiempo real por WebSocket y una base
> Postgres. Casi todo el estado del usuario vive en el navegador y se sincroniza como claves
> (`SyncedState`). Lo que sigue describe hacia dónde ir **cuando haga falta**, no un plan a
> ejecutar de una vez.

### Punto de partida

| Pieza               | Hoy                                                                                       | Límite                                                                  |
| ------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| App Next.js         | Páginas, catálogo desde `ContentProvider` (mock o TMDB), API `/api/account/*`             | Límites de intentos y caches en memoria por proceso                     |
| `services/realtime` | Aura Flow, Watch Party, salas y Garabato en un proceso                                    | **Una sola máquina** (`fly.toml`); un despliegue cierra todas las salas |
| Postgres            | Cuentas, perfiles, dispositivos, `SyncedState`; tablas de catálogo y gamificación sin uso | El catálogo no se lee de la base                                        |
| Navegador           | Gamificación, progreso, biometría, gestos, voz, señas                                     | Los eventos de XP los genera el cliente (anti-trampa limitado)          |

### Arquitectura objetivo

```mermaid
flowchart TB
  subgraph Clientes
    WEB["Web / PWA"]
    TV["Apps de TV<br/>(Tizen, webOS, Android TV)"]
    PHONE["Celulares (controles)"]
  end

  CDN["CDN<br/>estáticos, imágenes, segmentos de video"]
  GW["API gateway / BFF<br/>(Next.js como BFF)"]

  subgraph Servicios
    AUTH["Identidad y cuentas"]
    LIB["Biblioteca del perfil<br/>Mi Lista, reacciones, preferencias"]
    CAT["Catálogo y búsqueda"]
    PLAY["Reproducción<br/>licencias, manifiestos, progreso"]
    EPG["EPG y TV en vivo"]
    RT["Realtime<br/>salas, Watch Party, Garabato, Aura Flow"]
    GAM["Gamificación"]
    SIGNS["Señas"]
    REC["Recomendaciones"]
    NOTIF["Notificaciones"]
    TEL["Telemetría (opcional)"]
    MEDIA["Media y transcodificación"]
  end

  BUS[("Bus de eventos")]
  REDIS[("Redis<br/>pub/sub, límites, rankings")]
  PG[("Postgres<br/>una base por servicio")]
  OBJ[("Almacenamiento de objetos")]
  SEARCH[("Índice de búsqueda")]

  WEB & TV --> CDN
  WEB & TV & PHONE --> GW
  WEB & TV & PHONE <-->|WebSocket| RT
  GW --> AUTH & LIB & CAT & PLAY & EPG & GAM & SIGNS & REC & NOTIF & TEL
  RT <--> REDIS
  RT --> BUS
  PLAY --> BUS
  BUS --> GAM & REC & NOTIF & TEL
  AUTH & LIB & CAT & PLAY & EPG & GAM & SIGNS --> PG
  CAT --> SEARCH
  MEDIA --> OBJ
  OBJ --> CDN
  GAM --> REDIS
  GW --> REDIS
```

Ideas que guían el corte:

- **Cada servicio es dueño de sus datos** (su esquema o su base); nadie lee las tablas de otro.
- **Pedidos síncronos** (HTTP/JSON, o gRPC entre servicios si conviene) para lo que el usuario
  espera; **eventos** para lo que puede llegar un momento después (XP, recomendaciones,
  avisos). La tecnología del bus queda **a decidir** (empezar con una tabla "outbox" en
  Postgres o Redis Streams, y pasar a algo más robusto si el volumen lo pide).
- **La lógica pura de `lib/` se reutiliza** en el servidor: el motor de gamificación, los
  motores de juegos y los protocolos zod ya corren en Node.
- **Lo biométrico nunca sale del dispositivo**, en ninguna versión.

### Servicios: responsabilidades, APIs y datos

#### API gateway / BFF

- **Qué hace:** punto de entrada único para clientes. Verifica la sesión (cookie o token de
  dispositivo) y la pasa a los servicios como identidad interna firmada; límites de pedidos
  por IP y por cuenta (en Redis); control de origen y CORS; id de pedido para seguir trazas;
  arma respuestas a medida de cada pantalla (BFF). Next.js puede seguir siendo el BFF de la
  web.
- **APIs:** las públicas de todos los servicios, versionadas (`/v1/...`).
- **Datos:** ninguno propio (solo contadores de límites en Redis).

#### Identidad y cuentas

- **Qué hace:** registro e ingreso, sesiones, perfiles (hasta 6, Kids, PIN), control
  parental, activación de TV por código (como RFC 8628), dispositivos vinculados, ingreso con
  Google o Apple, verificación de email y recuperación de contraseña (con Notificaciones),
  lista de sesiones abiertas.
- **APIs:** `/v1/auth/*` (sign-up, sign-in, sign-out, session), `/v1/profiles/*` (incluye
  `unlock`), `/v1/activation/*`, `/v1/devices/*`, `/v1/parental/*`.
- **Datos:** `User`, `Account`, `Session`, `VerificationToken`, `Profile`, `Device`, PIN
  parental (con PBKDF2, que hoy falta).
- **Eventos que emite:** `user.created`, `profile.created`, `profile.deleted`,
  `device.revoked`.
- **Hoy:** es `lib/accounts/server` dentro de Next; es lo más fácil de extraer porque ya tiene
  contrato (`AccountsBackend`) y pruebas contra Postgres.

#### Biblioteca del perfil

- **Qué hace:** Mi Lista, recordatorios, reacciones, búsquedas recientes, preferencias del
  reproductor; reemplaza a `SyncedState` con datos tipados y sincronización en vivo entre
  dispositivos.
- **APIs:** `/v1/profiles/:id/list`, `/reminders`, `/reactions`, `/preferences`; un canal de
  cambios (WebSocket o SSE) para la sincronización en vivo.
- **Datos:** `MyListItem`, `Rating`, recordatorios y preferencias.
- **Puede empezar dentro de Identidad** y separarse si crece.

#### Catálogo y búsqueda

- **Qué hace:** ingesta (TMDB hoy, metadatos propios mañana) con un trabajo programado que
  reemplaza al snapshot manual; títulos, temporadas, episodios, personas, colecciones,
  géneros; extracción de **paletas aura** (sharp) en un trabajador aparte; **búsqueda en el
  servidor** con un índice (opciones a evaluar: Postgres full-text, Meilisearch u
  OpenSearch); proxy de imágenes del mismo origen (lo pide el Wrapped para dibujar pósters en
  el canvas); conteos reales de reacciones.
- **APIs:** `/v1/titles`, `/v1/titles/:slug`, `/v1/titles/:slug/seasons`, `/v1/search`,
  `/v1/collections/:id`, `/v1/genres`, `/v1/people/:id`, `/v1/images/*`.
- **Datos:** `Title`, `Season`, `Episode`, personas, colecciones, paletas, índice de búsqueda.
- **Hoy:** el `ContentProvider` ya aísla la UI de la fuente; un `ContentProvider` sobre este
  servicio es el cambio natural.

#### Reproducción

- **Qué hace:** derechos de acceso (qué puede ver cada perfil y en qué región), manifiestos
  firmados (URLs con vencimiento), proxy de licencias DRM (Widevine, PlayReady, FairPlay),
  límite de pantallas a la vez, **progreso y "Seguir viendo"** por episodio, latidos de
  reproducción que alimentan a Gamificación (minutos vistos de verdad).
- **APIs:** `POST /v1/playback/sessions` (devuelve manifiesto y licencia),
  `POST /v1/playback/heartbeat`, `GET/PUT /v1/profiles/:id/progress`, `/v1/drm/license`.
- **Datos:** `WatchProgress` (por episodio), sesiones de reproducción, derechos.
- **Eventos:** `playback.minute`, `playback.completed`.
- **Depende de** tener contenido con derechos.

#### EPG y TV en vivo

- **Qué hace:** canales, grilla real (ingesta de guías de proveedores), "en vivo ahora",
  señales HLS con ventana DVR, nombres por región.
- **APIs:** `/v1/channels`, `/v1/channels/:id/schedule?from&to`, `/v1/live/now`.
- **Datos:** `Channel`, `Program`.

#### Realtime

- **Qué hace:** lo de hoy (Aura Flow, Watch Party, salas, Garabato) pero con **varias
  máquinas**:
  - **Ruteo por código de sala:** cada sala vive en una máquina; el gateway o el proxy
    (por ejemplo, `fly-replay` por prefijo de código) manda cada conexión a la máquina que la
    hospeda (sesiones "pegajosas").
  - **Redis pub/sub** para presencia y para mensajes entre máquinas cuando haga falta
    (por ejemplo, la Watch Party con miles de salas), y **fotos de estado** de cada sala para
    sobrevivir a un despliegue (hoy las salas se pierden).
  - **Resultados de partidas** guardados y emitidos como eventos (`game.ended`) para que
    Gamificación acredite XP sin confiar en el celular.
  - Chat de texto o voz en Watch Party, pasar el control, invitar contactos.
- **APIs:** WebSocket en `/`, `/party`, `/sala`, `/garabato`; `/health`; métricas.
- **Datos:** estado efímero en memoria y Redis; resultados de partidas en Postgres.

#### Gamificación

- **Qué hace:** recibe eventos **de los servidores** (Reproducción, Realtime) y los aplica con
  el mismo motor puro de `lib/gamification`: XP, niveles, racha, misiones, logros, pase,
  cartas; **anti-trampa** (solo eventos de fuentes de confianza, idempotencia por id, topes
  diarios, fechas acotadas); rankings entre amigos o globales (Redis); Aura+ con pagos;
  inventario de cosméticos que se pueden equipar.
- **APIs:** `GET /v1/profiles/:id/aura`, `/v1/leaderboards/*`, `/v1/inventory/*`;
  consumidor de eventos.
- **Datos:** `XpEvent` (ledger), `Achievement`, `ProfileAchievement`, `Quest`,
  `ProfileQuest`, `Streak`, `SeasonPass`, `CollectibleCard`, `ProfileCard`.
- **Hoy:** el navegador genera los eventos y el servidor solo valida la copia sincronizada.

#### Señas

- **Qué hace:**
  - **Léxico versionado:** las señas como datos (no código), con versión, quién revisó cada
    una y cuándo; los clientes bajan la versión publicada.
  - **Panel de curaduría** para personas sordas e intérpretes de LSA: ver la seña en el
    personaje, corregir, comentar, aprobar. Ninguna seña llega a Kids sin aprobación.
  - **Transcripción en el servidor** (con Whisper u otro modelo) como alternativa al modelo en
    el dispositivo, para equipos que no pueden correrlo; y pistas de señas precalculadas
    desde los subtítulos del catálogo.
- **APIs:** `/v1/signs/lexicon?version=`, `/v1/signs/reviews/*`, `/v1/signs/transcribe`
  (asíncrono), `/v1/titles/:slug/sign-track`.
- **Datos:** léxico y versiones, revisiones, pistas por título.
- **Privacidad:** el audio que se manda a transcribir no se guarda; opción apagada por defecto.

#### Recomendaciones

- **Qué hace:** pasa al servidor lo que hoy hace `lib/library/recommend.ts` (géneros vistos con
  más peso a lo reciente) y, con datos, modelos mejores; "Porque viste X" y "Tu Aura
  recomienda".
- **APIs:** `/v1/profiles/:id/recommendations`.
- **Datos:** señales derivadas de los eventos de reproducción (nunca de Kids sin acuerdo
  explícito).

#### Notificaciones

- **Qué hace:** push web (VAPID) y en apps, email (verificación, recuperar contraseña);
  recordatorios de racha, de estrenos y de Watch Party; preferencias y horarios silenciosos
  por perfil.
- **APIs:** `/v1/notifications/subscriptions`, `/v1/notifications/preferences`; consumidor de
  eventos.

#### Telemetría (opcional)

- Tal cual [PROMPT_APP.md §14](PROMPT_APP.md#14-opcional-telemetría): **apagada por defecto**,
  consentimiento primero, lista cerrada de eventos validada con zod, nunca en perfiles Kids,
  solo conteos por día, retención de 90 días, sin cookies de terceros ni IP guardada.
- **APIs:** `POST /v1/telemetry` (lotes).

#### Media y transcodificación

- **Qué hace:** recibe los masters, los empaqueta en CMAF (HLS y DASH) con **varias pistas de
  audio** y subtítulos, genera miniaturas para la línea de tiempo (trickplay), cifra para DRM
  y publica en almacenamiento de objetos detrás del CDN.
- **APIs:** internas (`/v1/media/jobs`); trabajos en cola.
- **Datos:** masters y derivados en almacenamiento de objetos; estado de trabajos.

### Observabilidad

- **Logs** estructurados en JSON con id de pedido y sin datos personales (como el resumen de
  partidas que ya escribe el servicio realtime).
- **Métricas:** pedidos, errores y latencia por ruta; salas abiertas y mensajes por segundo en
  realtime (ampliar `/health`); errores del player y tiempo hasta el primer cuadro; JS
  inicial por ruta (ya existe en CI).
- **Trazas** distribuidas (OpenTelemetry) desde el gateway hasta cada servicio.
- **Alertas** con guardias: caída del servicio realtime, errores de ingreso, fallas de
  licencias.
- **SLOs** iniciales a acordar (por ejemplo: disponibilidad de ingreso y reproducción, latencia
  de trazo en Aura Flow, que hoy da p95 de 2,3 ms en la prueba de carga local).

### Infraestructura

- **Contenedores** para cada servicio (ya existe el `Dockerfile` del realtime).
- **Orquestación:** seguir con una plataforma administrada (Fly.io hoy) mientras alcance;
  Kubernetes solo si la cantidad de servicios y el tráfico lo justifican.
- **Infraestructura como código** (por ejemplo, Terraform) para bases, Redis, CDN y DNS.
- **Entornos:** desarrollo, staging (con datos falsos) y producción; vistas previas por pull
  request para la web.
- **Secretos** en un gestor (los de la plataforma o uno dedicado), rotación de
  `TOKEN_SECRET` y claves de TMDB; nunca en el repositorio.
- **CDN** para estáticos, imágenes y segmentos de video.
- **Copias de seguridad** de Postgres con restauración probada; retención definida.

### Seguridad

- Límites de intentos en Redis compartidos entre instancias (hoy en memoria por proceso).
- PIN del control parental con PBKDF2 y límite en el servidor.
- Revisión contra OWASP ASVS / Top 10; cabeceras de seguridad y CSP.
- Auditoría de dependencias en CI (`pnpm audit` o un bot de actualizaciones) y fijar con
  integridad lo que hoy se baja de terceros en el navegador (el modelo de gestos, y el
  experimento de señas que trae una librería de un CDN y pesos de un tercero), o servirlo
  desde el propio sitio.
- **Biometría siempre en el dispositivo**; nada de rostros ni señas de la contraseña en el
  servidor.
- **Menores:** sin chat abierto ni datos que identifiquen en Kids; moderación en Garabato
  (Aura Flow ya filtra nombres e intentos).
- Pruebas de penetración antes de abrir al público.

### Plan de migración por etapas (patrón estrangulador)

Se extrae de a una pieza, poniendo el servicio nuevo detrás de la misma interfaz que ya usa la
app, y se apaga lo viejo cuando lo nuevo está probado.

| Etapa | Qué                                                                                                               | Por qué primero                                                                                          |
| ----- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| M0    | Base: observabilidad, entornos, IaC, secretos, Redis compartido, copias de seguridad                              | Sin esto no se puede separar nada con seguridad                                                          |
| M1    | **Realtime escalable**: ruteo por código, Redis, fotos de estado, resultados de partidas como eventos             | Ya es un servicio aparte y su límite (una sola máquina) es el riesgo de escala más concreto              |
| M2    | **Gamificación en el servidor** consumiendo eventos de realtime (y luego de reproducción); todos los juegos suman | Cierra el agujero de anti-trampa (hoy el celular acredita el XP) y conecta la sala de juegos con Tu Aura |
| M3    | **Identidad** fuera de Next (Next queda como BFF); límites en Redis; PIN parental con PBKDF2; Google/Apple        | Todos los demás servicios necesitan identidad; ya tiene contrato y pruebas contra Postgres               |
| M4    | **Catálogo y búsqueda** con base propia e índice; `ContentProvider` que lo consume; ingesta programada            | El índice entero viaja hoy al navegador y el catálogo no es editable                                     |
| M5    | **Señas**: léxico versionado y panel de curaduría (antes que la transcripción en el servidor)                     | La revisión por la comunidad sorda es la prioridad #1 y necesita una herramienta                         |
| M6    | **Reproducción, media y DRM**; luego **EPG** real                                                                 | Solo tiene sentido con contenido con derechos                                                            |
| M7    | **Notificaciones**, **Recomendaciones** y **Telemetría** (opcional)                                               | Valor agregado sobre una base estable                                                                    |

### Lo que no se busca (no objetivos)

- No partir todo en microservicios de una vez ni crear servicios diminutos: se separa cuando
  hay una razón concreta (escala, seguridad, dueño distinto).
- No reescribir el frontend: la app de Next sigue siendo la web y el BFF.
- No mandar al servidor datos biométricos, imágenes de cámara ni audio del micrófono para
  guardarlos.
- No prender telemetría por defecto ni medir a perfiles Kids.
- No montar Kubernetes ni multi-región activa-activa antes de necesitarlo.
- No perder el modo sin servidor: la demo estática en GitHub Pages tiene que seguir andando.
