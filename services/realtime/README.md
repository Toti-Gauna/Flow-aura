# services/realtime

Servicio WebSocket de **Aura Flow**. Es un adaptador delgado sobre `Gateway`
(`lib/games/aura-flow/engine`): toda la lógica de salas vive en `lib/` y se comparte
con el adaptador en memoria que usan los tests y Storybook.

El mismo proceso atiende, por ruta, otros tres relays (también con la lógica en `lib/`):

| Ruta        | Qué es                                                              | Lógica                       |
| ----------- | ------------------------------------------------------------------- | ---------------------------- |
| `/`         | Aura Flow                                                           | `lib/games/aura-flow/engine` |
| `/party`    | Watch Party                                                         | `lib/party/relay.ts`         |
| `/sala`     | Salas con celulares de control (Ludo, Generala, Gran Barrio…)       | `lib/games/sala/relay.ts`    |
| `/garabato` | Garabato: dibujar y adivinar online, con el servidor como autoridad | `lib/games/garabato/hub.ts`  |

```bash
pnpm dev:realtime      # ws://localhost:4001 con recarga
pnpm dev:all           # Next.js + realtime
pnpm build:realtime    # bundle en services/realtime/dist/index.mjs
pnpm start:realtime    # ejecuta el bundle
```

| Variable            | Default   | Descripción                                                        |
| ------------------- | --------- | ------------------------------------------------------------------ |
| `PORT`              | `4001`    | Puerto HTTP/WebSocket                                              |
| `HOST`              | `0.0.0.0` | Interfaz (0.0.0.0 permite celulares de la red local)               |
| `ALLOWED_ORIGINS`   | —         | Orígenes permitidos, separados por coma. Obligatorio en producción |
| `ROOM_IDLE_MINUTES` | `240`     | Minutos sin actividad antes de cerrar una sala                     |

`GET /health` responde `{ ok: true, rooms, parties, salas, garabatos }` (salas abiertas de cada tipo).
