# Contenido y datos

Capa de datos de la Fase 3: de dónde sale el catálogo, cómo se calcula el aura de cada título
y cómo se carga la base.

## ContentProvider

La UI nunca habla con una fuente concreta: pide datos a un `ContentProvider`
(`lib/content/types.ts`). Hay dos implementaciones con la misma interfaz:

| Proveedor             | Cuándo se usa                                                    | Qué trae                                                             |
| --------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| `MockContentProvider` | Por defecto, sin variables                                       | 120 títulos, 20 canales con grilla, arte propio, auras precalculadas |
| `TmdbContentProvider` | Con `TMDB_API_KEY` o `TMDB_SNAPSHOT` (o `CONTENT_PROVIDER=tmdb`) | Catálogo real de TMDB; TV en vivo delegada en el mock                |

```ts
import { getContentProvider } from "@/lib/content";

const content = getContentProvider(); // solo servidor
const rails = await content.getHomeRails();
const title = await content.getTitle("ecos-de-neon");
const now = await content.getSchedule("cine-brillo", { from, to });
```

`createContentProvider(env)` elige según el entorno: `CONTENT_PROVIDER` manda; si no está,
usa TMDB cuando hay clave o snapshot y el mock cuando no. `CONTENT_PROVIDER=tmdb` sin clave
ni snapshot falla al arrancar con un mensaje claro. Todos los tipos tienen su esquema zod (`titleSchema`,
`programSchema`…), así los datos externos se validan en el borde.

Métodos: `getGenres`, `getTitle`, `getTitles` (filtros por tipo, género y kids, orden y
paginación), `getSeasons`, `getSimilar`, `getFeatured`, `getBillboard`, `getTop10`,
`getHomeRails`, `search`, `getChannels` y `getSchedule`.

`getBillboard(limit = 5)` devuelve los títulos completos del destacado de la Home: en el mock,
los estrenos más populares (o los más populares si no hay estrenos); en TMDB, las tendencias
de la semana con backdrop. Cada `TitleSummary` trae `previewUrl`, el avance que reproducen el
hero y la preview de las cards: en el mock es un stream de demostración; en TMDB es `null`,
porque los avances de TMDB son videos de YouTube y no se pueden reproducir con `<video>`.

Los `streamUrl` de títulos, episodios y canales son streams públicos de demostración
(`lib/content/mock/streams.ts`), asignados de forma estable por título, episodio o canal:

| Stream                      | Formato | Origen                       | Subtítulos            |
| --------------------------- | ------- | ---------------------------- | --------------------- |
| Sintel (Blender, CC BY 3.0) | DASH    | Assets de demo de Shaka, GCS | 10 idiomas, con es    |
| Tears of Steel (Blender)    | DASH    | Assets de demo de Shaka, GCS | TTML en alemán/inglés |
| Big Buck Bunny (Blender)    | HLS     | Servidor de pruebas de Mux   | No                    |
| Tears of Steel (Blender)    | HLS     | Unified Streaming            | Sí                    |

El player los reproduce con Shaka; ver [PLAYER.md](PLAYER.md).

## Home

`getHomeFeed(provider)` (`lib/home/feed.ts`) arma la Home en el servidor: destacado, "Seguir
viendo", "Tu Aura recomienda", Top 10, "En vivo ahora", estrenos, "Porque viste X",
tendencias, colecciones temáticas (rails `collection` y `genre`, cada una con su página
`/collection/[id]`), "Jugá en familia", kids y "Próximamente" con fecha de estreno.

- La actividad demo (`lib/library/demo.ts`) es determinista y va detrás de lo que vio el perfil
  activo (`lib/player/progress.ts`). Las recomendaciones (`lib/library/recommend.ts`) ponderan los géneros vistos, con
  más peso para lo más reciente, y suman la puntuación del título.
- Mi Lista y los recordatorios de "Próximamente" se guardan en `localStorage` con una clave por
  perfil (`lib/library/store.ts`), se sincronizan entre pestañas y, con servidor, con la cuenta
  ([ACCOUNTS.md](ACCOUNTS.md)).
