# Cuentas, perfiles y activación de TV

Fase 9: cuentas con email y contraseña, hasta 6 perfiles por cuenta (avatar, aura, Kids y
PIN), activación de la TV con un código corto y un QR, y los datos de cada perfil
sincronizados con la cuenta.

## Rutas

| Ruta            | Qué hace                                                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `/ingresar`     | En la TV, el código y el QR (y, como alternativa, email y contraseña). En el resto, el formulario; en desktop, también el código al costado. |
| `/crear-cuenta` | Nombre, email y contraseña (8+ caracteres). Crea un primer perfil con el nombre.                                                             |
| `/activar`      | Desde el celular o la compu: escribir (o recibir por el QR, `?codigo=`) el código de la TV y aprobarlo o rechazarlo ("No fui yo").           |
| `/perfiles`     | Con cuenta, sus perfiles (con candado si tienen PIN); "Administrar perfiles" los edita. Sin cuenta, los cuatro perfiles demo.                |
| `/cuenta`       | "Mi cuenta": perfiles y nivel de Aura Flow de cada uno, TVs vinculadas (se desvinculan) y cerrar sesión.                                     |

`/` es la entrada (`EntryScreen`, en el mismo grupo `(auth)`): sin sesión muestra la pantalla de
`/ingresar`, con "Seguir sin cuenta" (los perfiles demo de `/perfiles`) y "Conocé Flow Aura" (la
presentación, `/conoce`); con una cuenta abierta sigue a `/perfiles`. Se decide en el navegador,
así que el sitio estático la exporta como cualquier página. Solo `/` hace de puerta: `/home`,
`/perfiles` y el resto siguen abiertos sin cuenta.

Las tres primeras usan el grupo `app/[lang]/(auth)` (sin navegación, foco de TV propio). Todas aceptan
`?next=` con una ruta interna para volver después de ingresar (`components/accounts/use-next-path.ts`
descarta cualquier cosa que no empiece con una sola `/`).

## Dos backends, un contrato

La UI habla con `AccountsBackend` (`lib/accounts/backend.ts`) y no sabe cuál tiene enfrente:

- **`server`**: `fetch` a `/api/account/*` con una cookie de sesión. Es el que se usa con base
  de datos (`DATABASE_URL`) y sin export estático.
- **`device`**: cuentas guardadas en el navegador (`localStorage`, `flow-aura:accounts`). Es la
  demo de GitHub Pages y lo que usa `pnpm dev` sin base. La TV y el celular de la activación son
  pestañas del mismo navegador, como en la demo de Aura Flow.

`next.config.ts` elige en el build y lo publica como `NEXT_PUBLIC_ACCOUNTS_BACKEND`: `server` si
no es el build de Pages y hay `DATABASE_URL`; si no, `device`. Los dos usan el mismo hash
(PBKDF2-SHA256 de WebCrypto) y los mismos esquemas de zod (`lib/accounts/validation.ts`).

La última sesión conocida se guarda en `flow-aura:account` (sin secretos) para pintar los
perfiles al instante, también sin red, y se revalida al montar (`lib/accounts/store.ts`).

## API (`app/api/account/[...path]/route.server.ts`)

| Método y ruta                        | Qué hace                                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `GET session`                        | La cuenta y sus perfiles, o `null`.                                                                                |
| `POST sign-up` / `sign-in`           | Crea o abre la sesión (cookie).                                                                                    |
| `POST sign-out`                      | Cierra la sesión y borra la cookie.                                                                                |
| `POST profiles`                      | Crea un perfil (hasta 6).                                                                                          |
| `PATCH` / `DELETE profiles/:id`      | Edita o borra (nunca el último). Borrar se lleva sus datos sincronizados.                                          |
| `POST profiles/:id/unlock`           | Comprueba el PIN.                                                                                                  |
| `POST activation`                    | La TV pide un código: `userCode`, `deviceCode` (secreto), vencimiento e intervalo.                                 |
| `POST activation/poll`               | La TV pregunta con su `deviceCode`: `pending`, `slow_down`, `denied`, `expired` o `approved` (y queda con sesión). |
| `GET` / `POST activation/:code`      | Con sesión: ver qué dispositivo pide el código / aprobarlo o rechazarlo.                                           |
| `GET devices` / `DELETE devices/:id` | TVs vinculadas; desvincular cierra su sesión.                                                                      |
| `GET` / `PUT state/:scope`           | Datos sincronizados de la cuenta (`account`) o de un perfil (su id).                                               |

La lógica está en `lib/accounts/server/` (`service.ts` con Prisma, `router.ts` con las rutas,
`http.ts` con cookies y validación de pedidos) y se prueba contra Postgres real con
`pnpm test:db` (`tests/db/`, también en CI).

## Seguridad

- **Contraseñas:** PBKDF2-SHA256 con 600 000 iteraciones y sal de 16 bytes
  (`pbkdf2$iteraciones$sal$hash`). Un email que no existe se compara contra un hash señuelo para
  tardar lo mismo, y el error es el mismo ("El email o la contraseña no coinciden").
- **Sesiones:** token aleatorio de 256 bits en una cookie `HttpOnly`, `SameSite=Lax`, `Secure`
  con HTTPS, de 30 días que se renueva sola. La base guarda solo su SHA-256.
