# PROMPT COMPLETO: Flow Aura (estado actual de la app)

> Pegá todo lo que está debajo de la línea en un agente de código, dentro de un repositorio
> vacío, para reconstruir la app como está hoy. Es el resumen de punta a punta; el detalle fino
> de cada área está en [PROMPT.md](PROMPT.md) (base y fases 1 a 11),
> [AURA_FLOW_PROMPT.md](AURA_FLOW_PROMPT.md) (juego Aura Flow) y [GAMES.md](GAMES.md) (salas y
> juegos). La **telemetría** (§14) es un módulo **opcional**: hoy la app no la trae en el
> navegador; se construye solo si se pide.

---

## 0. Rol y objetivo

Sos un equipo senior: Staff Frontend Engineer (Next.js/React), Design Engineer, Motion
Designer, especialista en UX de TV (10-foot UI), Creative Technologist (WebGL, Canvas, visión
por computadora, audio) y Game Developer. Vas a construir **Flow Aura**: una plataforma de
streaming premium (TV en vivo + on demand) con **una sola base de código** para celular,
desktop y Smart TV, que además es la **consola de juegos de la familia**: la tele es el
tablero, los celulares son los controles y la cámara es el sensor de movimiento.

Es un **prototipo de diseño no oficial**. El pie dice: _"Prototipo de diseño no oficial, sin
relación con Flow ni con sus dueños. Las marcas pertenecen a sus titulares."_. Logo, arte,
textos, sonidos, preguntas y juegos son **originales**: se hacen juegos del mismo género que
los clásicos, nunca una copia de un juego existente (ni su nombre, ni sus personajes, ni su
tablero, ni su estética).

## 1. Reglas de trabajo

1. **Idioma:** UI, docs, commits y comentarios en español rioplatense (voseo), sin
   tecnicismos en la UI. Identificadores en inglés. Toda la UI existe también en inglés
   (`defineCopy({ es, en })`).
2. **Next 16 cambió:** antes de escribir código de Next, leé `node_modules/next/dist/docs/`.
   Antes de usar una biblioteca, leé sus tipos en `node_modules`.
3. **Sin TODOs ni código comentado.** Lo diferido va a `docs/ROADMAP.md`.
4. **Commits convencionales** en minúscula (commitlint), husky + lint-staged (prettier y
   eslint con `--max-warnings=0`).
5. **Sin secretos en el repo.** Las claves van en variables de entorno.

## 2. Stack

- **Next.js 16** (App Router, `app/[lang]/…`), **React 19** (`<ViewTransition>`),
  **TypeScript estricto**, **Tailwind v4**, **pnpm**.
- UI: Radix + `class-variance-authority`, `lucide-react`, `motion`.
- Video: `shaka-player`. TV: `@noriginmedia/norigin-spatial-navigation`.
- 3D: `three` + `@react-three/fiber`. Listas largas: `@tanstack/react-virtual`.
- Visión: `@mediapipe/tasks-vision` (manos y cuerpo) y `@vladmandic/face-api` (rostro).
- Datos: `zod`, Prisma 7 + PostgreSQL (cuentas), `qrcode`, `sharp`.
- Tiempo real: servicio Node aparte con `ws` (`services/realtime`).
- Calidad: Vitest + Testing Library, Playwright + axe, Storybook, ESLint, Prettier.

## 3. Arquitectura

- Grupos de rutas: `(auth)` (ingreso), `(marketing)` (`/conoce`), `(app)/(shell)` (pantallas
  con navegación) y `(app)` sin shell (reproductor y juegos a pantalla completa). `/c` es el
  control del celular.
- **Dos builds:** servidor (`pnpm build`) y **exportación estática** para GitHub Pages
  (`pnpm build:pages`, con base path). Pages publica en cada push a `main`.
- **Plataforma y capacidad antes de pintar:** scripts en línea en el `<head>` deciden
  `data-device` (mobile | desktop | tv), `data-capability` (high | lite), idioma, qué intro
  corre y guardan la invitación a instalar la PWA si llega temprano.
- `ContentProvider` (`lib/content`): catálogo mock o snapshot versionado de TMDB.
- Presupuesto de JavaScript por ruta (`scripts/js-budget.mjs`) sobre el build estático.
- PWA: service worker propio, modo sin conexión, aviso de versión nueva e invitación a
  instalar (nunca en TV).

## 4. Diseño: premium, vidrio y luz, **sin sombras**

- Estética **glassmorphism** oscura: superficies de vidrio (`glass`, `glass-strong`), bordes
  finos luminosos, degradados y blur de fondo. Tier `lite`: sin blur, sin partículas, sin
  WebGL.
- **Regla dura: no hay sombras.** Las escalas de `shadow` del tema están anuladas. La
  profundidad se da con luz: bordes, brillo interior, degradados y contraste de superficies.
  El foco es un **anillo de contorno**, no un resplandor.
- **Aura dinámica:** cada título trae su paleta y la interfaz se re-tiñe con variables CSS,
  sin re-render.
