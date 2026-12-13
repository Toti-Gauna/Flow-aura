# Texturas de los juegos 3D

Los juegos con sensor (`/games/vuelo`, `/games/autos`) piden cada textura **por nombre**:

```ts
import { getTexture } from "@/components/games/motion/textures";
const map = getTexture("asphalt", { repeat: [4, 1] });
```

- Por defecto, cada nombre es una textura **generada en un canvas** (determinista, sin red):
  el juego se ve bien sin ningún archivo.
- Para reemplazar una por una imagen real: guardarla como `public/textures/<nombre>.webp` y
  sumar el nombre a `public/textures/manifest.json`:

  ```json
  { "available": ["asphalt", "grass"] }
  ```

  El manifiesto se pide una sola vez por carga; solo se bajan los archivos que lista (un
  nombre que no está nunca da 404) y la imagen entra en la misma textura, sin tocar código.

- La lista vive en `lib/games/motion/textures.ts` (`TEXTURES`); un test controla que este
  documento nombre todas y que el manifiesto solo liste archivos que existen.
- Los cielos (degradé, sol, hora del día) y la altura del terreno son shaders: no llevan
  textura.

## Reglas para generarlas

- Formato **WebP**, cuadradas salvo donde se indica, potencias de dos.
- "Repite: sí" = la imagen tiene que ser **seamless** (sin costuras en los cuatro bordes).
- Vista **cenital y plana**, luz pareja, **sin sombras marcadas ni perspectiva**, sin texto,
  sin marcas de agua, sin objetos sueltos.
- Las que dicen "sobre negro" se usan como máscara o se suman a la imagen (el negro es
  transparente): fondo **negro puro**, sin transparencia en el archivo.

## Lista

| Nombre          | Juego | Dónde se usa                                  | Tamaño    | Repite | Tipo                  |
| --------------- | ----- | --------------------------------------------- | --------- | ------ | --------------------- |
| `asphalt`       | Autos | Calzada de la autopista                       | 1024×1024 | sí     | color                 |
| `asphalt-rough` | Autos | Rugosidad de la calzada (charcos)             | 1024×1024 | sí     | grises (dato)         |
| `road-markings` | Autos | Líneas de carril                              | 512×1024  | sí (v) | blanco sobre negro    |
| `windows`       | Autos | Fachadas de los edificios                     | 512×1024  | sí     | color, de noche       |
| `skyline`       | Autos | Ciudad lejana en el horizonte                 | 2048×512  | sí (u) | color sobre negro     |
| `stars`         | Autos | Estrellas del cielo                           | 1024×1024 | sí     | color sobre negro     |
| `stripes`       | Ambos | Guardarraíl (Autos), deriva del avión (Vuelo) | 512×512   | sí     | color                 |
| `grass`         | Vuelo | Terreno bajo                                  | 1024×1024 | sí     | color                 |
| `rock`          | Vuelo | Laderas y cumbres                             | 1024×1024 | sí     | color                 |
| `sand`          | Vuelo | Costa                                         | 512×512   | sí     | color                 |
| `water`         | Vuelo | Ondas del mar                                 | 1024×1024 | sí     | grises (relieve)      |
| `cloud`         | Vuelo | Nubes (carteles)                              | 512×512   | no     | blanco sobre negro    |
| `glow`          | Ambos | Destellos aditivos (aros, sol, faros, luces)  | 256×256   | no     | blanco sobre negro    |
| `metal`         | Ambos | Chapa del avión y de los autos                | 512×512   | sí     | color claro (se tiñe) |
| `noise`         | Ambos | Grano fino (rugosidad del suelo)              | 512×512   | sí     | grises (dato)         |

## Prompts listos para pegar

**`asphalt`**

> Textura seamless de asfalto de autopista mojado, vista cenital perfectamente plana, gris
> muy oscuro casi negro con agregado fino de piedritas más claras, grano parejo, sin líneas
> pintadas, sin grietas grandes, sin manchas de aceite, sin sombras ni reflejos de luces,
> iluminación difusa uniforme, fotorrealista, tileable en los cuatro bordes, 1024×1024.

