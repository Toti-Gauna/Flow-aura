# Manual de Flow Aura

Este manual cuenta **qué hace hoy** Flow Aura y **cómo se trabaja** con el proyecto. Está
escrito a partir del código y de los documentos de `docs/` (diciembre de 2026). Lo que falta
hacer está en [ROADMAP.md](ROADMAP.md#lo-que-falta).

- **Parte 1** es para cualquier persona que use la app: no hace falta saber programar.
- **Parte 2** es para quien la desarrolla o la pone en marcha: arquitectura, variables,
  pruebas y despliegue.
- Al final, el [estado de verificación](#estado-de-verificación): qué está probado de forma
  automática y qué nunca se probó en equipos reales.

Cuando algo no se pudo confirmar en el código, dice **a confirmar**. El detalle fino de cada
área vive en su documento propio (la tabla [Documentos por área](#documentos-por-área) los
lista); si este manual y uno de esos documentos no coinciden, manda el documento del área.

> Flow Aura es un **prototipo de diseño no oficial**, sin relación con Flow ni con sus
> dueños. Las marcas pertenecen a sus titulares.

## Índice

- [Parte 1 — Para usar la app](#parte-1--para-usar-la-app)
  - [Qué es Flow Aura](#qué-es-flow-aura)
  - [Dónde funciona](#dónde-funciona)
  - [Cómo entrar](#cómo-entrar)
  - [Las pantallas](#las-pantallas)
  - [Controlar sin tocar: gestos y voz](#controlar-sin-tocar-gestos-y-voz)
  - [Señas](#señas)
  - [La sala de juegos](#la-sala-de-juegos)
  - [Instalar la app y usarla sin conexión](#instalar-la-app-y-usarla-sin-conexión)
  - [Idiomas](#idiomas)
  - [Accesibilidad](#accesibilidad)
  - [La TV con el control remoto](#la-tv-con-el-control-remoto)
  - [Preguntas frecuentes y problemas comunes](#preguntas-frecuentes-y-problemas-comunes)
- [Parte 2 — Para desarrollar y operar](#parte-2--para-desarrollar-y-operar)
  - [Arquitectura](#arquitectura)
  - [Estructura de carpetas](#estructura-de-carpetas)
  - [Dos builds: con servidor y sitio estático](#dos-builds-con-servidor-y-sitio-estático)
  - [Variables de entorno](#variables-de-entorno)
  - [Scripts de pnpm](#scripts-de-pnpm)
  - [Cómo correrlo en tu máquina](#cómo-correrlo-en-tu-máquina)
  - [Pruebas](#pruebas)
  - [CI/CD](#cicd)
  - [Servicio realtime](#servicio-realtime)
  - [Base de datos y cuentas](#base-de-datos-y-cuentas)
  - [Convenciones del proyecto](#convenciones-del-proyecto)
  - [Recetas: sumar un juego, una seña o una pantalla](#recetas-sumar-un-juego-una-seña-o-una-pantalla)
  - [Documentos por área](#documentos-por-área)
- [Estado de verificación](#estado-de-verificación)

---

# Parte 1 — Para usar la app

## Qué es Flow Aura

Flow Aura es una plataforma de **streaming** (TV en vivo y películas y series a pedido) que
anda en el **celular**, en la **compu** y en la **Smart TV** con la misma app. Además es la
**consola de juegos de la familia**: la tele hace de tablero, los celulares de controles y la
cámara de sensor de movimiento.

Lo que la hace distinta:

- **El aura:** cada título trae sus colores y la pantalla se tiñe con ellos mientras lo
  recorrés.
- **Se maneja de muchas formas:** mouse, dedo, teclado, control remoto, **gestos con la mano**
  frente a la cámara y **comandos de voz**.
- **Juegos:** una sala con juegos de mesa, de preguntas, de dibujo y de movimiento.
- **Señas:** un personaje en 3D que pasa a señas lo que se escribe, lo que se dice o los
  subtítulos (es un **borrador sin revisar**; ver [Señas](#señas)).
- **Gamificación:** mirar y jugar suma puntos (XP), niveles, rachas, logros y cartas.

## Dónde funciona

| Equipo           | Cómo se usa                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| Celular          | Barra de pestañas abajo; tocar, deslizar y mantener apretado. Es también el control de juegos.  |
| Compu (desktop)  | Barra arriba con menú de Categorías; mouse y teclado.                                           |
| Smart TV         | Menú lateral; se maneja con las flechas, OK y Atrás del control remoto. Letra más grande.       |
| Navegadores      | Navegadores modernos. En TV, motores Chromium recientes (Tizen 6.5+, webOS 22+, Android TV).    |
| Equipos modestos | La app detecta la potencia del equipo y apaga efectos (vidrio, partículas, 3D) para andar bien. |

Hay dos formas de tener la app funcionando:

- **Demo en GitHub Pages** (sitio estático): todo lo que no necesita un servidor. Las cuentas
  se guardan en el navegador, y los juegos con celulares y la Watch Party necesitan que el
  sitio esté conectado al servicio de tiempo real (si no, avisan o funcionan solo entre
  pestañas del mismo navegador).
- **Con servidor** (la app de Next.js con base de datos y el servicio de tiempo real): las
  cuentas se sincronizan entre dispositivos y se juega con celulares de verdad.

## Cómo entrar

### La pantalla de entrada

La dirección principal (`/`) es la **entrada**. Ofrece:

- **Ingresar** con email y contraseña.
- **Crear cuenta** (nombre, email y una contraseña de 8 caracteres o más). Se crea un primer
  perfil con tu nombre.
- **Seguir sin cuenta**: entrás como invitado y elegís uno de los cuatro perfiles de
  demostración (Principal, Invitado, Familia y Kids).
- **Conocé Flow Aura** (`/conoce`): la presentación de la app, con un túnel de pósters en 3D
  (o una pared de pósters en equipos sin 3D).

Si ya tenés la sesión abierta, la entrada te lleva directo a elegir perfil. Solo la entrada
pide decidir: las demás pantallas se pueden abrir sin cuenta.

### Cuentas y perfiles

- Una cuenta tiene **hasta 6 perfiles**. Cada perfil tiene nombre, avatar, color de aura, y
  puede ser **Kids** y tener **PIN** de 4 dígitos.
- En **"¿Quién va a mirar?"** (`/perfiles`) se elige el perfil; los que tienen PIN muestran un
  candado. **Administrar perfiles** permite editarlos, agregarlos o borrarlos (nunca el
  último).
- Cada perfil tiene lo suyo: Mi Lista, recordatorios, búsquedas recientes, reacciones,
  progreso de lo que mirás, preferencias del reproductor y su gamificación.
- **¿Dónde se guarda?** Con servidor, en la cuenta, y se sincroniza entre dispositivos. En la
  demo sin servidor (GitHub Pages o desarrollo sin base de datos), en ese navegador: si lo
  abrís en otro equipo, no aparece.

### Kids

Un perfil **Kids** abre `/kids`: una pantalla propia con colores y letra más grandes, la
mascota **Auri**, estantes de contenido apto, **Mi lista**, el botón **Señas** y el acceso
para **Padres**. Para **salir de Kids** hace falta el PIN del control parental o los datos de
la cuenta. El control parental (PIN y límite de edad) es de la cuenta y lo comparten sus
perfiles.

### Activar la TV con un código

Escribir un email y una contraseña con el control remoto es incómodo, así que la TV se activa
desde el celular:

1. En la TV, elegí **Ingresar**: aparece un código de 8 letras (`XXXX-XXXX`) y un QR.
2. En el celular o la compu (con tu cuenta abierta), escaneá el QR o entrá a **`/activar`** y
   escribí el código.
3. El celular muestra qué dispositivo pide entrar: **Aprobar** o **No fui yo**.
4. La TV entra sola a tus perfiles. El código vence a los 10 minutos y sirve una sola vez.

Las TVs vinculadas aparecen en **Mi cuenta → Dispositivos**, y desde ahí se desvinculan.

### Desbloquear un perfil con la cara o con señas

Un perfil con PIN se puede abrir, **en el dispositivo donde lo registraste**, con la cara o
con una "contraseña" de señas hechas con la mano. Es un atajo para no escribir el PIN; el PIN
sigue andando siempre.

- **Registrar:** en `/perfiles` → **Administrar perfiles** → editar un perfil con PIN →
  **Desbloqueo rápido en este dispositivo**. Primero se pide el PIN.
  - **Rostro:** tres capturas (de frente, apenas a la izquierda y apenas a la derecha).
  - **Contraseña con señas:** una secuencia de 3 a 6 posiciones de la mano (puño, uno, paz,
    pulgar arriba, OK, etc.), cada una sostenida un momento.
- **Desbloquear:** al elegir el perfil, mirá de frente, girá la cabeza hacia el lado que pide
  la pantalla y volvé al centro (es la "prueba de vida"). O hacé tus señas. O usá el PIN.
- **Privacidad:** la imagen de la cámara no se guarda ni se sube. Se guardan unos números que
  describen la cara (no una foto) y, de las señas, solo un código cifrado de una sola vía,
  **solo en ese navegador**. Se borran al quitar o cambiar el PIN, o al borrar el perfil.
- **Qué tan seguro es:** es un candado de comodidad, parecido al PIN de 4 dígitos. Sirve para
  que cada uno entre a lo suyo en un equipo compartido; **no** protege contra alguien decidido
  con acceso al equipo. Cinco intentos fallidos hacen esperar un minuto. Detalle en
  [BIOMETRICS.md](BIOMETRICS.md).

## Las pantallas

### La navegación

Las cinco secciones principales son las mismas en todos los equipos; cambia la forma:

| Sección  | Qué hay                                               |
| -------- | ----------------------------------------------------- |
| Inicio   | Lo destacado y las filas de contenido.                |
| En vivo  | La guía de canales.                                   |
| Buscar   | El buscador con filtros.                              |
| Aura     | La **sala de juegos**.                                |
| Mi Lista | Lo que guardaste para ver después.                    |
| (avatar) | **Mi cuenta** y **Tu Aura** (tu nivel, racha, logros) |

En la compu la barra va arriba y suma el menú **Categorías** (géneros, Películas, Series y
Kids). En el celular la barra va abajo. En la TV es un menú lateral que se abre al ir con la
flecha hacia la izquierda.

### Inicio

- **Destacado** arriba: rota entre estrenos, con el logo del título y su aura.
- **Filas:** Seguir viendo, Tu Aura recomienda, Top 10 (con números grandes en 3D), En vivo
  ahora, Estrenos, "Porque viste…", Tendencias, **colecciones** temáticas, **Jugá en familia**
  (lleva a los juegos), Kids y Próximamente (con botón **Recordarme**).
- Al apoyar el mouse o el foco en una tarjeta, se abre una vista previa y el fondo se tiñe con
  los colores del título. En el celular, la vista previa sale manteniendo apretada la tarjeta.

### En vivo

La **guía de canales** muestra, por canal, el programa que está en el aire con su avance y los
tres que siguen, con filtros por categoría. Al elegir un canal se abre a pantalla completa.
Para hacer zapping: CH+/CH−, las flechas arriba y abajo (con los controles ocultos), los
botones del reproductor o el número del canal.

> Hoy la TV en vivo es **simulada**: cada canal pasa un video de demostración en bucle,
> sincronizado con una grilla armada por la app. No hay señales en vivo reales.

### Buscar

- Un campo con sugerencias mientras escribís, y **micrófono** si el navegador reconoce voz.
- Filtros: **Tipo** (todo, películas, series), **Género**, **Década** y **Audio**.
- En la TV aparece un **teclado en pantalla** para escribir con el control.
- Sin texto, se muestran tarjetas de géneros para explorar.
- Desde el elenco de una ficha, tocar un nombre busca a esa persona.

### Colecciones y categorías

- Cada colección de la Home tiene su página (`/collection/<id>`) con todos sus títulos.
- **Categorías** (compu) abre un menú con los géneros y atajos a Películas, Series y Kids.

### Mi Lista

Lo que agregaste desde una ficha o una tarjeta. Se puede **reordenar** arrastrando (en la TV,
con los botones subir y bajar). Es de cada perfil.

### La ficha del título

Es simple a propósito: arte arriba, título, una línea de datos (año, duración, edad), la
sinopsis y **un botón principal: Reproducir** (o "Seguir" si ya empezaste). Las acciones
secundarias van como íconos: **Mi Lista**, **Ver tráiler**, **Ver juntos** (Watch Party) y
**reacciones** ("No es para mí", "Me gusta", "Me encanta"). Debajo: los **episodios** por
temporada (en las series), **Más como esto** y **Acerca de** (elenco, datos técnicos, idiomas
y los logros que suma mirarlo).

### El reproductor

Se abre a pantalla completa (`/watch/<título>`). Los controles se esconden solos a los 3,5
segundos sin actividad.

- **Línea de tiempo** con burbuja de tiempo; saltos de ±10 s.
- **Velocidad**: una píldora con la velocidad actual ("1x"). Opciones de 0,5x a 2x. La voz
  conserva su tono. En vivo no hay velocidad.
- **Audio y subtítulos** (un panel de dos columnas):
  - **Doblaje:** una opción por cada audio que traiga el video ("Español (Latinoamérica)",
    "Inglés (original)"). Si hay un solo audio, el panel lo dice.
  - **Subtítulos:** desactivados o uno por idioma disponible.
  - **Apariencia de los subtítulos:** tamaño S, M o L y fondo (sin fondo, translúcido o
    sólido).
- **Calidad** (engranaje), **pantalla completa**, **imagen en imagen** (compu) y teclas
  multimedia.
- **Seguís desde 12:34**: al volver a un título arranca donde lo dejaste, con la opción
  **Desde el principio**.
- **Próximo episodio:** aparece en los últimos 20 segundos y arranca solo.
- **Señas:** el botón con la mano prende el personaje que seña los subtítulos (ver
  [Señas](#señas)).
- La velocidad, el idioma de audio y los subtítulos elegidos, y la apariencia, se recuerdan
  por perfil en ese dispositivo.

> En la demo, ningún video trae más de un audio, así que el panel de doblaje muestra un solo
> idioma. No se simula un doblaje. Si el video no trae subtítulos, se cargan unos de
> **demostración**, que no transcriben lo que se dice.

**Atajos:**

| Equipo  | Teclas                                                                                                                                                 |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Compu   | `Espacio` o `K` pausa · `J`/`L` y ←/→ ±10 s · ↑/↓ volumen · `M` mudo · `F` pantalla completa · `C` subtítulos · `<`/`>` velocidad · `Esc` sale         |
| TV      | La primera tecla muestra los controles · ←/→ saltan · ↑/↓ cambian de canal en vivo · teclas de medios, CH+/CH−, números · Atrás cierra el panel o sale |
| Celular | Tocar muestra u oculta · doble toque a los costados ±10 s · doble toque al centro pausa                                                                |

### Watch Party: ver juntos a distancia

1. En la ficha, **Ver juntos** abre el reproductor como **anfitrión** de una sala nueva y
   muestra un **QR** y un código de 6 números.
2. Los demás escanean el QR o entran a **`/party`** y escriben el código.
3. El anfitrión maneja la reproducción (play, pausa, saltos, episodio) y los demás la siguen
   solos.
4. Cualquiera manda **reacciones** (risa, wow, amor, fuego, aplauso, miedo) que flotan en
   todas las pantallas.
5. Hasta 12 personas por sala. Si el anfitrión sale, la sala termina para todos.

Entrar a una Watch Party suma a la racha y da XP. **Necesita el servicio de tiempo real:**
sin él, solo funciona entre pestañas del mismo navegador.

### Tu Aura: niveles, racha, logros y cartas

**Tu Aura** (`/cuenta/aura`, también desde el avatar o diciendo «mi aura») junta la
gamificación del perfil:

- **XP y niveles:** mirar (1 XP por minuto), terminar un episodio o una película, ver un
  tráiler, agregar a Mi Lista, calificar, jugar Aura Flow y entrar a una Watch Party suman XP.
  Hay 50 niveles en seis rangos: Chispa, Resplandor, Flujo, Prisma, Aurora y Supernova.
- **Racha diaria:** cuenta un día si miraste algo, jugaste Aura Flow o entraste a una Watch
  Party. Cada 7 días seguidos ganás un **congelador** que salva un día sin actividad.
- **Misiones** diarias, semanales y de temporada; **logros** (60, uno secreto); **pase de
  temporada** de 50 niveles y **cartas coleccionables** con rarezas.
- Topes diarios para que nadie "infle" su XP.
- **Tu año en Aura** (`/aura/wrapped`): un resumen del año en ocho pantallas, con una imagen
  para compartir.
- Se puede pausar la gamificación y apagar los avisos desde el mismo lugar.

> Hoy solo **Aura Flow** suma XP entre los juegos: el resto de los juegos de la sala todavía
> no envía puntos a Tu Aura (ver el roadmap).

### Mi cuenta y preferencias

**Mi cuenta** (`/cuenta`) muestra:

- Los perfiles (con su nivel), **Cambiar de perfil**, **Editar** y **Agregar perfil**.
- Las TVs vinculadas (**Desvincular**) y **Activar una TV**.
- **Idioma** (español o inglés) y **sonido** de la interfaz (prendido o apagado).
- El acceso a **Señas** y a **Tu Aura**.
- **Cerrar sesión**.

Los **gestos** y la **voz** se prenden y apagan con sus botones flotantes (abajo a la
derecha), no desde Mi cuenta.

### La intro y los sonidos

- En cada carga completa aparece la **intro de marca** (el logo "flow aura" que se escribe
  solo). Se saltea con cualquier tecla, un toque o **Saltar intro**. Con "reducir movimiento"
  del sistema, el logo aparece quieto.
- La interfaz **suena bajito** (al mover el foco, elegir, abrir y cerrar). Los sonidos se
  generan en el momento, sin archivos. Se apagan en Mi cuenta. Con un video sonando, casi
  todos se callan.

## Controlar sin tocar: gestos y voz

Todo esto es **opcional**, pide permiso explícito, se apaga con un botón y **nada de la
cámara ni del micrófono se guarda** en Flow Aura.

### Gestos con la mano

Tocá el botón **Gestos** (abajo a la derecha). La primera vez aparece una bienvenida a
pantalla completa:

- **Así te ve el sensor:** la cámara con aspecto infrarrojo, la cara como una malla de puntos
  y las manos con su esqueleto, más consejos para ubicarte ("Acercate", "Hay poca luz").
- Elegís **cómo** usar las manos (modo foco o modo puntero) y **qué** ver en el panel
  (sensor infrarrojo, cámara tal cual o solo el dibujo de la mano).
- Después viene el **tutorial**.

**Modo foco** (el de siempre):

| Gesto                                     | Qué hace                                         |
| ----------------------------------------- | ------------------------------------------------ |
| Mano abierta que se desliza               | Mueve el foco a los costados (y arriba o abajo). |
| Inclinar la mano: bajar las puntas        | Baja (y sigue bajando si la dejás inclinada).    |
| Inclinar la mano: subir las puntas        | Sube.                                            |
| Pinza (pulgar con índice)                 | Elige, como un clic u OK.                        |
| Puño cerrado y quieto 1 segundo           | Volver (con un anillo que se llena).             |
| Dos manos abiertas que se deslizan juntas | Sección siguiente o anterior.                    |

**Modo puntero:** la mano mueve un cursor como un mouse en el aire. Una **pinza corta** hace
clic; una **pinza sostenida** y mover la mano arrastra la página. El puño quieto sigue
volviendo.

**Tutorial y calibración** (8 pasos, también desde **Instrucciones y calibración** en el
panel): cada paso muestra una mano dibujada haciendo el gesto. Donde hay 3D, una **llama**
copia tus movimientos de cabeza y tus manos en 3D. El tutorial **aprende cómo hacés cada
gesto** (se guarda en tu equipo, sin imágenes) y termina con el minijuego **Atrapá el aura**.

El panel también tiene la **sensibilidad** (tranquila, normal o rápida).

**Jugá con las manos** (`/gestos`): cuatro juguetes con la cámara: pintar en el aire,
reventar burbujas, mover un aura de partículas y tocar un theremin.

### Comandos de voz

Tocá el botón **Voz** (o la tecla **V**). Arriba aparece un cartel con lo que se va oyendo y
la orden entendida. Ejemplos:

- «andá a inicio», «en vivo», «buscar», «juegos», «mi lista», «mi aura», «cuenta»
- «buscá comedias», «abrí Distrito Neón», «poné Distrito Neón»
- «arriba», «abajo», «ok», «volver», «bajá»
- «pausa», «seguí», «adelantá 30 segundos», «volvé un minuto», «subí el volumen»,
  «subtítulos», «siguiente episodio», «canal siguiente»
- «activar gestos», «ayuda» o «¿qué puedo decir?», «dejá de escuchar»

**Con un video sonando hay que decir «Aura» antes** («Aura, pausá»), para que lo que dicen en
la película no dispare órdenes. Se puede cambiar en la ayuda (con un video, siempre o nunca).

Funciona en español rioplatense y en inglés. El reconocimiento lo hace **el navegador**: en
Chrome, Edge y Safari el audio puede viajar al servicio de voz del fabricante del navegador
mientras la voz está prendida. Firefox no tiene reconocimiento de voz: ahí el botón no
aparece. Lista completa en [VOICE.md](VOICE.md).

## Señas

Un **personaje en 3D** pasa a señas lo que se escribe, lo que se dice o los subtítulos de lo
que se está mirando. Está pensado para chicas y chicos sordos.

> **Importante: es un borrador sin revisar.** Ninguna seña fue validada por personas sordas
> ni por intérpretes de Lengua de Señas Argentina (LSA): ni el abecedario, ni los números, ni
> el vocabulario. Varias pueden estar mal. Además, el personaje va **palabra por palabra en el
> orden del español** y deletrea lo que no conoce: eso **no es la gramática de la LSA**. Sirve
> como apoyo y como base para trabajar con la comunidad; **no reemplaza a una persona
> intérprete**. La app lo avisa en pantalla con la marca «Sin revisar».

**Dónde está:**

- **`/senas`**: un cuadro «Escribí algo y miralo en señas», con pausa, más lento, más rápido
  y repetir; el abecedario, los números, el vocabulario y la elección de personaje.
  «Hablá y miralo en señas» usa el micrófono. Se entra desde **Mi cuenta** y desde **Kids**
  (en un diálogo, sin salir de Kids).
- **Reproductor y TV en vivo**: el botón **Señas** prende un recuadro con el personaje que
  seña el subtítulo activo, sincronizado con el video. Tamaño S, M o L, a la izquierda o a la
  derecha. No se prende solo.

**De dónde sale el texto:**

| Fuente     | Qué es                                                    | Estado                                                    |
| ---------- | --------------------------------------------------------- | --------------------------------------------------------- |
| Subtítulos | El subtítulo que está en pantalla.                        | Probado con reproducción real.                            |
| Micrófono  | El reconocimiento de voz del navegador.                   | Probado con un reconocedor simulado, no con un micrófono. |
| Modelo     | Experimental: transcribe el audio del video en el equipo. | **Sin verificar.** Baja unos 80 MB al aceptarlo.          |

**Límites:** no es LSA; hay pocas señas (abecedario, números y un vocabulario infantil
chico; cantidades exactas en [SIGNS.md](SIGNS.md)); el personaje tiene rasgos de cara y
movimientos limitados (el detalle, en el mismo documento); el micrófono depende del servicio de voz del navegador. Si el video
no tiene subtítulos, el recuadro lo avisa y ofrece usar el audio.

## La sala de juegos

**Aura** en la navegación es la sala de juegos (`/aura`): un juego destacado arriba y los
juegos agrupados por cómo se juegan. Cada juego se abre a pantalla completa y tiene **volver
a Aura**.

### Cómo funcionan los juegos con celulares

1. Abrí el juego en la **pantalla grande** (la tele o la compu). Esa pantalla es el tablero.
2. Aparece un **código de 4 letras y un QR**.
3. Cada persona escanea el QR con su celular (o entra a `/c` y escribe el código). El celular
   se convierte en su control. No hace falta cuenta ni instalar nada.
4. Si un celular se recarga o se corta, **vuelve solo a su lugar**. Si alguien no responde, la
   pantalla juega por esa persona después de un rato para no frenar la partida.

En Aura Flow el celular entra por `/j` (o el QR) en lugar de `/c`.

**Hace falta el servicio de tiempo real.** Sin él, la sala de espera dice «No hay conexión
con el servicio de salas» (ver [Preguntas frecuentes](#preguntas-frecuentes-y-problemas-comunes)).

### Los juegos, uno por uno

La lista sale de `lib/games/registry.ts`.

| Juego              | Familia            | Jugadores | Se juega con                               |
| ------------------ | ------------------ | --------- | ------------------------------------------ |
| Aura Flow          | Con celulares      | 2 a 8     | Tele + celulares                           |
| Ludo               | Con celulares      | 2 a 4     | Tele + celulares (agitar para tirar)       |
| Gran Barrio        | Con celulares      | 2 a 6     | Tele + celulares                           |
| Sabelotodo         | Con celulares      | 2 a 8     | Tele + celulares                           |
| Ruleta del Saber   | Con celulares      | 2 a 6     | Tele + celulares                           |
| Generala           | Con celulares      | 1 a 6     | Tele + celulares (agitar para tirar)       |
| Garabato           | En línea           | 2 a 8     | Cada uno en su pantalla                    |
| Vuelo              | Con el cuerpo (3D) | 1         | Cámara, o teclado / mouse / dedo           |
| Autos              | Con el cuerpo (3D) | 1         | Cámara, o teclado / mouse / dedo           |
| Arquero            | Con el cuerpo      | 1         | Cámara, o mouse / dedo / flechas           |
| Ritmo              | Con el cuerpo      | 1         | Cámara, o teclas D F J K / mouse / dedo    |
| Esquive            | Con el cuerpo      | 1         | Cámara, o flechas / arrastrar              |
| Sable              | Con el cuerpo      | 1         | Cámara, o mouse / dedo rápido / flechas    |
| Guantes            | Con el cuerpo      | 1         | Cámara, o mouse / clic / flechas           |
| Globos             | Con el cuerpo      | 1 a 2     | Cámara, o mouse / dedo / flechas           |
| Jugá con las manos | Con el cuerpo      | 1 a 2     | Cámara (es el sandbox `/gestos`)           |
| Memoria            | De a uno           | 1         | Mouse, dedo, teclado o control remoto      |
| Trivia             | De a uno           | 1         | Mouse, dedo, teclas 1 a 4 o control remoto |

**Con los celulares de control:**

- **Aura Flow** — dibujo y adivinanza **en equipo**: la tele es la pizarra. Una persona dibuja
  en su celular, el resto adivina escribiendo en el suyo, y todos suman el mismo Aura. Hay
  modos normal, relámpago (rondas cortas) y maratón (hasta perder las 3 chispas), tres pistas
  por partida, pasar la palabra una vez por ronda y palabras en español rioplatense, inglés,
  portugués y un pack para Kids. Al final: momentos de la partida, votación del mejor dibujo y
  su repetición en cámara rápida, y se puede guardar en la galería de la tele
  (`/games/aura-flow/gallery`). Es el único juego que hoy suma XP a Tu Aura.
- **Ludo** — la carrera clásica de cuatro fichas por jugador. El dado se tira desde el celular
  (o agitándolo); con 6 se sale y se vuelve a tirar; capturar manda la ficha rival a su casa.
  El celular muestra qué hace cada ficha antes de moverla.
- **Gran Barrio** — juego propio de comprar locales en una ciudad rioplatense imaginaria,
  cobrar alquiler, subastar, hipotecar, mejorar y hacer trueques entre jugadores. Arranca con
  $2.000 por persona; la partida puede ser corta, media o larga y gana el mayor patrimonio.
- **Sabelotodo** — quiz contra reloj: la pregunta sale en la tele y cada celular tiene cuatro
  botones grandes. Banco propio de 168 preguntas en español e inglés, en ocho categorías.
  Responder rápido da más puntos; la última pregunta vale doble.
- **Ruleta del Saber** — por turnos: girás la ruleta desde el celular, respondés la pregunta
  de esa categoría y, si acertás, seguís. Con 3 aciertos seguidos (o el Comodín) jugás por una
  insignia. Gana quien junta las 6 (o 3 en partida corta).
- **Generala** — cinco dados, hasta tres tiros guardando los que quieras, y la planilla en el
  celular con los puntos que daría cada jugada. Se tira con el botón o agitando el celular.

**En línea (cada uno en su pantalla):**

- **Garabato** — uno dibuja y el resto adivina **por chat**, cada uno desde su equipo. Quien
  dibuja elige entre tres palabras; adivinar antes da más puntos. Si se corta la conexión hay
  12 segundos para volver sin perder el lugar. Se invita con el link de la sala.

**Con el cuerpo (la cámara como sensor de movimiento):** todos explican para qué usan la
cámara, calibran al empezar y se pueden jugar **sin cámara** con teclado, mouse o dedo. Se
pausan con Esc o P, al sacar las manos del cuadro o al cambiar de pestaña.

- **Vuelo** (3D) — abrí los brazos e inclinalos para pilotar un avión entre aros de luz por un
  fiordo. Manos arriba para subir. Los aros recargan el combustible.
- **Autos** (3D) — agarrá un volante en el aire y manejá de noche por una autopista con
  tránsito. Manos hacia la pantalla (o Espacio) para el nitro; pasar finito suma combo.
- **Arquero** — tus manos son los guantes: atajá los pelotazos antes de que entren. Tres goles
  y termina.
- **Ritmo** — llevá la mano al parche cuando llega la nota, al compás de tres temas originales.
  Se juega igual en silencio.
- **Esquive** — inclinate y agachate para pasar por los huecos de un túnel de neón.
- **Sable** — cortá con un movimiento rápido de la mano las auras que saltan; ojo con las
  bombas. Modo clásico (con vidas) o arcade (60 segundos).
- **Guantes** — tres rounds de boxeo contra un robot de práctica: pegale a los blancos y
  esquivá cuando avisa el golpe. No se pierde nunca.
- **Globos** — para los más chicos: reventá globos con las manos durante 90 segundos, sin
  vidas ni castigos. Cada globo suena con una nota.
- **Jugá con las manos** — el sandbox de gestos (ver [Gestos](#gestos-con-la-mano)).

**De a uno:**

- **Memoria** — encontrá las parejas de pósters del catálogo en la menor cantidad de jugadas
  (tableros de 4×3, 4×4 y 6×4). Guarda tu mejor marca.
- **Trivia** — diez preguntas sobre el catálogo (año, género, película o serie, sinopsis con
  el nombre tapado), 15 segundos cada una.

## Instalar la app y usarla sin conexión

- Donde el navegador lo permite, aparece una invitación discreta para **instalar** Flow Aura
  como app (en la compu y en el celular; nunca en la TV). "Ahora no" la esconde para siempre.
- **Sin conexión**, lo que ya abriste se sigue viendo y aparece un aviso. Una pantalla que
  nunca abriste muestra "Sin conexión" con **Reintentar**. Los videos y los pósters de TMDB
  necesitan conexión.
- Cuando hay una versión nueva aparece **Hay una versión nueva de Aura** con **Actualizar** o
  **Ahora no**: nunca se actualiza sola en medio de una película.

## Idiomas

Toda la app está en **español rioplatense** e **inglés** (las direcciones en inglés empiezan
con `/en`). La primera vez se elige según el idioma del navegador; después se cambia desde el
pie de página, Mi cuenta o las pantallas de ingreso. Fechas y números se escriben como en cada
idioma. La voz y Aura Flow también funcionan en los dos.

## Accesibilidad

- Pensada para cumplir WCAG 2.1 AA, con foco siempre visible, contraste suficiente, nombres
  accesibles en botones y tarjetas, avisos para lectores de pantalla y "Saltar al contenido".
- Respeta **reducir movimiento** del sistema en todas las animaciones (las señas se mantienen:
  son el contenido).
- Se puede usar entera con teclado, con el control remoto y, como alternativa, con gestos o
  voz.
- Los subtítulos tienen tamaño y fondo a elección.
- axe (una herramienta automática) no encuentra problemas en las pantallas principales, en
  compu. **Todavía no se probó** con lectores de pantalla reales (NVDA, VoiceOver, TalkBack).

## La TV con el control remoto

- **Flechas** mueven el foco, **OK** elige y **Atrás** vuelve. El foco siempre se ve y, al
  volver de una ficha, queda en la tarjeta de la que saliste.
- El menú lateral se abre con la flecha izquierda desde el contenido.
- **Atrás:** en un campo de texto borra; con un diálogo abierto lo cierra; en una ficha vuelve;
  en una sección lleva el foco al menú; en el menú vuelve a Inicio. En Inicio no hace nada
  (salir de la app llega con el empaquetado para TV).
- Teclas de medios (play, pausa), CH+/CH− y números del control funcionan en el reproductor.
- La TV no muestra la invitación a instalar.

## Preguntas frecuentes y problemas comunes

**Los juegos con celular (o Garabato, o la Watch Party) dicen que no hay servicio.**
Falta el servicio de tiempo real o la app no sabe dónde está.

- En tu máquina: corré `pnpm dev:all` (levanta la app y el servicio juntos).
- En GitHub Pages: hay que definir la variable del repositorio `AURA_FLOW_REALTIME_URL` con la
  dirección `wss://…` del servicio desplegado (el workflow la pasa como
  `NEXT_PUBLIC_REALTIME_URL`) y volver a publicar.
- En el servicio, `ALLOWED_ORIGINS` tiene que incluir la dirección del sitio; si no, rechaza la
  conexión.
- Sin servicio, Aura Flow en Pages funciona como **demo en un solo navegador** (los
  "celulares" son ventanas) y la Watch Party solo entre pestañas.

**El celular no entra a la sala desde el QR (jugando en casa).**
El celular y la compu tienen que estar en la **misma red Wi-Fi**. Si abriste la app como
`localhost`, el QR usa la IP de la red local. Revisá que el firewall de la compu deje pasar los
puertos 3000 (app) y 4001 (servicio).

**La cámara no anda (gestos, juegos con el cuerpo, desbloqueo con la cara).**

- Aceptá el permiso de cámara del navegador; si lo rechazaste, habilitalo en la configuración
  del sitio.
- Los navegadores solo dan la cámara en sitios seguros (`https://` o `localhost`). Abrir la
  app por `http://` con la IP de la red local desde el celular **no** da acceso a la cámara.
- Otra app o pestaña puede estar usando la cámara.
- El modelo de manos se baja la primera vez (unos 8 MB); con mala conexión tarda. El panel
  muestra el avance y, si falla, un aviso.
- Poca luz, contraluz o estar muy lejos empeoran el reconocimiento: probá el tutorial y la
  sensibilidad.

**El botón de Voz no aparece.** El navegador no tiene reconocimiento de voz (Firefox).
Probá con Chrome, Edge o Safari.

**Digo una orden y no hace nada.** Si hay un video sonando, decí «Aura» antes de la orden.
«Pantalla completa» por voz puede ser rechazada por el navegador (pide un toque o tecla
reciente).

**Señas: el recuadro dice que no hay subtítulos.** Ese video no trae subtítulos. Podés usar el
micrófono o el modelo experimental. En Safari el modelo no aparece, y con videos de otro sitio
sin permisos (CORS) o protegidos no se puede leer el audio.

**La cara no me reconoce.** Cambios de luz, anteojos o barbijo influyen. El PIN siempre
funciona. Después de cinco intentos fallidos hay que esperar un minuto.

**Abrí mi cuenta en otro equipo y no están mis perfiles.** En la demo sin servidor (GitHub
Pages) la cuenta vive en el navegador donde la creaste. Con servidor y base de datos se
sincroniza.

**No se escucha nada.** El navegador habilita el audio recién después del primer toque o
tecla. Revisá que el sonido no esté apagado en Mi cuenta. Con un video sonando, la interfaz
casi no suena.

**No veo el 3D.** En equipos modestos (o sin aceleración gráfica) la app usa la versión 2D a
propósito. Para probar: `?tier=ultra` en la dirección.

**En el iPhone, agitar no tira los dados.** iOS pide permiso para usar el sensor de
movimiento; si no se dio, usá el botón "Tirar".

**La intro me molesta.** Se saltea con cualquier tecla o toque; `?intro=0` en la dirección la
saltea en esa carga.

**En la TV, Atrás en Inicio no sale de la app.** Es esperado: salir de la app llega con el
empaquetado para TV (fase 12).

---

# Parte 2 — Para desarrollar y operar

## Arquitectura

Hoy hay **tres piezas**: la app web (Next.js), el servicio de tiempo real (WebSocket) y una
base Postgres para las cuentas. Todo lo demás (visión por computadora, voz, señas, 3D,
gamificación) corre **en el navegador**.

```mermaid
flowchart LR
  subgraph Navegador["Navegador (celular, compu, TV)"]
    UI["App Next.js / React 19<br/>UI, player Shaka, 3D"]
    ML["MediaPipe, face-api<br/>gestos, rostro (en el equipo)"]
    WS["Web Speech<br/>voz, señas por micrófono"]
    LS[("localStorage<br/>perfiles, progreso,<br/>gamificación, biometría")]
  end
  subgraph Servidor["App con servidor (opcional)"]
    NEXT["Next.js<br/>páginas + /api/account"]
    PG[("PostgreSQL<br/>Prisma 7")]
  end
  RT["services/realtime<br/>WebSocket: / /party /sala /garabato"]
  TMDB["TMDB<br/>(build o servidor)"]
  CDN["Streams de demo<br/>HLS / DASH"]
  PAGES["GitHub Pages<br/>sitio estático"]

  UI --> NEXT
  NEXT --> PG
  NEXT --> TMDB
  UI <-->|ws / wss| RT
  UI --> CDN
  PAGES --> UI
  UI --- ML
  UI --- WS
  UI --- LS
```

Principios (detalle en [ARCHITECTURE.md](ARCHITECTURE.md)):

- **Server Components por defecto**; `"use client"` solo donde hay interacción, motion o
  WebGL. Cache Components activado en el build con servidor.
- **Plataforma decidida antes de pintar:** scripts en el `<head>` publican `data-device`
  (`tv | mobile | desktop`) y `data-capability` (`ultra | high | balanced | lite`); el layout
  cambia con variantes de Tailwind (`tv:`, `mobile:`, `desktop:`, `lite:`).
- **3D con alternativa 2D** en cada escena, cargado a pedido.
- **Contenido desacoplado:** la UI pide datos a un `ContentProvider` (mock o TMDB).
- **Lógica pura en `lib/`** (motores de juegos, gamificación, gestos, voz, señas) con tests;
  `components/` tiene la UI y lo que toca el navegador.
- **El servicio realtime es delgado:** la lógica de salas vive en `lib/` y se comparte con un
  adaptador en memoria que usan los tests.

## Estructura de carpetas

```
app/                 rutas por idioma en app/[lang]
  [lang]/(auth)        entrada (/), /ingresar, /crear-cuenta, /activar
  [lang]/(marketing)   /conoce, /perfiles, /offline
  [lang]/(app)/(shell) pantallas con navegación: /home, /live, /search, /aura, /my-list,
                       /cuenta, /cuenta/aura, /title/[slug], /collection/[id], /party,
                       /gestos, /senas
  [lang]/(app)         sin navegación: /watch/[slug], /kids, /aura/wrapped, /games/*
  [lang]/c             control del celular para las salas (/c?sala=CÓDIGO)
  [lang]/j             entrada de Aura Flow (/j y, con servidor, /j/[code])
  api/account          API de cuentas (solo build con servidor)
  api/aura-flow/lan    IPs de la red local para el QR (solo desarrollo con servidor)
  manifest.webmanifest manifest de la PWA (.server.ts / .static.ts)
components/          UI por área: accounts, biometrics, games, gestures, player, signs,
                     voice, tv, navigation, media, home, detail, search, kids, party, ...
lib/                 lógica: content, accounts, profiles, gamification, games, gestures,
                     voice, signs, biometrics, party, player, device, i18n, pwa, ...
services/realtime/   servicio WebSocket (Dockerfile, fly.toml, build.mjs)
prisma/              esquema, migraciones y seed
content/tmdb/        snapshot versionado de TMDB (catálogo real sin clave)
public/              sw.js, íconos, arte, subtítulos de demo, texturas, signs/
                     (mediapipe/ y face-models/ se copian al instalar; fuera de git)
scripts/             build de Pages, presupuesto de JS, snapshot de TMDB, íconos, carga
stories/             Storybook
tests/               unit · db · e2e · pwa
docs/                documentación por área
```

## Dos builds: con servidor y sitio estático

| Build                   | Comando            | Qué genera                                                                                                                  |
| ----------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Con servidor            | `pnpm build`       | App de Next.js con API de cuentas, Cache Components y reescrituras de idioma. Cuentas `server` si hay `DATABASE_URL`.       |
| Estático (GitHub Pages) | `pnpm build:pages` | `out/` con `output: "export"`, `basePath`, barra final en cada ruta, imágenes sin optimizar y cuentas `device` (navegador). |

Cómo se separan:

- `AURA_FLOW_STATIC_EXPORT=1` activa el export estático en `next.config.ts`.
- Los archivos `*.server.ts(x)` solo entran en el build con servidor (`/api/account`,
  `/api/aura-flow/lan`, `/j/[code]`, el manifest dinámico); los `*.static.ts`, solo en el
  estático.
- En el estático, `scripts/pages-locales.mjs` sube `out/es` a la raíz (el español va sin
  prefijo).
- Los dos builds copian antes el runtime de MediaPipe (`scripts/copy-mediapipe.mjs`) y los
  modelos de rostro (`scripts/copy-face-models.mjs`) a `public/`.

## Variables de entorno

Todas son **opcionales** para `pnpm dev`. `lib/env.ts` valida las de la app con zod. Las
`NEXT_PUBLIC_*` **viajan al navegador**: nunca pongas un secreto en una de ellas. Los valores
de ejemplo están en [`.env.example`](../.env.example); acá no hay valores reales.

### App (Next.js)

| Variable                       | Pública | Qué hace                                                                                                                       | En Pages                           |
| ------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| `DATABASE_URL`                 | No      | Postgres. Hace falta para migrar, sembrar, `pnpm test:db` y para que las cuentas usen la API.                                  | No (Pages no tiene servidor)       |
| `CONTENT_PROVIDER`             | No      | `mock` o `tmdb`. Sin valor: TMDB si hay clave o snapshot; si no, el mock.                                                      | Sí: `tmdb`                         |
| `TMDB_API_KEY`                 | No      | **Secreto.** Clave v3 o token v4 de TMDB. Se usa en el servidor o durante el build, nunca en el navegador.                     | Opcional (secreto del repo)        |
| `TMDB_SNAPSHOT`                | No      | Carpeta del snapshot (`content/tmdb`): catálogo real sin clave.                                                                | Sí: `content/tmdb`                 |
| `TMDB_SNAPSHOT_RECORD`         | No      | `1` graba respuestas nuevas en el snapshot (lo usa `pnpm tmdb:snapshot`; necesita clave y snapshot).                           | No                                 |
| `TMDB_LANGUAGE`                | No      | Idioma de TMDB (`es-MX` por defecto); también define los slugs.                                                                | Opcional (variable del repo)       |
| `TMDB_REGION`                  | No      | País para estrenos y calificaciones (`AR` por defecto).                                                                        | Opcional (variable del repo)       |
| `TMDB_API_URL`                 | No      | Otra URL base para la API de TMDB (proxy o pruebas).                                                                           | No                                 |
| `TMDB_IMAGES_URL`              | No      | Otra URL base para las imágenes de TMDB.                                                                                       | No                                 |
| `NEXT_PUBLIC_REALTIME_URL`     | Sí      | `ws://` o `wss://` del servicio realtime. Sin valor: el mismo host de la página en el puerto 4001 (en el estático, modo demo). | Sí, desde `AURA_FLOW_REALTIME_URL` |
| `NEXT_PUBLIC_BASE_PATH`        | Sí      | Prefijo del sitio (por ejemplo, el nombre del repositorio en Pages).                                                           | Sí (lo da `configure-pages`)       |
| `NEXT_PUBLIC_ACCOUNTS_BACKEND` | Sí      | `server` o `device`. La calcula `next.config.ts`; se puede forzar fuera del estático (en el estático siempre es `device`).     | Calculada                          |
| `NEXT_PUBLIC_APP_VERSION`      | Sí      | Versión para la URL del service worker. La calcula `next.config.ts` (commit en CI, hora del build en local).                   | Calculada                          |
| `NEXT_PUBLIC_TRAILING_SLASH`   | Sí      | `1` en el estático (rutas con barra final). Calculada.                                                                         | Calculada                          |
| `AURA_FLOW_STATIC_EXPORT`      | No      | `1` arma el export estático. La pone `pnpm build:pages`.                                                                       | Sí (vía script)                    |
| `NEXT_PUBLIC_AURA_FLOW_STATIC` | Sí      | `1` marca el sitio estático para Aura Flow. La pone `pnpm build:pages`.                                                        | Sí (vía script)                    |
| `NEXT_PUBLIC_AURA_FLOW_DEMO`   | Sí      | `1` fuerza el modo demo de Aura Flow (sala en la pestaña de la TV).                                                            | No                                 |
| `NEXT_PUBLIC_APP_URL`          | Sí      | URL pública de la app. Declarada en `lib/env.ts`; hoy ningún archivo la lee (**a confirmar** si se va a usar).                 | No                                 |
| `AUTH_SECRET`                  | No      | **Secreto.** Reservada para proveedores externos (Google, Apple). Hoy sin uso.                                                 | No                                 |
| `REDIS_URL`                    | No      | Declarada en `lib/env.ts`; hoy ningún archivo la usa (rankings y límites compartidos están en el roadmap).                     | No                                 |
| `GITHUB_SHA`, `CI`, `NODE_ENV` | No      | Las ponen GitHub Actions o Node. `GITHUB_SHA` da la versión; `CI` cambia reintentos y reporte de Playwright.                   | Automáticas                        |
| `NEXT_PHASE`                   | No      | La pone Next durante el build; `lib/content` la usa para la cache de TMDB en disco.                                            | Automática                         |

### Servicio realtime (`services/realtime`)

| Variable            | Default       | Qué hace                                                                                        |
| ------------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| `NODE_ENV`          | `development` | En `production` exige `ALLOWED_ORIGINS` y `TOKEN_SECRET`.                                       |
| `HOST`              | `0.0.0.0`     | Interfaz donde escucha (0.0.0.0 permite celulares de la red local).                             |
| `PORT`              | `4001`        | Puerto HTTP/WebSocket (8080 en Fly.io).                                                         |
| `ALLOWED_ORIGINS`   | —             | Orígenes permitidos, separados por coma. **Obligatoria en producción.**                         |
| `TOKEN_SECRET`      | —             | **Secreto** (32+ caracteres) que firma los tokens de reconexión. **Obligatoria en producción.** |
| `TRUST_PROXY`       | `false`       | `true` detrás de un proxy de confianza (Fly.io) para leer la IP real.                           |
| `ROOM_IDLE_MINUTES` | `240`         | Minutos sin actividad antes de cerrar una sala de Aura Flow.                                    |

### Pruebas y scripts

| Variable            | Default      | Dónde                                                     |
| ------------------- | ------------ | --------------------------------------------------------- |
| `PORT`              | `3100`       | Puerto de `next dev` en los e2e (`playwright.config.ts`). |
| `E2E_REALTIME_PORT` | `4101`       | Puerto del servicio realtime en los e2e.                  |
| `PW_CHROMIUM_PATH`  | —            | Chromium ya instalado para Playwright.                    |
| `PWA_PORT`          | `6300`       | Puerto del servidor de `out/` en `pnpm e2e:pwa`.          |
| `PWA_BASE_PATH`     | —            | Base path del sitio en las pruebas de PWA.                |
| `BASE_PATH`         | `/Flow-aura` | Base path para `pnpm budget` y `scripts/serve-out.mjs`.   |
| `OUT_DIR`           | `out`        | Carpeta exportada para `pnpm budget`.                     |

### GitHub (Settings → Secrets and variables → Actions)

| Nombre                   | Tipo     | Para qué                                                                  |
| ------------------------ | -------- | ------------------------------------------------------------------------- |
| `AURA_FLOW_REALTIME_URL` | Variable | URL `wss://` del servicio realtime para el sitio de Pages.                |
| `TMDB_LANGUAGE`          | Variable | Opcional, idioma de TMDB en el build de Pages.                            |
| `TMDB_REGION`            | Variable | Opcional, región de TMDB en el build de Pages.                            |
| `TMDB_API_KEY`           | Secreto  | Opcional: completa lo que falte en el snapshot durante el build de Pages. |
| `FLY_API_TOKEN`          | Secreto  | Token de despliegue de Fly.io. Sin él, `Deploy realtime` no despliega.    |

En Fly.io, `ALLOWED_ORIGINS` y `TOKEN_SECRET` se cargan como secretos de la app
(`flyctl secrets set`); el resto está en `services/realtime/fly.toml`.

## Scripts de pnpm

| Script                                   | Qué hace                                                             |
| ---------------------------------------- | -------------------------------------------------------------------- |
| `pnpm dev`                               | Next en `http://localhost:3000`.                                     |
| `pnpm dev:realtime`                      | Servicio realtime con recarga (`ws://localhost:4001`).               |
| `pnpm dev:all`                           | Los dos juntos.                                                      |
| `pnpm build` / `start`                   | Build con servidor y arranque.                                       |
| `pnpm build:pages`                       | Sitio estático en `out/`.                                            |
| `pnpm build:realtime` / `start:realtime` | Bundle del servicio (`services/realtime/dist/index.mjs`) y arranque. |
| `pnpm lint` / `lint:fix`                 | ESLint.                                                              |
| `pnpm format` / `format:check`           | Prettier.                                                            |
| `pnpm typecheck`                         | `prisma generate`, `next typegen` y `tsc --noEmit`.                  |
| `pnpm test` / `test:watch`               | Vitest (unitarias).                                                  |
| `pnpm test:db`                           | API de cuentas contra Postgres real (`DATABASE_URL`).                |
| `pnpm e2e`                               | Playwright (mobile, desktop, tv, multi-device, performance).         |
| `pnpm e2e:pwa`                           | Service worker y modo sin conexión sobre `out/`.                     |
| `pnpm budget`                            | Presupuesto de JavaScript por ruta sobre `out/`.                     |
| `pnpm check`                             | lint + typecheck + `words:check` + test + build.                     |
| `pnpm words:check`                       | Valida los packs de palabras de Aura Flow (no revisa documentos).    |
| `pnpm load:test`                         | Prueba de carga del servicio realtime.                               |
| `pnpm storybook` / `build-storybook`     | Storybook.                                                           |
| `pnpm db:generate`                       | Genera el cliente de Prisma.                                         |
| `pnpm db:migrate` / `db:deploy`          | Migraciones (desarrollo / producción).                               |
| `pnpm db:seed` / `db:studio`             | Seed idempotente / explorador de datos.                              |
| `pnpm content:art`                       | Regenera el arte del catálogo mock y sus paletas aura.               |
| `pnpm tmdb:snapshot [--prune]`           | Graba respuestas de TMDB en `content/tmdb` (necesita clave).         |
| `pnpm pwa:icons`                         | Genera los íconos de la PWA desde el logo.                           |

## Cómo correrlo en tu máquina

Requisitos: Node 20.9 o más (el `.nvmrc` fija la 22) y pnpm 10.

```bash
pnpm install        # también genera Prisma y copia MediaPipe y los modelos de rostro
pnpm dev:all        # app en :3000 y servicio realtime en :4001
```

- Sin variables: catálogo mock (120 títulos, 20 canales), cuentas en el navegador.
- Catálogo real sin clave: `TMDB_SNAPSHOT=content/tmdb` en `.env.local`.
- Cuentas con servidor: levantá un Postgres, poné `DATABASE_URL` en `.env.local` y corré
  `pnpm db:migrate` y `pnpm db:seed`.
- **Jugar con celulares en casa:** abrí `http://localhost:3000/aura` en la compu o la tele y
  escaneá el QR con los celulares (misma Wi-Fi). En desarrollo el servicio acepta orígenes de
  la red local.
- **Forzar plataforma o potencia:** `?device=tv` (queda guardado; `?device=auto` vuelve),
  `?tier=lite` (solo esa carga), `?gestures=1` (prende los gestos), `?intro=0` (sin intro).

## Pruebas

| Tipo                  | Dónde / comando                                  | Qué cubre                                                                                                                                                                                                                                        |
| --------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unitarias             | `tests/unit`, `pnpm test`                        | Motores de cada juego, protocolos y relays, servidor realtime con WebSocket real, gamificación, cuentas, gestos con puntos sintéticos, voz con reconocedor simulado, señas, biometría con datos sintéticos, player, i18n, PWA, tokens de diseño. |
| Base de datos         | `tests/db`, `pnpm test:db`                       | La API de cuentas contra Postgres: cookies, límites, origen, perfiles, activación de TV, revocación y sincronización.                                                                                                                            |
| E2E por plataforma    | `tests/e2e`, `pnpm e2e`                          | Proyectos `mobile` (iPhone 14 emulado), `desktop` (1440×900) y `tv` (1920×1080, user agent de Tizen, solo teclado). `mobile-*`, `desktop-*` y `tv-*` corren solo en su proyecto.                                                                 |
| E2E multi-dispositivo | `aura-flow-*.spec.ts`                            | Cada test abre contextos de TV y celulares.                                                                                                                                                                                                      |
| Rendimiento           | `aura-flow-performance.spec.ts`                  | Mide fps, al final y solo.                                                                                                                                                                                                                       |
| Accesibilidad         | `desktop-a11y.spec.ts`, `aura-flow-a11y.spec.ts` | axe (WCAG 2.1 A y AA) en las pantallas principales, en español e inglés.                                                                                                                                                                         |
| PWA                   | `tests/pwa`, `pnpm e2e:pwa`                      | Worker de producción sobre `out/`: sin red, "Sin conexión", actualizar e instalar.                                                                                                                                                               |
| Presupuesto de JS     | `pnpm budget`                                    | JavaScript inicial por ruta (gzip) contra un tope por ruta ([PERFORMANCE.md](PERFORMANCE.md)).                                                                                                                                                   |

Notas:

- Los e2e levantan `next dev` (puerto 3100) y el servicio realtime (4101) solos. Los juegos con
  celulares, Garabato y la Watch Party se prueban con pestañas o contextos separados del mismo
  navegador.
- **`data-hydrated`:** la app marca `<html data-hydrated="true">` cuando ya responde a clics.
  `tests/e2e/fixtures.ts` envuelve `goto`, `reload` y los contextos nuevos para esperar esa
  marca (hasta 20 s). Importá `test` y `expect` desde `./fixtures`, no desde
  `@playwright/test`, para no perder clics en máquinas lentas.
- Cámara, micrófono y voz se simulan: reconocedor de voz falso con `page.addInitScript`,
  cámara falsa con un `.y4m` en Chromium y, para la biometría, un gancho de test que solo
  existe fuera de producción.
- El player en e2e corta los manifiestos de demo y reproduce un stream propio de 24 s
  (`tests/e2e/media/aura-demo.mpd`) para velocidad, doblaje y subtítulos.
- En CI, Playwright reintenta 2 veces los tests que fallan.

## CI/CD

| Workflow          | Cuándo corre                                                                                                                              | Qué hace                                                                                                                                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CI`              | Push a `main` y cada pull request                                                                                                         | Cuatro jobs: **calidad** (lint, format:check, typecheck, test, build), **base** (Postgres 16: migraciones, chequeo de que el esquema no cambió sin migración, seed dos veces, `test:db`), **Storybook** y **e2e**. |
| `Pages`           | Push a `main` y a mano                                                                                                                    | `build:pages` con TMDB desde el snapshot, verifica que el runtime de MediaPipe esté en `out/`, presupuesto de JS, pruebas de PWA y publica en GitHub Pages.                                                        |
| `Deploy realtime` | Push a `main` que toque `services/realtime/**`, `lib/games/aura-flow/**`, `package.json`, `pnpm-lock.yaml` o el propio workflow; y a mano | Tests de Aura Flow, bundle del servicio y prueba de carga corta (10 salas, 10 s). Si existe `FLY_API_TOKEN`, despliega en Fly.io; si no, avisa y termina en verde.                                                 |

Notas: `pnpm words:check` corre dentro de `pnpm check` (local), no como paso propio de CI. El
workflow de despliegue no se dispara por cambios en `lib/party`, `lib/games/sala` o
`lib/games/garabato`, aunque el servicio los usa (**a confirmar** si es intencional).

## Servicio realtime

Un solo proceso Node con `ws` (`services/realtime/src/server.ts`) que atiende, por ruta:

| Ruta          | Qué es                                                            | Lógica                       | Tope de mensaje |
| ------------- | ----------------------------------------------------------------- | ---------------------------- | --------------- |
| `/`           | Aura Flow (el servidor es la autoridad del juego)                 | `lib/games/aura-flow/engine` | 16 KB           |
| `/party`      | Watch Party (relay; solo el anfitrión publica)                    | `lib/party/relay.ts`         | 4 KB            |
| `/sala`       | Salas con celulares (relay genérico; la pantalla es la autoridad) | `lib/games/sala/relay.ts`    | 32 KB           |
| `/garabato`   | Garabato (el servidor es la autoridad)                            | `lib/games/garabato/hub.ts`  | 8 KB            |
| `GET /health` | `{ ok, rooms, parties, salas, garabatos }`                        | —                            | —               |

Límites y comportamiento:

- **Origen:** en producción solo `ALLOWED_ORIGINS`; en desarrollo también la red local.
- **Heartbeat** cada 15 s (un socket que no responde se corta) y **barrido** de salas cada
  60 s.
- **Aura Flow:** 2 a 8 jugadores, ráfaga de 120 y 60 mensajes/s por conexión, 3 intentos de
  adivinanza por segundo, 8 entradas fallidas por minuto por IP y luego 5 minutos de bloqueo,
  tokens de reconexión firmados con HMAC, salas inactivas se cierran a las 4 h.
- **Salas (`/sala`):** hasta 8 jugadores, 40 mensajes/s por celular y 120 por pantalla, la
  pantalla tiene 2 minutos para volver si se corta.
- **Watch Party:** hasta 12 por sala, 4 reacciones/s por integrante, 20 s de gracia para el
  anfitrión, salas sin movimiento se cierran a los 30 minutos.
- **Garabato:** hasta 8 jugadores, 12 s para reconectarse.
- **Todo en memoria:** una sola máquina, siempre encendida (`fly.toml`). Un despliegue cierra
  las salas con aviso y las partidas en curso se pierden.
- **Registro:** cada partida de Aura Flow terminada deja una línea JSON en los logs, sin
  nombres ni palabras (`telemetry.ts`). No hay otra telemetría.

Despliegue: imagen Docker (`services/realtime/Dockerfile`, Node 22 Alpine con el bundle) en
Fly.io (región `eze`), con `/health` como chequeo. Pasos completos en
[AURA_FLOW.md](AURA_FLOW.md#despliegue).

## Base de datos y cuentas

- **Postgres + Prisma 7** con el adaptador `pg`. Cliente generado en `lib/db/generated`.
  `prisma.config.ts` carga `.env.local` y `.env`.
- **Migraciones:** `20261207155449_init` y `20261209131025_cuentas`. CI falla si el esquema
  cambia sin migración.
- **Modelos:** cuentas (`User`, `Account`, `Session`, `VerificationToken`, `Profile`,
  `Device`, `SyncedState`) y catálogo y gamificación (`Title`, `Season`, `Episode`,
  `Channel`, `Program`, `WatchProgress`, `MyListItem`, `Rating`, `Achievement`, `Quest`,
  `XpEvent`, `Streak`, `SeasonPass`, `CollectibleCard`, `WatchParty`…).
- **Qué se usa de verdad hoy:** la API de cuentas usa las tablas de cuentas y `SyncedState`
  (los datos de cada perfil viajan como claves sincronizadas). El seed copia el catálogo mock
  a Postgres, pero **la app lee el catálogo del `ContentProvider`**, no de la base. Las tablas
  de gamificación y Watch Party existen en el esquema; el estado real vive en el navegador y
  se sincroniza como `SyncedState` (**a confirmar** qué tablas se van a usar en el futuro).
- **Seguridad de cuentas:** contraseñas con PBKDF2-SHA256 (600 000 iteraciones), sesión con
  token aleatorio en cookie `HttpOnly` (la base guarda solo su hash), pedidos del mismo origen
  y límites de intentos **en memoria por proceso**. Detalle en [ACCOUNTS.md](ACCOUNTS.md).

## Convenciones del proyecto

- **Idioma:** UI, documentación, commits y comentarios en español rioplatense (voseo), sin
  tecnicismos en la UI. Identificadores en inglés. Toda la UI existe también en inglés con
  `defineCopy({ es, en })`.
- **Next 16 cambió:** antes de escribir código de Next, leé `node_modules/next/dist/docs/`
  (ver `AGENTS.md`).
- **Commits convencionales en minúscula** (`feat(juegos): …`, `fix(a11y): …`), verificados
  por commitlint. Husky + lint-staged formatean y lintean lo modificado antes de cada commit
  (ESLint con `--max-warnings=0`).
- **Sin sombras:** las escalas de sombra del tema están anuladas. La profundidad sale de
  bordes, brillo, degradados y vidrio; el foco es un anillo de contorno.
- **Sin TODOs ni código comentado:** lo que queda para después va a
  [ROADMAP.md](ROADMAP.md).
- **Sin secretos en el repo:** van en variables de entorno o en los secretos de GitHub y
  Fly.io.
- **Movimiento reducido** respetado en todo; **alternativa 2D** para cada escena 3D;
  **alternativa sin cámara** para cada juego con el cuerpo.
- Importar `Link`, `useRouter` y `usePathname` desde `@/components/i18n/*` (ESLint prohíbe los
  de Next directamente).
- Contenido original: juegos del mismo género que los clásicos, nunca copias (nombre,
  personajes, tablero o estética).

## Recetas: sumar un juego, una seña o una pantalla

### Un juego

1. Una entrada en `lib/games/registry.ts` (`slug`, `href`, `kind`, nombre y bajada en es/en,
   jugadores, dos colores, nombre de ícono de lucide).
2. Si el ícono es nuevo, sumarlo a `GAME_ICONS` en `components/games/hub/icons.ts` (hay un
   test que falla si falta).
3. La lógica pura en `lib/games/<slug>/` (sin `Math.random` ni `Date.now` directos: entran por
   parámetro) con tests en `tests/unit/games/<slug>/`.
4. La página en `app/[lang]/(app)/games/<slug>/page.tsx` (Server Component con
   `localizedMetadata`) que carga la pantalla con `next/dynamic` y `ssr: false`, dentro de
   `GameShell`.
5. Según la familia:
   - **Con celulares:** motor con `publicView`/`privateView`, pantalla con `useSalaHost`, el
     control del celular en `components/games/sala/controllers.tsx`, y validar con zod cada
     entrada en la pantalla.
   - **Con el cuerpo:** sobre `MotionStage` (`components/games/motion`), con alternativa de
     teclado, mouse o dedo.
6. e2e en `tests/e2e/desktop-<slug>.spec.ts` y documentarlo en [GAMES.md](GAMES.md).
7. Si la ruta es pesada, sumar su tope en `scripts/js-budget.mjs`.

### Una seña

1. Abrir [SIGNS.md](SIGNS.md#cómo-revisar-una-seña): **toda seña nueva o corregida tiene que
   pasar por una persona sorda señante o una intérprete de LSA**.
2. Agregar o corregir el registro en `lib/signs/lexicon.ts` (o `alphabet.ts`): `words`,
   `description` legible, `steps` con forma de mano, lugar, orientación y cara. Si falta una
   forma de mano, sumarla a `handshapes.ts`.
3. Dejar `reviewed: false` hasta que la persona que revisa la dé por buena.
4. `pnpm exec vitest run tests/unit/signs`.

### Una pantalla

1. Crear `app/[lang]/(app)/(shell)/<ruta>/page.tsx` (con navegación) o fuera de `(shell)` si
   va a pantalla completa. `localizedMetadata({ es, en })` para el título.
2. Textos con `defineCopy({ es, en })`.
3. En TV: elementos navegables con `useTvFocusable` / `FocusableLink` y filas con
   `data-focus-row`.
4. Si es una sección principal: `NAV_ITEMS` en `components/navigation/nav-items.ts` y, para la
   voz, `VOICE_SECTIONS` en `lib/voice/commands.ts`.
5. e2e (y axe en `desktop-a11y.spec.ts` si es una pantalla principal) y, si suma JavaScript,
   su tope en `scripts/js-budget.mjs`.
6. Si no funciona en el sitio estático, que avise en lugar de romperse.

## Documentos por área

| Documento                            | De qué trata                                          |
| ------------------------------------ | ----------------------------------------------------- |
| [ARCHITECTURE.md](ARCHITECTURE.md)   | Principios, capas de datos, dispositivo y navegación  |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Color, vidrio, tipografía, componentes                |
| [MOTION.md](MOTION.md)               | Animaciones, intro de marca, sonidos de la interfaz   |
| [TV.md](TV.md)                       | 10-foot UI, detección de plataforma, teclas, Atrás    |
| [PLAYER.md](PLAYER.md)               | Reproductor, velocidad, doblaje, subtítulos, en vivo  |
| [GESTURES.md](GESTURES.md)           | Control por gestos, tutorial, sandbox                 |
| [VOICE.md](VOICE.md)                 | Comandos de voz                                       |
| [BIOMETRICS.md](BIOMETRICS.md)       | Desbloqueo con la cara y contraseña con señas         |
| [SIGNS.md](SIGNS.md)                 | Intérprete de señas (borrador)                        |
| [ACCOUNTS.md](ACCOUNTS.md)           | Cuentas, perfiles, activación de TV, sincronización   |
| [GAMIFICATION.md](GAMIFICATION.md)   | XP, niveles, racha, misiones, logros, pase, cartas    |
| [GAMES.md](GAMES.md)                 | Sala de juegos y cada juego                           |
| [AURA_FLOW.md](AURA_FLOW.md)         | Aura Flow: arquitectura, protocolo, despliegue        |
| [TEXTURES.md](TEXTURES.md)           | Texturas de los juegos y prompts para generarlas      |
| [WATCH_PARTY.md](WATCH_PARTY.md)     | Ver juntos                                            |
| [CONTENT.md](CONTENT.md)             | ContentProvider, mock, TMDB y snapshot                |
| [THREE.md](THREE.md)                 | Escenas 3D y su versión 2D                            |
| [PWA.md](PWA.md)                     | App instalable y sin conexión                         |
| [I18N.md](I18N.md)                   | Idiomas                                               |
| [ACCESSIBILITY.md](ACCESSIBILITY.md) | Accesibilidad                                         |
| [PERFORMANCE.md](PERFORMANCE.md)     | Presupuesto de JavaScript                             |
| [ROADMAP.md](ROADMAP.md)             | Fases, pendientes y lo que falta                      |
| [PROMPT_APP.md](PROMPT_APP.md)       | Prompt de la app actual (incluye telemetría opcional) |

---

# Estado de verificación

Qué está comprobado y cómo. "Automático" quiere decir que corre en las pruebas (Chromium,
con equipos emulados). "Nunca en hardware real" quiere decir que, según el código y los
documentos, no hay registro de que se haya probado en ese equipo: puede andar, pero no está
confirmado.

| Área                                    | Automático                                                             | En equipos reales                                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Navegación en celular, compu y TV       | Sí (e2e con equipos emulados; TV con user agent de Tizen)              | **Nunca en una Smart TV real** (Tizen, webOS, Android TV).                                                    |
| Cuentas, perfiles, activación de TV     | Sí (unit, e2e y `test:db` con Postgres)                                | Activación entre una TV y un celular reales: **a confirmar**.                                                 |
| Reproductor                             | Sí (stream propio de 24 s; los de demo se cortan a propósito)          | Reproducción verificada a mano con Sintel (según PLAYER.md). TV y celulares reales: **a confirmar**.          |
| Doblaje (varios audios)                 | Sí, con un stream de prueba de dos audios                              | **Ningún contenido real con varios audios.** No hay doblaje real.                                             |
| TV en vivo                              | Sí (grilla y zapping)                                                  | **No hay señales en vivo reales** (video en bucle).                                                           |
| DRM, Chromecast, AirPlay                | No existen                                                             | No existen.                                                                                                   |
| Gestos                                  | Sí (puntos sintéticos); manual con cámara falsa (`.y4m`)               | **Cámaras reales: a confirmar.** En TV con cámara USB: **nunca**.                                             |
| Desbloqueo con la cara                  | Sí (datos sintéticos, foto como cámara y un gancho de test)            | Prueba de vida con una persona real frente a una cámara real: **a confirmar**.                                |
| Voz                                     | Sí (reconocedor simulado)                                              | Se recomienda probar a mano con Chrome o Edge; **sin registro de prueba con micrófonos reales**.              |
| Señas: subtítulos                       | Sí (incluye reproducción real en e2e)                                  | —                                                                                                             |
| Señas: micrófono                        | Sí (reconocedor simulado)                                              | **Nunca con un micrófono real.**                                                                              |
| Señas: modelo en el dispositivo         | Solo el corte y el cosido, con un transcriptor falso                   | **Nunca.** No se verificó que el modelo cargue ni transcriba.                                                 |
| Señas: corrección en LSA                | Los tests solo verifican que el personaje hace lo que dice el registro | **Ninguna seña revisada por personas sordas ni intérpretes de LSA.**                                          |
| Juegos con celulares                    | Sí (una pestaña de tele y dos o tres de celular, servicio real)        | **Celulares reales en la misma red: a confirmar.** Agitar (sensor de movimiento) en iOS y Android: **nunca**. |
| Garabato y Watch Party                  | Sí (pestañas y contextos separados, servicio real)                     | Varios equipos reales a distancia: **a confirmar**.                                                           |
| Juegos con el cuerpo                    | Sí (teclado y mouse; 3D con SwiftShader)                               | **Con cámara real: a confirmar.** Rendimiento en TV: **nunca**.                                               |
| Escenas 3D                              | Sí (Chromium con GPU y con SwiftShader)                                | **Nunca medidas en una TV real.**                                                                             |
| Sonido y música (Ritmo, efectos, intro) | Con un `AudioContext` simulado                                         | **Nunca escuchados y evaluados a oído de forma registrada.**                                                  |
| PWA y sin conexión                      | Sí (worker de producción sobre `out/`)                                 | Instalación en celulares y escritorio reales: **a confirmar**.                                                |
| Accesibilidad                           | axe sin violaciones en desktop, es y en                                | **Nunca con lectores de pantalla reales** (NVDA, VoiceOver, TalkBack). axe en mobile y TV: pendiente.         |
| Servicio realtime                       | Sí (WebSocket real en unit; carga de 10 a 20 salas en un proceso)      | Despliegue en Fly.io documentado; uso con tráfico real: **a confirmar**.                                      |
| Presupuesto de JS                       | Sí (en el workflow de Pages)                                           | Tiempos de carga en equipos reales (sobre todo TV): **a confirmar**.                                          |