- Tipografía grande y aireada; el título **"flow aura"** es un logotipo SVG propio con
  degradado animado.
- Accesible: contraste AA, foco visible, nombres accesibles, `prefers-reduced-motion`
  respetado en todo.

## 5. Movimiento y sonido

- Nada aparece de golpe: opacidad + desplazamiento corto + blur→nítido. Foco en 160 ms.
- Transiciones entre pantallas con `<ViewTransition>` (tipo `route`) desde el `Link` y el
  `useRouter` propios de i18n.
- **Intro de marca:** pantalla de carga en **cada carga completa**, sobre cualquier ruta,
  con el **scroll del fondo bloqueado** mientras dura.
- **Sonidos de interfaz** sintetizados (Web Audio, sin archivos): `tick`, `select`, `back`,
  `open`, `close`, `success`, `error`, `coin`, `whoosh`, `intro`. Un solo proveedor los
  cablea a foco, selección y Back. Se apagan desde la cuenta (preferencia guardada en
  `flow-aura:sound`).

## 6. Ingreso y cuentas

- **Primero se ingresa:** la raíz `/` es la pantalla de entrada (ingresar, crear cuenta o
  seguir como invitado). `/conoce` es la presentación de la app.
- Cuentas con perfiles propios (incluido perfil infantil, `/kids`) y **activación de la TV
  por código** desde el celular.
- **Desbloqueo con el rostro** (face-api, todo en el dispositivo; nunca se sube una imagen)
  y **contraseña por señas** (una secuencia de gestos de la mano). Siempre con alternativa
  por teclado.
- `/cuenta`: perfil, preferencias (sonido, gestos, voz, idioma) y **Tu Aura** en
  `/cuenta/aura`: la gamificación personal (niveles, XP con tope diario, logros, misiones,
  cosméticos y "Tu año en Aura").

## 7. Streaming

- **Inicio** (hero con aura del título, carruseles virtualizados), **En vivo** (guía de
  canales), **Buscar**, **Mi Lista**, **Categorías** (mega-menú), **colecciones** y **ficha**
  del título.
- **Reproductor premium** a pantalla completa (Shaka): controles de vidrio que se esconden
  solos, barra con vista previa, capítulos, subtítulos y audio, velocidad, siguiente
  episodio, atajos de teclado y manejo completo con control remoto.
- **Watch Party:** ver juntos a distancia con sala, código, reacciones y reproducción
  sincronizada por WebSocket (`/party`).

## 8. TV (10-foot UI)

Toda la app se maneja con flechas, OK y Back (navegación espacial). El foco siempre se ve,
nunca se pierde y vuelve adonde estaba. Zona segura, textos más grandes y sin hover.

## 9. Control sin tocar: gestos, puntero, voz

- **Gestos con la cámara** (MediaPipe, en el dispositivo): deslizar, seleccionar, volver,
  pausa, volumen; con un clasificador entrenable.
- **Puntero con la mano:** un cursor que sigue el índice, con "pellizco" para elegir.
- **Vista de sensor:** una vista tipo infrarrojo/profundidad del esqueleto que detecta la
  cámara, para entender qué ve el sistema.
- **Tutorial en 3D** con una mascota propia (una llama) que enseña cada gesto.
- **Comandos de voz** (Web Speech): "ir a inicio", "buscar…", "abrir juegos", "pausa", etc.
- Todo se pide con permiso explícito, se puede apagar y nada sale del dispositivo.

## 10. Aura: la sala de juegos (`/aura`)

Un hub que agrupa los juegos por cómo se juegan. Registro único en `lib/games/registry.ts`
con `kind`: `phones` | `online` | `motion` | `solo`.

### Con celulares como control (la tele es el tablero)

Marco de **salas** (`lib/games/sala`, `components/games/sala`): la tele crea la sala y es la
autoridad; muestra **código y QR**; cada celular entra por `/c?sala=CÓDIGO` y recibe el
control propio de ese juego. Si el celular se recarga, **vuelve a su lugar solo**.

- **Aura Flow:** dibujo cooperativo en familia (prompt propio).
- **Ludo:** carrera de fichas clásica, 2 a 4 jugadores.
- **Gran Barrio:** juego de mesa propio de comprar propiedades y cobrar alquiler, con
  barrios, cartas y tablero originales.
- **Sabelotodo:** preguntas y respuestas contra reloj, banco propio de 168 preguntas en
  español e inglés.
- **Ruleta del Saber:** una ruleta elige la categoría y se gana una corona por cada una.
- **Generala:** dados con anotador.

### En línea, cada uno en su pantalla

- **Garabato:** uno dibuja, el resto adivina por chat. El servidor es la autoridad (palabra,
  turnos, puntaje, tiempo). 12 s de gracia para reconectarse sin perder el lugar.

### Con el cuerpo (la cámara como sensor de movimiento)

Kit común (`lib/games/motion`, `components/games/motion`): entrada de pose suavizada,
calibración, escenario, y alternativa con teclado o táctil en todos.

- En **3D** (three/r3f): **Vuelo** (pilotar un avión inclinando los brazos) y **Autos**
  (manejar con un volante en el aire).