**`asphalt-rough`**

> Mapa de rugosidad seamless en escala de grises para asfalto mojado, vista cenital plana:
> charcos irregulares y suaves en negro puro (superficie lisa) sobre un fondo gris claro
> granulado (asfalto seco), bordes de charco orgánicos y difusos, sin color, sin textura de
> piedras marcada, tileable en los cuatro bordes, 1024×1024.

**`road-markings`**

> Máscara de líneas de carril de una autopista de cuatro carriles, vista cenital plana,
> blanco puro sobre negro puro, formato vertical 512×1024: dos líneas continuas finas cerca
> de los bordes izquierdo y derecho (al 3,5 % y 96,5 % del ancho) y tres líneas punteadas
> (al 27 %, 50 % y 73 % del ancho) con un trazo que ocupa el 40 % central del alto y el
> resto vacío; pintura apenas gastada, bordes nítidos, tileable en vertical, sin nada más.

**`windows`**

> Textura seamless de fachada de edificio de oficinas de noche, vista frontal ortográfica
> sin perspectiva, formato vertical 512×1024: grilla regular de 8 columnas por 32 filas de
> ventanas rectangulares, alrededor de un tercio encendidas con luz cálida ámbar y blanca,
> algunas pocas en cian y violeta, el resto apagadas en azul casi negro; muros negro azulado,
> sin carteles, sin texto, sin cielo, tileable en los cuatro bordes.

**`skyline`**

> Panorámica seamless horizontal de una ciudad lejana de noche, 2048×512, fondo negro puro
> arriba: siluetas de rascacielos de alturas variadas apoyadas en el borde inferior, en azul
> muy oscuro, con ventanitas encendidas cálidas y frías, algunos remates de neón magenta,
> cian y violeta y unas pocas luces rojas de antena; sin luna, sin nubes, sin texto, estilo
> synthwave sobrio, tileable de izquierda a derecha.

**`stars`**

> Cielo estrellado seamless sobre negro puro, 1024×1024: cientos de estrellas puntuales
> pequeñas de brillo variado, blancas y apenas azuladas, unas pocas más grandes, repartidas
> de forma pareja; sin vía láctea, sin nebulosas, sin luna, tileable en los cuatro bordes.

**`stripes`**

> Textura seamless de banda reflectiva vial, vista frontal plana, 512×512: franjas
> diagonales a 45° alternando blanco reflectivo y rojo señal, de ancho parejo, superficie
> microprismática apenas gastada, sin tornillos, sin sombras, tileable en los cuatro bordes.

**`grass`**

> Textura seamless de pradera de montaña vista desde un avión, cenital y plana, 1024×1024:
> pasto verde con variaciones suaves de tono (verde intenso, verde oliva, algo de amarillo),
> manchones orgánicos, sin árboles, sin caminos, sin flores grandes, sin sombras, luz difusa,
> estilo pintado estilizado con detalle fino, tileable en los cuatro bordes.

**`rock`**

> Textura seamless de roca de ladera de montaña, vista cenital plana, 1024×1024: piedra gris
> cálida con vetas y grietas finas, estratos suaves, algo de liquen claro, sin vegetación,
> sin nieve, sin sombras duras, luz difusa, estilo pintado estilizado, tileable en los
> cuatro bordes.

**`sand`**

> Textura seamless de arena de playa clara, vista cenital plana, 512×512: beige dorado con
> grano fino y ondulaciones muy suaves, sin huellas, sin piedras, sin conchas, sin sombras,
> tileable en los cuatro bordes.

**`water`**

> Mapa de alturas seamless en escala de grises de la superficie del mar en calma, vista
> cenital plana, 1024×1024: ondas pequeñas y cruzadas, suaves, sin espuma, sin reflejos, sin
> color, contraste medio (blanco = cresta, negro = valle), tileable en los cuatro bordes.

**`cloud`**

> Una sola nube cúmulo vista de costado, blanca sobre fondo negro puro, 512×512, centrada y
> más ancha que alta, bordes esponjosos que se desvanecen por completo antes de llegar a los
> bordes de la imagen, volumen suave, sin cielo, sin otras nubes (el blanco es la densidad).

