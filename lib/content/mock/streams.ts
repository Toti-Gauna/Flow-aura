/**
 * Streams públicos de demostración (HLS/DASH) de proyectos abiertos de la Blender
 * Foundation (CC BY 3.0). Los DASH son los assets de demo de Shaka Player, en Google Cloud
 * Storage (con CORS abierto y subtítulos en varios idiomas); el HLS sirve en los equipos de
 * Apple con HLS nativo. Solo para desarrollo: no son contenido propio.
 */
export const DEMO_STREAMS = [
  // Sintel (DASH, hasta 1080p, subtítulos en 10 idiomas).
  "https://storage.googleapis.com/shaka-demo-assets/sintel/dash.mpd",
  // Tears of Steel (DASH, subtítulos TTML en alemán e inglés).
  "https://storage.googleapis.com/shaka-demo-assets/tos-ttml/dash.mpd",
  // Big Buck Bunny (HLS, servidor de pruebas de Mux).
  "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
  // Tears of Steel (HLS, Unified Streaming).
  "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
] as const;

export function demoStream(seed: number): string {
  return DEMO_STREAMS[seed % DEMO_STREAMS.length] ?? DEMO_STREAMS[0];
}
