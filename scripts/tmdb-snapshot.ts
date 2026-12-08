/**
 * Graba el snapshot de TMDB que se versiona en `content/tmdb` y publica GitHub Pages:
 * corre el build estático contra TMDB y guarda cada respuesta (podada a los campos que se
 * usan) y el aura de cada póster. Después, el catálogo real funciona sin clave.
 *
 * Uso: `pnpm tmdb:snapshot`, con `TMDB_API_KEY` en el entorno o en `.env.local`.
 * `pnpm tmdb:snapshot --prune` reusa el snapshot actual (sin pedir de nuevo lo que ya tiene)
 * y descarta lo que el build ya no pide.
 */
import { spawnSync } from "node:child_process";
import { mkdir, readFile, readdir, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const SNAPSHOT = "content/tmdb";

/** La clave puede venir del entorno o de `.env.local` (que Next también lee al compilar). */
async function hasKey(): Promise<boolean> {
  if (process.env.TMDB_API_KEY) return true;
  const local = await readFile(join(root, ".env.local"), "utf8").catch(() => "");
  return /^TMDB_API_KEY=\S+/m.test(local);
}

async function main() {
  if (!(await hasKey())) {
    console.error("Falta TMDB_API_KEY (en el entorno o en .env.local).");
    process.exit(1);
  }
  // El snapshot queda solo con lo que el build pidió esta vez. Con --prune, el anterior pasa
  // a ser la cache del build: lo que se vuelva a pedir sale de ahí, sin red.
  const cache = join(root, ".next/cache/tmdb");
  await rm(cache, { recursive: true, force: true });
  if (process.argv.includes("--prune")) {
    await mkdir(join(root, ".next/cache"), { recursive: true });
    await rename(join(root, SNAPSHOT), cache).catch(() => undefined);
  }
  await rm(join(root, SNAPSHOT), { recursive: true, force: true });
  const build = spawnSync("pnpm", ["build:pages"], {
    stdio: "inherit",
    env: {
      ...process.env,
      CONTENT_PROVIDER: "tmdb",
      TMDB_SNAPSHOT: SNAPSHOT,
      TMDB_SNAPSHOT_RECORD: "1",
    },
  });
  if (build.status !== 0) process.exit(build.status ?? 1);
  const files = await readdir(join(root, SNAPSHOT));
  const sizes = await Promise.all(files.map((file) => stat(join(root, SNAPSHOT, file))));
  const bytes = sizes.reduce((total, info) => total + info.size, 0);
  console.log(
    `Snapshot de TMDB: ${files.length} respuestas, ${(bytes / 1024 / 1024).toFixed(1)} MB en ${SNAPSHOT}.`,
  );
}

void main();
