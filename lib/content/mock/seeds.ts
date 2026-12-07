import type { TitleType } from "../types";
import type { GenreId } from "./genres";

/**
 * Los 120 títulos del catálogo mock. Nombres originales, inventados para Flow Aura.
 * Marcas: k = infantil, n = nuevo, s = próximamente.
 * Todo lo demás (año, elenco, sinopsis, episodios, arte) se deriva con un PRNG
 * sembrado con el slug, así que el catálogo es idéntico en cada ejecución.
 */
export interface TitleSeed {
  name: string;
  type: TitleType;
  genres: readonly GenreId[];
  kids: boolean;
  isNew: boolean;
  comingSoon: boolean;
}

const RAW = `
La última orilla|movie|drama
Ecos de neón|movie|ciencia-ficcion,thriller|n
Los relojes de Bruma|movie|fantasia,aventura|k
Fuego en la meseta|movie|accion,aventura
El cartógrafo ciego|movie|drama,misterio
Marea de vidrio|movie|thriller,misterio
Hija del viento sur|movie|aventura,drama
Órbita lenta|movie|ciencia-ficcion,drama|n
Nadie baila en Tandil|movie|comedia,romance
El silencio del faro|movie|terror,misterio
Cuarenta veranos|movie|drama,romance
Plan B para el domingo|movie|comedia
Los ladrones de la luna|movie|animacion,familia|k
Bajo el puente de hierro|movie|crimen,thriller
Sal y cobre|movie|documental
La ciudad que soñaba|movie|fantasia,drama
Contraluz|movie|thriller
Kilómetro 1200|movie|accion
Las hermanas Valdés|movie|comedia,drama
Noche de colectivos|movie|comedia,romance|n
El jardín de las polillas|movie|terror
Paralelo 42|movie|aventura,documental
Sombras de grafito|movie|crimen,misterio
Cuerdas de agua|movie|musica,drama
Tormenta en Puerto Pirámides|movie|accion,thriller
El abuelo y la cometa|movie|familia,comedia|k
Fragmentos de mayo|movie|drama
Los inventores de nubes|movie|animacion,aventura|k
Interferencia|movie|ciencia-ficcion,terror
La receta perdida|movie|comedia,familia|k
Dos minutos para el alba|movie|thriller,accion|n
El eco del glaciar|movie|documental,aventura
Mil lunas de papel|movie|romance,fantasia
Código Aurora|movie|ciencia-ficcion,accion|n
La casa de los espejos tibios|movie|terror,misterio
Vendaval|movie|drama,aventura
El último tango del robot|movie|animacion,musica|k
Ruta 3|movie|crimen,drama
Pequeños gigantes|movie|familia,aventura|k
Distancia corta|movie|romance
El archivo Malvinas Norte|movie|thriller,misterio
Café con fantasmas|movie|comedia,terror
Raíces de piedra|movie|documental
Ciudad sin semáforos|movie|comedia
El canto de las ballenas|movie|documental,familia|k
Latido cero|movie|thriller,ciencia-ficcion
La pianista del subte|movie|musica,romance
Hormigas en Marte|movie|animacion,ciencia-ficcion|k
Ojo de tormenta|movie|accion
El hilo invisible|movie|drama,misterio
Verano en la Quebrada|movie|romance,drama
Los guardianes del bosque azul|movie|fantasia,familia|k
Señal perdida|movie|terror,ciencia-ficcion|s
Aterrizaje forzoso|movie|accion,comedia|s
Corazón de linterna|movie|animacion,fantasia|k,s
La herencia de los Ibarra|movie|drama,crimen|s
Polvo de cometa|movie|documental,ciencia-ficcion
Treinta y tres pasos|movie|thriller
Hasta que aclare|movie|romance,comedia
El mapa de los deseos|movie|aventura,fantasia|k
Brillo|series|drama,musica|n
Frontera Austral|series|thriller,crimen
Los Sauces|series|drama,familia
Estación Cero|series|ciencia-ficcion,misterio|n
Turno noche|series|comedia
Guardia del río|series|crimen,drama
El colegio de las mareas|series|fantasia,aventura|k
La casa dormida|series|terror,ciencia-ficcion
Vecinos de piso doce|series|comedia
La fábrica de sueños rotos|series|drama
Detectives del recreo|series|familia,misterio|k
Señales del sur|series|misterio,thriller
Cocina de autor|series|documental
Vértice|series|accion,thriller|n
Mundo Pixel|series|animacion,comedia|k
Los herederos del viento|series|drama,aventura
Radio Medianoche|series|misterio,terror
Amor a primera señal|series|romance,comedia
Equipo Cometa|series|animacion,aventura|k
Escarcha|series|crimen,thriller
Diario de una ciudad|series|documental,drama
La liga de los martes|series|comedia,drama
Expedición Andes|series|documental,aventura
Mentes paralelas|series|ciencia-ficcion,drama
El club de las linternas|series|familia,aventura|k
Puerto escondido|series|crimen,misterio
Sinfonía urbana|series|musica,documental
Franja neutral|series|accion,drama
Las crónicas de Lumen|series|fantasia,drama
Rescate en altamar|series|accion,aventura
Los Ferreyra|series|comedia,familia
Frecuencia muda|series|thriller
Planeta Mini|series|animacion,familia|k
Bitácora del fin del mundo|series|documental
Corazones en pausa|series|romance,drama
Distrito Neón|series|ciencia-ficcion,crimen|n
Leyendas del litoral|series|fantasia,terror
La mesa de los domingos|series|comedia,drama
Operación Tango|series|accion,comedia
Huellas|series|crimen,documental
Bichos de barrio|series|animacion,comedia|k
Marea alta|series|romance
Clave Morse|series|misterio,thriller|s
Último verano en Necochea|series|drama,romance|s
Robots de lata|series|animacion,ciencia-ficcion|k
Sala de espera|series|comedia,drama
Estática|series|terror,thriller
Gigantes del sur|series|documental
El tren de las once|series|misterio,drama
Ciudad Aura|series|ciencia-ficcion,aventura|n
Noche de estreno: Brillo en vivo|special|musica|n
Aura Fest 2026|special|musica
Detrás de Estación Cero|special|documental
Gala de los Inventores de Nubes|special|familia,animacion|k
El año en series|special|documental
Concierto bajo la cordillera|special|musica,documental
Especial de fin de año: Los Ferreyra|special|comedia,familia
Cómo se hizo Código Aurora|special|documental,ciencia-ficcion
Navidad en Planeta Mini|special|animacion,familia|k
Stand-up en la terraza|special|comedia|s
`;

export const TITLE_SEEDS: readonly TitleSeed[] = RAW.trim()
  .split("\n")
  .map((line) => {
    const [name = "", type = "", genres = "", flags = ""] = line.split("|");
    const marks = flags.split(",");
    return {
      name,
      type: type as TitleType,
      genres: genres.split(",") as GenreId[],
      kids: marks.includes("k"),
      isNew: marks.includes("n"),
      comingSoon: marks.includes("s"),
    };
  });
