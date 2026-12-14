/*
 * Mapa de tiempo del trailer, compartido por trailer.js (navegador, <script>) y audio.mjs (Node,
 * import): qué tramos de la canción se usan y en qué compás del trailer cae cada uno.
 *
 * La pista provisoria (music/cinematic-hit.mp3, 3:22, ~145 BPM) se edita en cuatro tramos, siempre
 * cortando en un tiempo fuerte. Cada tramo dice en cuántos compases del trailer se reparte; adentro
 * de un tramo el tempo es constante. El último tramo es la cola: no tiene compases.
 *
 * Para otra canción: cambiar SOURCE y SEGMENTS (y la suma de compases tiene que seguir dando
 * 20 + 4 + 15, que es la forma del trailer: ver STORYBOARD.md).
 */
(() => {
  const SOURCE = "music/cinematic-hit.mp3";
  /** [desde, hasta, compases]: segundos de la pista original. */
  const SEGMENTS = [
    [6.816, 39.895, 20], // compases 0–20: intro (0–12) y drop 1 (12–20)
    [109.764, 116.372, 4], // 20–24: pausa
    [169.244, 194.001, 15], // 24–39: subida (24–26), drop 2 (26–34), salida (34–38), golpe en 38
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
  const last = parts[parts.length - 2];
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
