# 3D (fase 8)

Escenas 3D con [three.js](https://threejs.org) y
[@react-three/fiber](https://r3f.docs.pmnd.rs), siempre con una versión 2D que funciona sola.
El código está en `components/three` (escenas y hooks) y `lib/three` (decisiones y geometría
puras, con tests).

## Principios

- **La 2D es el primer pintado.** La escena 3D se monta encima, transparente, y aparece con
  un fundido cuando dibuja su primer cuadro (`onReady`). Si falla (sin WebGL, contexto
  perdido, shader que no compila), `SceneBoundary` la saca y queda la 2D.
- **Carga diferida.** `three` y `@react-three/fiber` viven solo en los chunks de las escenas
  (`lazy(() => import("@/components/three/…"))`); el JS inicial de cada pantalla no los trae.
- **Según la capacidad** (`useSceneMode(kind)`):

  | Capacidad  | `webgl`      | Escenas clave (`key`) | Escenas extra (`extra`) |
  | ---------- | ------------ | --------------------- | ----------------------- |
  | `ultra`    | `all`        | 3D                    | 3D                      |
  | `high`     | `all`        | 3D                    | 3D                      |
  | `balanced` | `key-scenes` | 3D                    | 2D                      |
  | `lite`     | `none`       | 2D                    | 2D                      |

  Con movimiento reducido o sin WebGL, siempre 2D. Antes del primer probe de GPU la
  capacidad es una estimación por núcleos y memoria, así que las escenas esperan a que quede
  firme (`data-capability-settled` en `<html>`, `useCapabilitySettled`): una GPU por
  software no llega a bajar three.js para caer a `lite` medio segundo después. Con un probe
  guardado o un tier forzado (`?tier=ultra`) queda firme desde el script de arranque.

- **Quietas fuera de pantalla:** el túnel de la landing pausa su `frameloop` con `useInView`
  cuando se scrollea más abajo.
- **Reglas del React Compiler:** los materiales se declaran en JSX y se tocan desde
  `useFrame` a través de refs (`group.current.children`, `shader.current.uniforms`); la
  cámara y el puntero salen del estado de `useFrame`; nada impuro (`Math.random`) en el
  render: el azar es determinista (`createRandom(semilla)`).

## Escenas

| Escena                 | Dónde          | Tipo  | 3D                                                                                                                                                                                                                                                       | 2D                                                                                                                  |
| ---------------------- | -------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Túnel de pósters       | Landing (`/`)  | clave | `poster-tunnel.tsx`: 42 pósters del catálogo en espiral (ángulo áureo, `tunnelLayout`) alrededor de la cámara, que avanza sin fin; aparecen desde la oscuridad, se desvanecen antes de pasarla, y la cámara sigue al puntero.                            | `poster-wall.tsx`: siete columnas de pósters inclinadas en perspectiva que derivan en vertical (quietas en `lite`). |
| Orbes de aura          | `/perfiles`    | clave | `aura-orb.tsx`: icosaedro de 48 subdivisiones deformado con ruido simplex en el vertex shader, los tres colores del perfil según el ruido, luz y borde fresnel. Al enfocarlo o pasar el mouse se agita y brilla más.                                     | `profile-orb.tsx`: esfera con degradé radial y un brillo cónico que gira, flotando.                                 |
| Partículas de la intro | Intro de marca | extra | `intro-particles.tsx`: unas 2600 partículas en una esfera que gira; convergen sobre el wireframe del logo (puntos elegidos rasterizando `AURA_LOGO` con `Path2D`, `particleField`), quedan como destellos y se dispersan hacia la cámara con el barrido. | Las partículas 2D de la intro (motion). Si la escena llega después de 0,9 s, no arranca y queda la 2D.              |
| Números del Top 10     | Home           | CSS   | `Top10Numeral`: número con degradé y extrusión de nueve capas en el color del aura del título, en perspectiva; se endereza al enfocar o pasar el mouse.                                                                                                  | Es CSS 3D (`perspective` + `rotateY`): corre en todos los tiers, también en Tizen.                                  |
| Cartas coleccionables  | `/aura`        | CSS   | `collectible-card.tsx`: se inclinan hacia el puntero (variables `--rx`/`--ry` sin re-render), lámina holográfica en las raras o más (`mix-blend-color-dodge` que sigue al puntero), balanceo de la enfocada en TV y vuelta 3D en el visor.               | Con movimiento reducido, sin balanceo ni giro animado.                                                              |

La intro 3D va sobre el logo SVG con mezcla aditiva (la salida del shader no se
premultiplica: la mezcla multiplica por alfa una sola vez, así las partículas suman luz y no
oscurecen el relleno). Su reloj es el de la intro (`introElapsed`), no el del canvas: si el
chunk llega tarde, la línea de tiempo se corre hasta 0,6 s.

## Landing y perfiles

- **`/`** (grupo `app/[lang]/(marketing)`, sin el shell de la app): túnel o pared de pósters, el
  logo como `h1`, "Tu streaming, con aura propia.", **Empezar a ver** (→ `/perfiles`, foco
  inicial en TV) y **TV en vivo**; debajo, seis funciones, un cierre y los créditos con el
  aviso de prototipo.
- **`/perfiles`:** "¿Quién va a mirar?" con cuatro perfiles fijos (`lib/profiles`):
  Principal, Invitado, Familia y Kids, cada uno con su aura. Elegir guarda el perfil en
  `localStorage` (`flow-aura:profile`), agranda el orbe elegido, apaga los demás y entra a la
  Home (o a `/kids`). En TV, Back vuelve a la landing.

## Cartas coleccionables

`lib/collectibles`: un álbum de temporada de 24 cartas con los títulos más vistos. La
rareza sale del puesto (`rarityFor`: 2 legendarias, 4 épicas, 8 raras y el resto comunes),
con su marco, estrellas y lámina. El perfil demo tiene un 40 % de las cartas, siempre las
mismas (`buildAlbum`, semilla fija), y la primera legendaria siempre. El visor abre la carta
en grande y la da vuelta: rareza, número, título, año y géneros, y un link a la ficha. En la
fase 10 las cartas se ganan con misiones y logros.

## Verificar

- Chromium sin GPU (headless, CI) arranca en `lite`: los e2e ven la versión 2D
  (`data-scene="2d"`, sin canvas).
- Para ver el 3D en headless: `?tier=ultra` y Chromium con
  `--enable-unsafe-swiftshader --use-angle=swiftshader`. La intro se fuerza con `?intro=1`.
- Unit: `tests/unit/three` (modo de escena, túnel, partículas), `tests/unit/collectibles` y
  `tests/unit/profiles`. e2e: `landing.spec.ts` y `tv-landing.spec.ts`.