- "En vivo ahora" se calcula en el cliente con la grilla determinista
  (`programAt`), así funciona igual en el sitio estático. Al cliente viajan títulos livianos
  (`compactEpgTitles`, sin sinopsis): la grilla resultante es la misma.

### Catálogo mock

- **Determinista.** Todo sale de `lib/content/mock/seeds.ts` (nombre, tipo, géneros, flags) y
  de un PRNG sembrado con el slug: dos ejecuciones dan exactamente los mismos datos.
- **120 títulos:** 60 películas, 50 series (1 a 4 temporadas de 6 a 10 episodios) y 10
  especiales; 22 aptos para Kids y algunos "Próximamente" sin stream.
- **Textos originales** en español rioplatense y en inglés (`catalog(locale)`): sinopsis,
  elencos y episodios se arman con plantillas propias, sin nombres de obras ni personas
  reales. Las plantillas de los dos idiomas son listas paralelas, así que el generador elige
  lo mismo: mismos títulos, slugs, temporadas y duraciones (ver [I18N.md](I18N.md)).
- **20 canales** con grilla de programas generada por día local de Argentina (UTC−3). Los
  canales de cine, series, infantiles, documentales y música emiten títulos del catálogo.
- **Destacado** rotativo por día entre los estrenos más populares.
- El basePath del sitio (`NEXT_PUBLIC_BASE_PATH`) se antepone a las rutas de imágenes.

### TMDB

Opcional. Con `TMDB_API_KEY` (clave v3 o token de lectura v4; el token va como `Bearer`) el
catálogo sale de la API de TMDB en `TMDB_LANGUAGE` (por defecto `es-MX`) y con estrenos y
calificaciones de `TMDB_REGION` (por defecto `AR`): pósters, fondos, nombres, sinopsis,
elenco, temporadas e idiomas. El aura de cada título se extrae de su póster.

En inglés (`/en/…`) el catálogo se pide con `language=en-US` (nombres, sinopsis, temporadas y
logos en inglés). Los slugs siguen saliendo del nombre en `TMDB_LANGUAGE` (`slugLanguage`):
el proveedor pide también los nombres en ese idioma con las mismas claves de cache, así que un
título tiene la misma dirección en los dos idiomas.

#### Cómo conectar la clave

1. Pedí una clave en [themoviedb.org](https://www.themoviedb.org/settings/api) (cuenta
   gratuita). Sirve la "API Key" (v3) o el "API Read Access Token" (v4).
2. **En tu máquina:** copiá `.env.example` a `.env.local` y completá `TMDB_API_KEY=…`.
   `pnpm dev`, `pnpm build` y `pnpm build:pages` pasan a usar TMDB.
