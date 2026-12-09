# components/player

Reproductor de Flow Aura (fase 7). Detalle en [docs/PLAYER.md](../../docs/PLAYER.md).

- `video-player.tsx`: el player a pantalla completa (VOD y en vivo).
- `stream.ts`: conecta un stream al `<video>` (Shaka con Media Source; HLS nativo sin MSE).
- `use-media-state.ts`: estado del `<video>` para los controles.
- `scrubber.tsx`: línea de tiempo (mouse, touch, teclado y control remoto).
- `settings-panel.tsx`: panel de audio y subtítulos, o calidad y velocidad.
- `watch-screen.tsx`: la pantalla de `/watch/[slug]` (episodio, reanudar, siguiente).
- `play-button.tsx`: "Reproducir" o "Reanudar" según el progreso guardado.
