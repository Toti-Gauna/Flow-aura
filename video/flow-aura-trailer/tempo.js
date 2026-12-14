/*
 * Mapa de tiempo del trailer, compartido por trailer.js (navegador, <script>) y audio.mjs (Node,
 * import): qué tramos de la canción se usan y en qué compás del trailer cae cada uno.
 *
 * La pista provisoria (music/cinematic-hit.mp3, 3:22, ~145 BPM) se edita en tres tramos, siempre
 * cortando en un tiempo fuerte. Cada tramo dice en cuántos compases del trailer se reparte; adentro
 * de un tramo el tempo es constante. El último tramo es la cola: no tiene compases.
 *
 * Para otra canción: cambiar SOURCE y SEGMENTS respetando la forma del trailer (20 + 15
 * compases: ver STORYBOARD.md).
 */
(() => {
  const SOURCE = "music/cinematic-hit.mp3";
  /** [desde, hasta, compases]: segundos de la pista original. */
  const SEGMENTS = [
    [13.433, 46.513, 20], // compases 0–20: intro (0–8), gestos (8–16) y juegos con el cuerpo (16–20)
    [169.244, 194.001, 15], // 20–35: subida (20–22), segundo drop (22–30), corte (30–34), logo (34)
    [197.302, 202.0, null], // el último compás de la canción y su cola
  ];
  const CROSSFADE = 0.05;

  let at = 0;
  let bar = 0;
  const parts = SEGMENTS.map(([from, to, bars]) => {
    const part = { from, to, start: at, len: to - from, bar0: bar, bars };
    at += to - from;
    bar += bars ?? 0;
    return part;
  });
  const last = parts[parts.length - 2]; // el último tramo con compases
  const barLen = last.len / last.bars;

  /** Segundo del trailer en el que cae el compás `bar`, pulso `beat` (puede ser fraccionario). */
  function T(barIndex, beat = 0) {
    const b = barIndex + beat / 4;
    for (const p of parts) {
      if (p.bars && b < p.bar0 + p.bars)
        return p.start + (Math.max(b, p.bar0) - p.bar0) * (p.len / p.bars);
    }
    return last.start + last.len + (b - (last.bar0 + last.bars)) * barLen;
  }
  /** Inversa de T: el compás (fraccionario) que suena en el segundo t. */
  function barAt(t) {
    for (const p of parts) {
      if (p.bars && t < p.start + p.len) return p.bar0 + ((t - p.start) / p.len) * p.bars;
    }
    return last.bar0 + last.bars + (t - (last.start + last.len)) / barLen;
  }

  globalThis.FLOW_AURA_TEMPO = { SOURCE, SEGMENTS, CROSSFADE, parts, T, barAt, DURATION: at };
})();
