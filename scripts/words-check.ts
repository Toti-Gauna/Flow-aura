/**
 * `pnpm words:check`: valida todos los packs de palabras de Aura Flow (formato, mínimos,
 * duplicados, tildes y sinónimos que chocan). Sale con código 1 si hay problemas.
 */
import { WORD_PACKS } from "../lib/games/aura-flow/words/packs";
import { PACK_RULES, validatePack } from "../lib/games/aura-flow/words/validate";

let problems = 0;
for (const pack of WORD_PACKS) {
  const issues = validatePack(pack, PACK_RULES[pack.id]);
  const categories = new Set(pack.palabras.map((word) => word.categoria)).size;
  const status = issues.length === 0 ? "ok" : `${issues.length} problema(s)`;
  console.info(
    `${pack.id.padEnd(11)} ${String(pack.palabras.length).padStart(4)} palabras · ${categories} categorías · ${status}`,
  );
  for (const issue of issues) {
    console.error(`  - ${issue.word ? `${issue.word}: ` : ""}${issue.message}`);
  }
  problems += issues.length;
}
if (problems > 0) {
  console.error(`\n${problems} problema(s) en los packs de palabras.`);
  process.exit(1);
}