**`glow`**

> Destello circular suave sobre fondo negro puro, 256×256, centrado: núcleo blanco pequeño e
> intenso que cae de forma radial y pareja hasta negro absoluto antes de los bordes, sin
> rayos, sin anillos, sin color.

**`metal`**

> Textura seamless de chapa de aluminio pintada, gris muy claro casi blanco, vista frontal
> plana, 512×512: cepillado horizontal muy fino, satinado, sin remaches, sin paneles, sin
> rayones grandes, sin reflejos ni sombras, tileable en los cuatro bordes.

**`noise`**

> Ruido orgánico seamless en escala de grises, 512×512, tipo nubes finas (fractal), contraste
> medio, sin dirección ni patrones reconocibles, tileable en los cuatro bordes.

## Texturas de los juegos 2D

Los juegos en canvas 2D usan el mismo mecanismo con `namedImage()`
(`components/games/sable/kit/canvas.ts`): sale una textura generada y, si el nombre está en
`public/textures/manifest.json`, se cambia por `public/textures/<nombre>.webp`. Estos nombres
no están en `TEXTURES` (esa lista es de los juegos 3D).

| Nombre        | Juego   | Dónde se usa                                            | Tamaño  | Repite | Tipo                    |
| ------------- | ------- | ------------------------------------------------------- | ------- | ------ | ----------------------- |
| `pitch-grass` | Arquero | El césped de la cancha, proyectado en perspectiva       | 512×512 | sí     | color                   |
| `goal-net`    | Arquero | La red del arco (costados, techo y el destello del gol) | 256×256 | sí     | color con transparencia |

**`pitch-grass`**

> Textura seamless de césped de cancha de fútbol recién cortado, vista cenital y plana,
> 512×512: verde intenso y parejo, briznas finas apenas visibles, sin líneas de cal, sin
> franjas de corte (las agrega el juego), sin tierra ni manchas, luz pareja sin sombras,
> tileable en los cuatro bordes.

**`goal-net`**

> Malla de red de arco de fútbol seamless, 256×256, WebP con **fondo transparente**: hilo
> blanco de grosor parejo formando rombos regulares (4 rombos por lado), nudos apenas
> marcados en los cruces, vista frontal plana, sin sombras, sin fondo, tileable en los cuatro
> bordes.

## Textura del tablero de Gran Barrio

El tablero de Gran Barrio (`components/games/gran-barrio/board.tsx`) es SVG y no necesita
ningún archivo. Si `public/textures/manifest.json` lista `gran-barrio-board`, `useBoardTexture`
pone `public/textures/gran-barrio-board.webp` como fondo del disco (los casilleros se dibujan
encima, translúcidos, y el centro lleva un velo oscuro para que se lean los paneles). Este
nombre tampoco está en `TEXTURES`.

| Nombre              | Juego       | Dónde se usa                         | Tamaño    | Repite | Tipo            |
| ------------------- | ----------- | ------------------------------------ | --------- | ------ | --------------- |
| `gran-barrio-board` | Gran Barrio | Fondo del tablero circular (la tele) | 2048×2048 | no     | color, de noche |

**`gran-barrio-board`**

> Mapa ilustrado de una ciudad rioplatense imaginaria de noche, vista cenital perfectamente
> plana, 2048×2048, composición **circular y centrada** (lo importante dentro de un círculo
> inscripto; las esquinas no se ven): una plaza arbolada con una fuente en el centro exacto,
> manzanas en damero alrededor, una costanera con un río ancho que cruza en diagonal por
> abajo, avenidas con faroles cálidos y vías de colectivo. Paleta oscura y luminosa: azul
> noche y violeta profundo de base, luces cálidas ámbar en ventanas y faroles, acentos turquesa
> y magenta en algunos carteles. Estilo vectorial limpio y moderno, formas simples, brillo
> suave **sin sombras proyectadas**, sin texto, sin logos, sin personas, sin marcas de agua.
> El anillo exterior (el 40 % del radio hacia afuera) más calmo y oscuro, con poco detalle:
> encima van los casilleros del juego.
