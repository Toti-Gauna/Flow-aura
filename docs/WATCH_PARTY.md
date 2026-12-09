# Watch Party

Mirar lo mismo al mismo tiempo desde varias pantallas, con presencia y reacciones. Quien abre
la sala (el **anfitrión**) maneja la reproducción; los demás la siguen.

## Cómo se usa

1. En la ficha de un título, **Ver juntos** abre el player como anfitrión de una sala nueva,
   en el mismo punto que "Reproducir" (`/watch/<título>?party=<código>&anfitrion=1`).
2. El player muestra la sala ("Watch Party 482913 · 2 personas" con las iniciales y el color
   de cada perfil) arriba a la derecha, o debajo del título en el celular, y, para el
   anfitrión, la invitación: un **QR** y el código de 6 números.
3. Para sumarse: escanear el QR o entrar a **`/party`** y tipear el código con el teclado
   numérico (también con los números del teclado o del control remoto). La página espera a
   saber qué se está viendo y abre el player en ese título y episodio.
4. Los invitados ven "La reproducción la maneja …": play, pausa, saltos y cambios de episodio
   o de título del anfitrión les llegan solos.
5. Cualquiera manda **reacciones** (risa, wow, amor, fuego, aplauso, miedo) desde la barra de
   la derecha: suben flotando en todas las pantallas, con el color de quien las mandó.
6. Si el anfitrión sale, la sala termina para todos ("La Watch Party terminó": se puede
   seguir mirando por cuenta propia). Un código que no existe, una sala llena (12) o un código
   ocupado avisan lo mismo en `/party` y en el player.

Entrar a una sala cuenta para la racha y suma XP (25, o 40 al anfitrión) una vez por sala.

## Cómo está hecho

```
lib/party
  ├─ protocol.ts   mensajes con zod, código de 6 dígitos, constantes y expectedPosition()
  ├─ relay.ts      PartyRelay: salas en memoria del servicio realtime
  ├─ client.ts     PartyClient: por el relay (WebSocket) o local (BroadcastChannel)
  └─ links.ts      /party?code=, el QR y los parámetros del player
components/party
  ├─ party-connection.ts  elige el cliente y el id del integrante (por pestaña)
  ├─ use-watch-party.ts   conexión, presencia, reacciones y sincronía con el <video>
  ├─ party-overlay.tsx    la capa sobre el player (presencia, reacciones, QR, avisos)
  ├─ party-button.tsx     "Ver juntos" en la ficha
  └─ party-join.tsx       /party
services/realtime         el relay en /party (además de Aura Flow en /)
```

- **Protocolo:** el cliente manda `join` (código y `{id, nombre, color, anfitrión}`),
  `state` (`{slug, nombre, parte, posición, reproduciendo}`), `react` y `leave`; el servidor
  manda `presence`, `state`, `react`, `error` (`not-found`, `full`, `taken`, `invalid`,
  `slow-down`) y `ended`. Todo pasa por zod en los dos lados.
- **Relay** (`services/realtime`, ruta `/party`): el anfitrión crea la sala al entrar; solo él
  publica el estado, que se reenvía a los demás y se guarda para quien llega. Hasta 12 por
  sala y 4 reacciones por segundo por integrante. Si al anfitrión se le corta la conexión
  (sin `leave`), tiene **20 s** para volver con el mismo id y la misma sala; si sale a
  propósito, la sala termina. Las salas sin movimiento se cierran a los 30 minutos. `/health`
  informa cuántas hay.
- **Sin servicio** (GitHub Pages): el cliente local usa `BroadcastChannel`
  (`aura-party:<código>`) entre pestañas del mismo navegador y emite los mismos mensajes:
  cada pestaña saluda cada 2 s (y responde al que llega), una que no saluda en 7 s se fue, y
  si en 3 s no aparece el anfitrión la sala "no existe". El anfitrión reenvía el estado a
  cada recién llegado.
- **Sincronía:** el anfitrión publica en cada play, pausa, salto y fin, y cada 4 s. Cada
  invitado estima dónde está el anfitrión (`posición + lo que pasó desde que llegó el
estado`, si reproduce) y salta si se corrió más de **1,5 s**; también copia play y pausa.
  Si cambia el episodio, el player cambia sin navegar; si cambia el título, navega
  conservando la sala.
- **Ids:** cada pestaña es un integrante (`flow-aura:party-member` en `sessionStorage`), así
  dos pestañas son dos personas y recargar recupera la sala.

## Pruebas

- `tests/unit/party/protocol.test.ts`: códigos, validación de mensajes, posición esperada y
  links.
- `tests/unit/party/relay.test.ts`: crear y sumarse, errores, solo el anfitrión publica,
  tope de reacciones, salida del anfitrión, margen de reconexión y apagado.
- `tests/unit/party/local-client.test.ts`: presencia y estado entre pestañas, sala que no
  existe, reacciones, anfitrión que se va o desaparece.
- `tests/unit/aura-flow/realtime-server.test.ts`: `/party` con WebSocket real.
- `tests/e2e/desktop-party.spec.ts`: anfitrión e invitado en dos pestañas (código, presencia,
  reacción y fin de la sala) y un código que no existe.
