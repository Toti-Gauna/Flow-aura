/**
 * Sitio estático (GitHub Pages): el build deja cada idioma en su carpeta (`out/es`, `out/en`).
 * El español es el idioma por defecto y va sin prefijo, así que su carpeta pasa a la raíz
 * (`out/es/home` → `out/home`). El router del cliente pide los segmentos por la dirección
 * visible y sus archivos se llaman por el parámetro (`$d$lang`), no por su valor, así que
 * la navegación funciona igual. Ver docs/I18N.md.
 */
import { cp, readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";

const out = join(process.cwd(), "out");
const spanish = join(out, "es");

const entries = await readdir(spanish).catch(() => null);
if (!entries) {
  console.error("No está out/es: ¿corrió el build estático?");
  process.exit(1);
}
for (const entry of entries) {
  const target = join(out, entry);
  const exists = await stat(target).catch(() => null);
  if (exists && !exists.isDirectory()) {
    console.error(`out/${entry} ya existe: el español no puede ir a la raíz.`);
    process.exit(1);
  }
  await cp(join(spanish, entry), target, { recursive: true });
}
await rm(spanish, { recursive: true });
console.log(`Español en la raíz del sitio (${entries.length} entradas).`);
