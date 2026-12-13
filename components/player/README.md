# components/player

Reproductor de Aura (fase 7). Detalle en [docs/PLAYER.md](../../docs/PLAYER.md).

- `video-player.tsx`: el player a pantalla completa (VOD y en vivo).
- `stream.ts`: conecta un stream al `<video>` (Shaka con Media Source; HLS nativo sin MSE).
- `use-media-state.ts`: estado del `<video>` para los controles y `useActiveCueText` (el texto
  del subtítulo en pantalla).
- `scrubber.tsx`: línea de tiempo (mouse, touch, teclado y control remoto).
- `settings-panel.tsx`: panel de doblaje y subtítulos (con su apariencia), velocidad o calidad.
- `watch-screen.tsx`: la pantalla de `/watch/[slug]` (episodio, reanudar, siguiente).
- `play-button.tsx`: "Reproducir" o "Reanudar" según el progreso guardado.
