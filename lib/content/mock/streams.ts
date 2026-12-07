/**
 * Streams públicos de demostración (HLS/DASH) de proyectos abiertos de la Blender
 * Foundation y servidores de prueba. Solo para desarrollo: no son contenido propio.
 */
export const DEMO_STREAMS = [
  // Big Buck Bunny (HLS, servidor de pruebas de Mux).
  "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
  // Sintel (HLS).
  "https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8",
  // Tears of Steel (HLS, Unified Streaming).
  "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
  // Big Buck Bunny (DASH, Akamai).
  "https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd",
] as const;

export function demoStream(seed: number): string {
  return DEMO_STREAMS[seed % DEMO_STREAMS.length] ?? DEMO_STREAMS[0];
}
