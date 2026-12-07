import { z } from "zod";

import { LanguageSchema } from "../protocol";

/**
 * Formato de los packs de palabras (`words/packs/*.json`). Los campos van en español, como
 * los escriben y revisan quienes arman el contenido.
 */

export const PackWordSchema = z.object({
  id: z.string().regex(/^[a-z-]+:[a-z0-9-]+$/, "id con formato prefijo:slug"),
  texto: z.string().trim().min(1).max(40),
  categoria: z.string().min(1),
  dificultad: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  sinonimos: z.array(z.string().trim().min(1).max(40)),
  /** Alcohol, armas, violencia, muerte: nunca en partidas Kids. */
  sensible: z.boolean(),
});

export const WordPackSchema = z.object({
  id: z.string().min(1),
  idioma: LanguageSchema,
  nombre: z.string().min(1),
  kids: z.boolean(),
  palabras: z.array(PackWordSchema).min(1),
});

export type PackWord = z.infer<typeof PackWordSchema>;
export type WordPack = z.infer<typeof WordPackSchema>;
