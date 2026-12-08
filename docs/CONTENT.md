# Contenido y datos

Capa de datos de la Fase 3: de dónde sale el catálogo, cómo se calcula el aura de cada título
y cómo se carga la base.

## ContentProvider

La UI nunca habla con una fuente concreta: pide datos a un `ContentProvider`
(`lib/content/types.ts`). Hay dos implementaciones con la misma interfaz:

| Proveedor             | Cuándo se usa                                  | Qué trae                                                             |
| --------------------- | ---------------------------------------------- | -------------------------------------------------------------------- |
| `MockContentProvider` | Por defecto, sin variables                     | 120 títulos, 20 canales con grilla, arte propio, auras precalculadas |
| `TmdbContentProvider` | Con `TMDB_API_KEY` (o `CONTENT_PROVIDER=tmdb`) | Catálogo real de TMDB; TV en vivo delegada en el mock                |

```ts
import { getContentProvider } from "@/lib/content";

const content = getContentProvider(); // solo servidor
const rails = await content.getHomeRails();
const title = await content.getTitle("ecos-de-neon");
const now = await content.getSchedule("cine-brillo", { from, to });
```

`createContentProvider(env)` elige según el entorno: `CONTENT_PROVIDER` manda; si no está,
usa TMDB cuando hay clave y el mock cuando no. `CONTENT_PROVIDER=tmdb` sin clave falla al
arrancar con un mensaje claro. Todos los tipos tienen su esquema zod (`titleSchema`,
`programSchema`…), así los datos externos se validan en el borde.

Métodos: `getGenres`, `getTitle`, `getTitles` (filtros por tipo, género y kids, orden y
paginación), `getSeasons`, `getSimilar`, `getFeatured`, `getBillboard`, `getTop10`,
`getHomeRails`, `search`, `getChannels` y `getSchedule`.

`getBillboard(limit = 5)` devuelve los títulos completos del destacado de la Home: en el mock,
los estrenos más populares (o los más populares si no hay estrenos); en TMDB, las tendencias
de la semana con backdrop. Cada `TitleSummary` trae `previewUrl`, el avance que reproducen el
hero y la preview de las cards: en el mock es un stream de demostración; en TMDB es `null`,
porque los avances de TMDB son videos de YouTube y no se pueden reproducir con `<video>`.

## Home

`getHomeFeed(provider)` (`lib/home/feed.ts`) arma la Home en el servidor: destacado, "Seguir
viendo", "Tu Aura recomienda", Top 10, "En vivo ahora", estrenos, "Porque viste X",
tendencias, colecciones temáticas (rails `collection` y `genre`, cada una con su página
`/collection/[id]`), "Jugá en familia", kids y "Próximamente" con fecha de estreno.

- La actividad (`lib/library/demo.ts`) es un perfil demo determinista hasta que haya cuentas
  (fase 9). Las recomendaciones (`lib/library/recommend.ts`) ponderan los géneros vistos, con
  más peso para lo más reciente, y suman la puntuación del título.
- Mi Lista y los recordatorios de "Próximamente" se guardan en `localStorage`
  (`lib/library/store.ts`) y se sincronizan entre pestañas.
- "En vivo ahora" se calcula en el cliente con la grilla determinista
  (`programAt`), así funciona igual en el sitio estático. Al cliente viajan títulos livianos
  (`compactEpgTitles`, sin sinopsis): la grilla resultante es la misma.

### Catálogo mock

- **Determinista.** Todo sale de `lib/content/mock/seeds.ts` (nombre, tipo, géneros, flags) y
  de un PRNG sembrado con el slug: dos ejecuciones dan exactamente los mismos datos.
- **120 títulos:** 60 películas, 50 series (1 a 4 temporadas de 6 a 10 episodios) y 10
  especiales; 22 aptos para Kids y algunos "Próximamente" sin stream.
- **Textos originales** en español rioplatense: sinopsis, elencos y episodios se arman con
  plantillas propias, sin nombres de obras ni personas reales.
- **20 canales** con grilla de programas generada por día local de Argentina (UTC−3). Los
  canales de cine, series, infantiles, documentales y música emiten títulos del catálogo.
- **Destacado** rotativo por día entre los estrenos más populares.
- El basePath del sitio (`NEXT_PUBLIC_BASE_PATH`) se antepone a las rutas de imágenes.

### TMDB

Opcional. Con `TMDB_API_KEY` (clave v3 o token de lectura v4; el token va como `Bearer`) el
catálogo sale de la API de TMDB en `TMDB_LANGUAGE` (por defecto `es-MX`) y con estrenos y
calificaciones de `TMDB_REGION` (por defecto `AR`).

- Slugs estables con el id: `pelicula-603-…`, `serie-1399-…`.
- Respuestas validadas con zod; un 404 se traduce en `null`, el resto de los errores se propaga.
- TMDB no tiene video ni TV en vivo: los streams son de demostración y los canales y la
  grilla vienen del mock.
- **Atribución obligatoria.** El proveedor expone `attribution` con el aviso _"Este producto
  usa la API de TMDB, pero no está avalado ni certificado por TMDB."_ La UI debe mostrarlo
  (pie de página y Ajustes, fase 5) cuando el proveedor activo es TMDB. No se usa el logo de
  TMDB en el repositorio.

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