- **Pedidos que cambian algo:** tienen que venir del mismo origen (`Origin` = `Host`), con JSON
  y con un tamaño máximo (16 KB; 2 MB para los datos sincronizados).
- **Límites de intentos** (en memoria por proceso): ingresar, 8 cada 10 min por IP y email, 20 por
  email (aunque cambie la IP) y 40 por IP; crear cuenta, 10 por hora; pedir códigos, 20 cada 10 min; consultar el código, uno
  cada 2 s (si no, `slow_down`); buscar códigos desde el celular, 20 cada 10 min por cuenta; PIN,
  5 cada 5 min por perfil. La IP sale de `X-Forwarded-For`: en producción la app va detrás de
  un proxy que lo escriba (Vercel, Fly.io, nginx); el límite por email no depende de la IP.
- **PIN de perfil:** PBKDF2 con 100 000 iteraciones. Con 4 dígitos, lo que lo protege es el
  límite de intentos, no el hash.
- **Código de activación** (como RFC 8628): 8 consonantes sin vocales ni letras que se confunden
  (20⁸ combinaciones), se muestra como `XXXX-XXXX`, vence a los 10 minutos y se usa una vez. El
  `deviceCode` que solo conoce la TV se guarda como SHA-256 y se reemplaza al entregar la sesión,
  así nadie puede reclamarla dos veces. El celular ve qué dispositivo pide entrar antes de aprobar.

## Perfiles y sus datos

Cada perfil guarda sus datos en `localStorage` con una clave propia (`lib/profiles/scope.ts`):

| Perfil activo                  | Sufijo de las claves                 |
| ------------------------------ | ------------------------------------ |
| Ninguno, o el demo "Principal" | sin sufijo (las de siempre)          |
| Otro perfil demo               | `@demo-<id>`                         |
| Perfil de una cuenta           | `@<id de la cuenta>.<id del perfil>` |

Así, Mi Lista, recordatorios, búsquedas recientes, reacciones, progreso y XP de Aura Flow son de
cada perfil. El control parental de Kids es de la cuenta (`flow-aura:parental@<id de la cuenta>`)
y lo comparten sus perfiles. El perfil elegido se guarda en `flow-aura:profile` (`cuenta:<cuenta>:<perfil>`
para los de una cuenta). Si se borra el perfil o se cierra la sesión, se suelta.

Elegir un perfil con PIN lo pide antes (`PinPrompt`); un perfil Kids abre `/kids`, y "Salir de
Kids" vuelve a elegir perfil (con los perfiles demo, a la Home como antes).

En un dispositivo donde se lo registró, el mismo diálogo ofrece desbloquear con la cara o con
una contraseña de señas además del PIN; quitar o cambiar el PIN, o borrar el perfil, borra lo
registrado. Ver [BIOMETRICS.md](BIOMETRICS.md).

## Sincronización (`lib/accounts/sync.ts`)

Solo con el backend `server`. El navegador sigue guardando la copia en `localStorage` (la app
anda igual sin red) y:

- cada store avisa cuando escribe (`notifyStoredWrite`); los cambios se suben agrupados a los
  1,5 s, y al ocultar o cerrar la pestaña se mandan con `keepalive`;
- al elegir un perfil de la cuenta, al volver a la pestaña (cada 30 s como mucho) y al recuperar
  la red, se baja lo que cambió en otros dispositivos y los stores vuelven a leer;
- gana la escritura más nueva por clave (`updatedAt`, que el servidor no acepta más de un minuto
  en el futuro). La hora de cada clave local se guarda en `flow-aura:sync@<alcance>`.

En la base, `SyncedState` guarda una fila por cuenta, alcance y clave. La clave `gamification` es
la excepción a "gana la más nueva": el servidor la valida (`parseState`), recorta el XP a lo
plausible para la edad del perfil, se queda con la copia de más progreso (`pickRicher`) y copia
el XP y el nivel a `Profile.xp` y `Profile.level` (ver [GAMIFICATION.md](GAMIFICATION.md)). Al cerrar
sesión con servidor se borran las copias locales de esa cuenta; sin servidor, son la única copia y
se quedan.

## XP de Aura Flow

Con un perfil de una cuenta elegido, la pantalla de resultados del celular acredita el XP de la
partida a ese perfil: respeta el tope diario de 300 XP y no acredita dos veces la misma partida.
Desde la fase 10 lo registra el motor de gamificación como un evento `aura-flow` y "Mi cuenta"
muestra el nivel y el rango del Aura del perfil, con un acceso a "Tu Aura". El XP anterior
(`flow-aura:aura-xp`) se suma una vez al estado nuevo.

## Pruebas

- `tests/unit/accounts/`: códigos, hashes, validación, el backend del navegador completo, el
  store del cliente y la sincronización con un servidor de mentira.
- `tests/unit/profiles/`: claves por perfil, datos separados por perfil y XP.
- `tests/db/accounts.test.ts` (`pnpm test:db`): la API contra Postgres (cookies, límites, origen,
  perfiles, activación de punta a punta, revocación y sincronización).
- e2e: `desktop-accounts` (cuenta, perfil Kids con PIN, Mi Lista por perfil, Mi cuenta),
  `mobile-accounts` (ingresar, errores, email repetido) y `tv-accounts` (código aprobado y
  rechazado desde otra pestaña, con el control).
