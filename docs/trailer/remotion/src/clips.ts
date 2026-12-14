/** Datos de cada toma grabada (los escribe captura/grabar.mjs junto al .mp4). */
import autos from "../public/footage/autos.json";
import celular from "../public/footage/celular.json";
import celularesCel1 from "../public/footage/celulares-cel1.json";
import celularesCel2 from "../public/footage/celulares-cel2.json";
import celularesTv from "../public/footage/celulares-tv.json";
import esquive from "../public/footage/esquive.json";
import ficha from "../public/footage/ficha.json";
import garabatoAdivina from "../public/footage/garabato-adivina.json";
import garabatoDibuja from "../public/footage/garabato-dibuja.json";
import gestos from "../public/footage/gestos.json";
import guantes from "../public/footage/guantes.json";
import inicio from "../public/footage/inicio.json";
import reproductor from "../public/footage/reproductor.json";
import sable from "../public/footage/sable.json";
import sala from "../public/footage/sala.json";
import senasChapita from "../public/footage/senas-chapita.json";
import senasMora from "../public/footage/senas-mora.json";
import tele from "../public/footage/tele.json";
import vivo from "../public/footage/vivo.json";
import voz from "../public/footage/voz.json";
import vuelo from "../public/footage/vuelo.json";

export interface DatosToma {
  nombre: string;
  equipo: string;
  modo: string;
  ritmo: number;
  fps: number;
  duracion: number;
  cuadros: number;
  ancho: number;
  alto: number;
  marcas: Record<string, number>;
}

export const tomas = {
  "autos": autos,
  "celular": celular,
  "celulares-cel1": celularesCel1,
  "celulares-cel2": celularesCel2,
  "celulares-tv": celularesTv,
  "esquive": esquive,
  "ficha": ficha,
  "garabato-adivina": garabatoAdivina,
  "garabato-dibuja": garabatoDibuja,
  "gestos": gestos,
  "guantes": guantes,
  "inicio": inicio,
  "reproductor": reproductor,
  "sable": sable,
  "sala": sala,
  "senas-chapita": senasChapita,
  "senas-mora": senasMora,
  "tele": tele,
  "vivo": vivo,
  "voz": voz,
  "vuelo": vuelo,
} satisfies Record<string, DatosToma>;

export type Toma = keyof typeof tomas;
