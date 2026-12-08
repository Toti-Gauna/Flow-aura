import type { TitleSummary } from "./types";

/**
 * Solo los campos de tarjeta de un título (sin validar: para el cliente, donde no se carga
 * zod). Sirve para no mandar sinopsis ni elenco donde alcanza la tarjeta.
 */
export function pickSummary(title: TitleSummary): TitleSummary {
  const { id, slug, type, name, year, maturity, genres, palette, images } = title;
  const { qualities, score, isNew, isKids, previewUrl } = title;
  return {
    ...{ id, slug, type, name, year, maturity, genres, palette, images },
    ...{ qualities, score, isNew, isKids, previewUrl },
  };
}
