/**
 * Streams públicos de demostración (HLS/DASH) de proyectos abiertos de la Blender
 * Foundation (CC BY 3.0). Los DASH son los assets de demo de Shaka Player, en Google Cloud
 * Storage (con CORS abierto y subtítulos en varios idiomas); el HLS sirve en los equipos de
 * Apple con HLS nativo. Solo para desarrollo: no son contenido propio.
 */
export const DEMO_STREAMS = [
  // Sintel (DASH, hasta 4K; un solo audio, en inglés; subtítulos en 10 idiomas, con español).
  "https://storage.googleapis.com/shaka-demo-assets/sintel/dash.mpd",
  // Tears of Steel (DASH; un solo audio, en inglés; subtítulos TTML en inglés y alemán).
  "https://storage.googleapis.com/shaka-demo-assets/tos-ttml/dash.mpd",
  // Big Buck Bunny (HLS, servidor de pruebas de Mux).
  "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
  // Tears of Steel (HLS, Unified Streaming).
  "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
] as const;

export function demoStream(seed: number): string {
  return DEMO_STREAMS[seed % DEMO_STREAMS.length] ?? DEMO_STREAMS[0];
}

/**
 * Subtítulos de demostración (WebVTT propios, con texto genérico: no transcriben el video).
 * El player los carga aparte solo cuando el stream no trae ninguna pista de subtítulos.
 */
export const DEMO_SUBTITLES = [
  { language: "es", src: "/content/subtitles/demo.es.vtt" },
  { language: "en", src: "/content/subtitles/demo.en.vtt" },
] as const;
