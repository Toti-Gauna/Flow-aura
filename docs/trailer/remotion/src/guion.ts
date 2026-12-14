/**
 * De la estructura musical (estructura.json: tempo y compases) a cuadros. Es el único lugar
 * donde se convierten compases y pulsos en cuadros: para retocar los tiempos se edita el
 * JSON, no las escenas.
 */
import estructura from "./estructura.json";

export type TrailerId = keyof typeof estructura.trailers;

export const FPS = estructura.fps;
export const BPM = estructura.bpm;
export const PULSOS = estructura.pulsosPorCompas;

/** Cuadros por pulso y por compás (pueden no ser enteros: se redondea en cada borde). */
export const CUADROS_POR_PULSO = (60 / BPM) * FPS;
export const CUADROS_POR_COMPAS = CUADROS_POR_PULSO * PULSOS;

/** Cuadro (entero) en que cae un compás contado desde 0; acepta fracciones (1.5 = pulso 3). */
export const compas = (n: number) => Math.round(n * CUADROS_POR_COMPAS);
/** Cuadro en que cae un pulso contado desde 0. */
export const pulso = (n: number) => Math.round(n * CUADROS_POR_PULSO);

export interface Tramo {
  id: string;
  /** Primer cuadro y duración en cuadros. */
  desde: number;
  duracion: number;
  /** Compás en que empieza y cuántos dura. */
  compasInicial: number;
  compases: number;
}

function tramos(lista: readonly { id: string; compases: number }[]): Tramo[] {
  let acumulado = 0;
  return lista.map(({ id, compases }) => {
    const desde = compas(acumulado);
    const hasta = compas(acumulado + compases);
    const tramo = { id, desde, duracion: hasta - desde, compasInicial: acumulado, compases };
    acumulado += compases;
    return tramo;
  });
}

export function guion(trailer: TrailerId) {
  const datos = estructura.trailers[trailer];
  const escenas = tramos(datos.escenas);
  const secciones = tramos(datos.secciones);
  const total = escenas.reduce((suma, escena) => suma + escena.duracion, 0);
  const escena = (id: string) => {
    const encontrada = escenas.find((e) => e.id === id);
    if (!encontrada) throw new Error(`No hay escena "${id}" en ${trailer}`);
    return encontrada;
  };
  return {
    musica: datos.musica,
    escenas,
    secciones,
    total,
    escena,
    agachar: datos.agachar.map((a) => ({
      desde: compas(a.desdeCompas),
      hasta: compas(a.hastaCompas),
      nivel: a.nivel,
    })),
  };
}

export { estructura };
