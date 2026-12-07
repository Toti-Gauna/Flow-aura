# Roadmap

| #   | Fase                                                        | Estado    |
| --- | ----------------------------------------------------------- | --------- |
| 1   | Fundaciones (scaffold, tokens, tooling, testing, Storybook) | Completa  |
| 2   | Design system + tokens de motion                            | Completa  |
| 3   | Capa de datos (Prisma, seed, ContentProvider, paleta aura)  | Completa  |
| 4   | Device tiers + navegación (incl. foco espacial TV)          | Completa  |
| 5   | Home, rails, cards, hero + re-tinción aura                  | Pendiente |
| 6   | Detalle, búsqueda, Mi Lista, Kids                           | Pendiente |
| 7   | Player custom + TV en vivo + EPG                            | Pendiente |
| 8   | 3D: intro, perfiles, Top 10, landing, cartas                | Pendiente |
| 9   | Auth + perfiles + activación por código en TV               | Pendiente |
| 10  | Gamificación + Aura Hub + Watch Party + Wrapped             | Pendiente |
| 11  | PWA/offline, i18n, accesibilidad, performance               | Pendiente |
| 12  | QA final, documentación y empaquetado TV                    | Pendiente |

### Fase 2: para más adelante

- Fuente display (General Sans): sigue pendiente de descarga, ver [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md#tipografía).
- Migrar las animaciones CSS de la G5 de Aura Flow (`orb-land`, `pop-in`…) a los presets de `components/motion` donde aporten (coreografías con stagger o `layoutId`).
- Popover, Menu y Select del design system, cuando los pida una pantalla (fases 5–7).

### Fase 3: para más adelante

- `ContentProvider` sobre la base de datos (hoy el seed copia el mock a Postgres, pero la app lee del proveedor). Tiene sentido cuando haya catálogo editable o ingesta propia.
- Arte del mock con `next/image`: los SVG necesitan `dangerouslyAllowSVG` con CSP, o generar versiones raster (AVIF/WebP) en `content:art`. Se decide en la fase 5, con las cards.
- Progreso por episodio: `WatchProgress` guarda el episodio actual por título; si hace falta historial por episodio, sumar una tabla (fase 7, player).
- Logos y mapas de profundidad de TMDB (`/images`) para el hero 2.5D (fases 5 y 8).
- Cache compartida de paletas y respuestas de TMDB (Redis o la base) para varias instancias; hoy es en memoria por proceso.
- Cartas coleccionables con arte propio (hoy reusan el póster y la paleta del título).

### Fase 4: para más adelante

- Mega-menú de categorías en la barra superior de desktop (fase 6, con búsqueda y géneros).
- Pantalla de Ajustes para forzar plataforma y capacidad (la API ya existe: `setDeviceOverride`, `setCapabilityOverride`).
- Pausar la navegación espacial mientras hay un diálogo abierto y atrapar el foco del control dentro de él (hoy Back no navega con un diálogo abierto, pero las flechas siguen activas).
- Migrar la navegación por foco propia de Aura Flow (`lib/device/spatial-navigation.ts`) a Norigin.
- Salir de la app con Back en Inicio (Tizen `application.exit`, webOS `close`) al empaquetar (fase 12).
- Cards y rails definitivos de la Home: hoy `PosterTile` y `CatalogRails` son la versión mínima para probar la navegación (fase 5).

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
- Acreditar XP, logros y misiones de Aura Flow a cuentas (fase 9, Auth) y mostrarlos en el Aura Hub (fase 10). Las reglas ya están en `lib/games/aura-flow/meta/`.
- Rail "Jugá en familia" en la Home (fase 5) y entrada desde el Aura Hub (fase 10).
- Cosméticos aplicados en el juego (tintas y estelas) cuando exista el inventario de la cuenta.
- Escalar el servicio realtime a varias máquinas: enrutar cada código de sala a la máquina que la hospeda (por ejemplo, `fly-replay` por prefijo de código) o mover el estado de sala a un almacén compartido.
- Conservar las salas en un despliegue (hoy se cierran con aviso).
