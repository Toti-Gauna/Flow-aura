# Roadmap

| #   | Fase                                                        | Estado    |
| --- | ----------------------------------------------------------- | --------- |
| 1   | Fundaciones (scaffold, tokens, tooling, testing, Storybook) | Completa  |
| 2   | Design system + tokens de motion                            | Pendiente |
| 3   | Capa de datos (Prisma, seed, ContentProvider, paleta aura)  | Pendiente |
| 4   | Device tiers + navegación (incl. foco espacial TV)          | Pendiente |
| 5   | Home, rails, cards, hero + re-tinción aura                  | Pendiente |
| 6   | Detalle, búsqueda, Mi Lista, Kids                           | Pendiente |
| 7   | Player custom + TV en vivo + EPG                            | Pendiente |
| 8   | 3D: intro, perfiles, Top 10, landing, cartas                | Pendiente |
| 9   | Auth + perfiles + activación por código en TV               | Pendiente |
| 10  | Gamificación + Aura Hub + Watch Party + Wrapped             | Pendiente |
| 11  | PWA/offline, i18n, accesibilidad, performance               | Pendiente |
| 12  | QA final, documentación y empaquetado TV                    | Pendiente |

## Aura Flow (juego cooperativo TV + celulares)

Prompt completo en [AURA_FLOW_PROMPT.md](AURA_FLOW_PROMPT.md); documentación técnica en [AURA_FLOW.md](AURA_FLOW.md).

| #   | Fase                                                                          | Estado    |
| --- | ----------------------------------------------------------------------------- | --------- |
| G1  | Fundaciones de realtime (protocolo, máquina de estados, servicio `ws`)        | Completa  |
| G2  | Lobby y emparejamiento (QR, `/j/[code]`, presencia, reconexión en UI)         | Completa  |
| G3  | Motor de dibujo (DrawPad, suavizado, tablero de 3 capas)                      | Completa  |
| G4  | Adivinanza avanzada (sinónimos, plurales, artículos) y ajuste de reglas       | Pendiente |
| G5  | Motion, FX y sonido                                                           | Pendiente |
| G6  | Contenido y meta (packs de palabras, resultados, gamificación)                | Pendiente |
| G7  | Robustez y seguridad (moderación, fuerza bruta, carga, e2e multi-dispositivo) | Pendiente |
| G8  | Lanzamiento (despliegue del servicio realtime, documentación)                 | Pendiente |

Fuera de alcance por ahora: adaptador multi-pestaña con `BroadcastChannel` para demos en un solo navegador.

Pendiente para G4 desde la G3: elegir la palabra entre las 3 opciones y adivinar desde el celular (hoy la palabra se elige sola al vencer el tiempo). Para más adelante: grosor según la presión del lápiz (hoy depende solo de la velocidad).