3. **En GitHub Pages:** en el repositorio, _Settings → Secrets and variables → Actions_:
   - secreto `TMDB_API_KEY` con la clave;
   - opcionales, como variables: `TMDB_LANGUAGE` (`es-MX`) y `TMDB_REGION` (`AR`).

   El secreto es opcional: el workflow de Pages ya publica con TMDB desde el snapshot del
   repositorio (ver [Snapshot](#snapshot-catálogo-real-sin-clave)). Con el secreto, lo que falte
   en el snapshot se pide a la API durante el build.

La clave nunca llega al navegador: TMDB se consulta en el servidor o, en el sitio estático,
durante el build. CI (`ci.yml`) usa siempre el mock, para que los tests sean deterministas.

#### Qué hace la app con TMDB

- **Slugs estables** con el id: `pelicula-603-…`, `serie-1399-…`.
- **Respuestas validadas con zod**; un 404 se traduce en `null`, el resto de los errores se
  propaga.
- **Cache y límites.** Pedidos iguales se resuelven una vez (en memoria); como máximo 8 a la
  vez; los 429 y 5xx se reintentan respetando `Retry-After`. Durante el build las respuestas
  y las auras se guardan en `.next/cache/tmdb` (12 h): los workers de Next no repiten pedidos
  y el workflow de Pages conserva esa carpeta entre builds.
- **Sin póster no hay tarjeta.** Los rails y listas omiten títulos sin póster; una ficha sin
  arte usa `public/content/placeholder-*.svg`.
- **Sitio estático con catálogo cerrado.** TMDB tiene cientos de miles de títulos y el sitio
  estático solo puede tener las fichas que genera el build. `ClosedCatalogProvider`
  (`lib/content/closed-catalog.ts`) fija el conjunto (Home, destacados, Top 10 y las primeras
  5 páginas de películas, series y kids, unos 200 títulos) y filtra similares y búsquedas a
  ese conjunto: ningún link queda roto. Con servidor (`pnpm build` + `pnpm start`) las fichas
  fuera de ese conjunto se generan a pedido.
- **Búsqueda.** El índice se arma en el build con el catálogo disponible, así que busca
  dentro de esos títulos (ver [Búsqueda](#búsqueda)).
- TMDB no tiene video ni TV en vivo: los streams son de demostración y los canales y la
  grilla vienen del mock. Los tráilers de TMDB son de YouTube.
- TMDB informa los idiomas hablados de cada título, no las pistas de audio ni los subtítulos
  del servicio: la ficha los muestra como audio.
- **Atribución obligatoria.** El pie de cada pantalla muestra _"Este producto usa la API de
  TMDB, pero no está avalado ni certificado por TMDB."_ con un link a TMDB. No se usa el logo
  de TMDB en el repositorio.

#### Snapshot: catálogo real sin clave

`content/tmdb/` guarda las respuestas de TMDB que usa el build, en español y en inglés (unas
9.400, ~22 MB), ya validadas y recortadas por los esquemas zod. Con `TMDB_SNAPSHOT=content/tmdb` el cliente lee
primero de ahí (sin vencimiento), después de la cache de 12 h y, solo si hay clave, de la
red; sin clave, lo que no está en el snapshot se trata como 404. Así el sitio de Pages tiene
portadas, fondos, logos y nombres reales sin ningún secreto, y cada build da lo mismo.

- **Claves de archivo** (`cacheKey()` en `lib/content/tmdb/client.ts`): ruta + parámetros
  ordenados, sin `api_key`, y con las fechas de `discover` (`.gte`/`.lte`) normalizadas, para
  que un snapshot grabado otro día siga sirviendo.
- **Tamaño acotado:** de cada serie se guardan las últimas 8 temporadas y hasta 40 episodios
  por temporada (los programas diarios tienen miles).
- **Logos de título:** las fichas piden `images` con logos en español, inglés o sin idioma;
  `pickLogo()` elige el primero horizontal (relación ≥ 1,2). El hero y la ficha lo muestran
  en lugar del nombre tipográfico.
- **Actualizarlo:** con la clave en el entorno o en `.env.local`, `pnpm tmdb:snapshot` corre
  `build:pages` grabando cada respuesta nueva; `pnpm tmdb:snapshot --prune` arranca de cero
  (mueve el snapshot viejo a `.next/cache/tmdb`) y deja solo lo que el build usa hoy.
  Después, `git add content/tmdb` y commit. La clave nunca se escribe en los archivos.

#### Probar sin clave

`TMDB_API_URL` y `TMDB_IMAGES_URL` cambian las URLs base de la API y de las imágenes (sirven
para un proxy propio o para un TMDB falso local). Así se verificó el build estático con datos
"de TMDB": 216 fichas, ningún link roto y un segundo build sin ningún pedido a la API.

## Ficha del título

`/title/[slug]` (`app/[lang]/(app)/(shell)/title/[slug]/page.tsx`) se genera en el build. Hero con el
backdrop (acercamiento lento, sin movimiento si se pide reducirlo), "Ver tráiler" (YouTube
embebido sin cookies para TMDB, el reproductor propio para el mock), Mi Lista, "Recordarme" en
los próximos estrenos, reacciones (`lib/library/reactions.ts`), "Seguís en…" con el progreso
del perfil demo, temporadas y episodios (`components/detail/episode-list.tsx`, con progreso
por episodio), elenco, ficha técnica y logros que suma (`lib/gamification/related.ts`).

La ficha técnica muestra idiomas de audio, subtítulos y audiodescripción
(`Title.languages`). En el mock salen de una semilla por título; con TMDB, el audio viene de
`original_language` y `spoken_languages`, y subtítulos y audiodescripción quedan vacíos porque
TMDB no los informa.

## Búsqueda

`/search` corre entera en el navegador, también en el sitio estático: el servidor arma el
índice en el build (`buildSearchIndex`, `lib/search/build.ts`) y lo pasa a la página.
`createSearchEngine` (`lib/search/engine.ts`) busca por nombre, elenco y género, sin tildes y
con errores de tipeo (1 error desde 4 letras, 2 desde 8), y sugiere títulos, personas y
géneros. La URL refleja la búsqueda (`?q=`, `genre`, `type`, `decade`, `audio`;
`lib/search/params.ts`) y las búsquedas confirmadas van a "Búsquedas recientes".

- Voz: Web Speech API (`lib/search/voice.ts`), en `es-AR`. Sin soporte, no aparece el
  micrófono.
- TV: teclado en pantalla en lugar del campo de texto.
- Sin texto ni filtros: "Explorar por género" con el arte del título más popular de cada uno.
- El mega-menú "Categorías" de desktop lleva a la búsqueda filtrada.

## Mi Lista y Kids

Mi Lista (`/my-list`) se ordena arrastrando la manija, con el teclado (Espacio agarra, flechas
mueven, Escape cancela; `Reorder` de motion) o con los botones subir y bajar. Con un filtro
activo, el orden nuevo se aplica sin mover lo oculto (`mergeOrder`).

Kids (`/kids`) tiene su propio layout, sin la navegación principal, sin previews ni tráilers
automáticos. Salir y el control parental piden el PIN o, si no hay, una cuenta para adultos
(`lib/kids/parental.ts`: el PIN se guarda como hash; el límite es "solo infantiles" o "hasta
+13"). En TV, Back no sale de Kids.

## Aura: paleta de cada título

`lib/aura` extrae tres colores (primario, secundario, acento) del arte de cada título. La UI
re-tiñe un subárbol con `auraStyle(title.palette)`, que define `--aura-1..3` y
`--gradient-aura`: botones, badges, glow y focus ring toman el color del título sin cambiar
de componente.

Cómo se elige la paleta (`lib/aura/extract.ts`):

1. **Cuantización** median cut sobre un histograma RGB de 15 bits (ignora píxeles
   transparentes).
2. **Puntaje** de cada color: superficie × croma × luminosidad, en OKLCH. Los casi negros,
   casi blancos y grises puntúan bajo; los grises solo entran si el arte es acromático.
3. **Vivificado:** luminosidad llevada a 0,6–0,8 y croma mínimo 0,13, para que el aura
   brille sobre el fondo `#07070b`.
4. **Distintos entre sí:** ΔE OKLab ≥ 0,1, medido después de vivificar. Si el arte no da tres
   colores, se completan rotando el tono del primario ±48°.
5. **Contraste:** el primario se usa también para texto y foco, así que `ensureContrast`
   ajusta su luminosidad hasta 4,5:1 (AA) contra el fondo, conservando tono y croma.

**Nunca se calcula en el cliente.** La decodificación usa sharp (`lib/aura/server.ts`, a 64 px):

- Mock: en build, con `pnpm content:art`. El resultado queda en
  `lib/content/mock/palettes.json` y viaja con el título.
- TMDB: en servidor, desde el póster `w185`, cacheado en memoria por URL. Si la imagen falla,
  se usa el aura de marca.
- En la base, la paleta es una columna de `Title` (`palette text[]`).

## Arte del catálogo mock

`pnpm content:art` genera arte original en SVG (sin assets de terceros) y su paleta:

```
public/content/posters/<slug>.svg     póster 2:3 con título
public/content/backdrops/<slug>.svg   fondo 16:9 sin texto
public/content/channels/<slug>.svg    monograma del canal
lib/content/mock/palettes.json        aura extraída de cada póster
```

El motivo (órbitas, anillos, horizonte, grilla, fragmentos, ondas) y los tonos salen del
género; cada título varía con su semilla. Los archivos se commitean y un test verifica que
coincidan con el generador: si cambiás `lib/content/mock/art.ts` o `seeds.ts`, corré
`pnpm content:art`.

Se ven todos en Storybook, en **Contenido / Catálogo y aura**.

`next/image` sirve los SVG sin optimizar (no hace falta `dangerouslyAllowSVG`) y optimiza los
pósters de TMDB. Mientras cargan, las cards muestran un placeholder con el degradado del aura
del título (`auraPlaceholder`).

## Streams de demostración

Streams públicos (HLS y DASH) de proyectos abiertos de la Blender Foundation, servidos por
servidores de prueba. Solo para desarrollo:

| Stream                  | Formato | Licencia del contenido        |
| ----------------------- | ------- | ----------------------------- |
| Big Buck Bunny (Mux)    | HLS     | CC BY 3.0, Blender Foundation |
| Sintel                  | HLS     | CC BY 3.0, Blender Foundation |
| Tears of Steel          | HLS     | CC BY 3.0, Blender Foundation |
| Big Buck Bunny (Akamai) | DASH    | CC BY 3.0, Blender Foundation |

## Base de datos

PostgreSQL con Prisma 7 (`prisma/schema.prisma`, cliente generado en `lib/db/generated`).
La base es **opcional para `pnpm dev`**: la app lee el catálogo del `ContentProvider`. Se
necesita para usuarios, perfiles, progreso y gamificación (fases 9 y 10).

Modelos: `User`, `Account`, `Session`, `VerificationToken` (Auth.js), `Profile`, `Title`,
`Season`, `Episode`, `Channel`, `Program`, `WatchProgress`, `MyListItem`, `Rating`,
`Achievement`, `ProfileAchievement`, `Quest`, `ProfileQuest`, `XpEvent`, `Streak`,
`SeasonPass`, `SeasonPassReward`, `CollectibleCard`, `ProfileCard`, `WatchParty` y `Device`
(activación por código en TV).

### Local

```bash
# Postgres local (cualquier instalación; por ejemplo con Docker)
docker run -d --name flow-aura-db -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=flow_aura postgres:16
echo 'DATABASE_URL=postgresql://postgres:postgres@localhost:5432/flow_aura' >> .env.local

pnpm db:migrate     # aplica las migraciones (y crea una nueva si cambió el schema)
pnpm db:seed        # carga el catálogo, la grilla y la gamificación
pnpm db:studio      # explorador de datos
```

`prisma.config.ts` lee `.env.local` y `.env`. El cliente se genera solo en `pnpm install`
(`postinstall`) y en `pnpm typecheck`.

### Seed

`prisma/seed.ts` es idempotente (upserts por id o clave) y se puede correr las veces que haga
falta. Carga:

- 120 títulos con 858 episodios, desde el catálogo mock (mismos ids y slugs).
- 20 canales y 7 días de grilla desde hoy (~3400 programas; la grilla se regenera entera).
- 60 logros, 30 misiones, el pase de temporada con sus recompensas y 40 cartas
  coleccionables (definiciones en `lib/gamification/catalog.ts`).

En CI, el job **Migraciones · Seed** levanta Postgres, aplica las migraciones, verifica que
el schema no tenga cambios sin migrar (`prisma migrate diff --exit-code`) y corre el seed dos
veces para comprobar que es idempotente.