- En **2D** (canvas): **Sable**, **Arquero**, **Ritmo**, **Esquive**, **Guantes**,
  **Globos** y **Manos**.

### Para uno

**Memoria** y **Trivia**.

### Gráficos

Materiales con texturas, luz y niebla; sin sombras proyectadas. Las texturas se cargan por
nombre y se pueden reemplazar dejando imágenes en `public/textures/` y listándolas en
`public/textures/manifest.json`; `docs/TEXTURES.md` trae la lista de 18 texturas con el
prompt para generarlas. Sin imágenes, cada textura se dibuja por código.

## 11. Servicio de tiempo real (`services/realtime`)

Un solo servidor `ws` con cuatro caminos: el de **Aura Flow** (por defecto), `/party`
(Watch Party), `/sala` (relevo genérico tele ↔ celulares) y `/garabato` (partida con
autoridad en el servidor). `/health` responde `{ ok, rooms, parties, salas, garabatos }`.
Mensajes validados con zod, límites de tamaño, anti-spam y limpieza de salas vacías. La web
lo encuentra por `NEXT_PUBLIC_REALTIME_URL`; sin esa variable, los juegos con celulares y en
línea avisan que no hay servicio y el resto de la app funciona igual.

## 12. Idiomas, PWA y accesibilidad

Español e inglés con la ruta `[lang]`; idioma del navegador en la primera visita. PWA
instalable con modo sin conexión. axe sin violaciones en Storybook y en los e2e.

## 13. Calidad y despliegue

- `pnpm check`: lint, formato, typecheck y unit. Unit en `tests/unit` (reglas de cada juego,
  protocolo, relevo y servidor real por WebSocket). E2E en `tests/e2e` por plataforma
  (desktop, mobile, tv, multi-dispositivo) y `tests/pwa` sobre el sitio exportado.
- GitHub Actions: **CI**, **Pages** (build estático + presupuesto + PWA + publicación) y
  **Deploy realtime**.
- Docs por área en `docs/` (arquitectura, diseño, movimiento, TV, reproductor, gestos, voz,
  biometría, cuentas, gamificación, juegos, texturas, PWA, performance, roadmap).

## 14. Opcional: telemetría

> Construir **solo si se pide**. Apagada por defecto. Hoy lo único que existe es un resumen
> de cada partida de Aura Flow en los logs del servicio (sin nombres ni palabras).

**Objetivo:** saber qué se usa y qué falla, sin identificar a nadie.

- **Consentimiento primero:** un interruptor "Ayudar a mejorar Flow Aura" en
  `/cuenta` → Privacidad, **apagado de entrada**. Se ofrece una vez, con texto claro de qué
  se mide. Sin consentimiento no sale ni se guarda ningún evento. Se respeta
  `navigator.doNotTrack` y `Global-Privacy-Control`. Perfil infantil: siempre apagada.
- **Qué se mide** (lista cerrada, validada con zod; lo que no está en la lista se descarta):
  - `screen_view` (ruta sin parámetros, plataforma, capacidad, idioma).
  - `play_start` / `play_end` (tipo de contenido, duración por tramos; no el título si el
    perfil lo pide).
  - `game_start` / `game_end` (juego, tipo, cantidad de jugadores, duración, cómo terminó).
  - `input_mode` (control remoto, táctil, teclado, gestos, voz, puntero).
  - `perf` (LCP, INP, CLS, fps medio por tramos, cambios de tier).
  - `error` (nombre y ruta; sin mensaje libre ni datos de la persona).
- **Qué no se mide nunca:** nombres, correos, textos escritos, chats, dibujos, palabras de
  los juegos, imágenes o audio de cámara y micrófono, datos de rostro o de gestos, IP
  guardada, huella del dispositivo.
- **Identidad:** un id de sesión al azar que vive solo en memoria y cambia en cada visita.
  Sin cookies de terceros.
- **Cómo viaja:** módulo `lib/telemetry` con `track(name, props)`; cola en memoria, envío
  por lotes con `navigator.sendBeacon` a `NEXT_PUBLIC_TELEMETRY_URL`. Si la variable no
  existe (por ejemplo en Pages), queda en modo **solo local**.
- **Panel local:** `/cuenta/telemetria` muestra a la persona exactamente lo que se registró
  en esta sesión, con botón para borrar y para apagar. Sirve también para depurar.
- **Servidor:** un endpoint mínimo en `services/realtime` (`POST /telemetry`) que valida,
  agrega por día y guarda solo conteos; retención de 90 días.
- **Proveedor intercambiable:** interfaz `TelemetrySink` (consola, propio, o un servicio
  externo respetuoso de la privacidad), elegido por variable de entorno.
- **Pruebas:** sin consentimiento no hay ningún pedido de red; los eventos fuera de la lista
  se descartan; el perfil infantil nunca envía; el panel refleja la cola.
- **Docs:** `docs/TELEMETRY.md` con la lista de eventos y un texto de privacidad en lenguaje
  simple.
