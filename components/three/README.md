# components/three

Escenas 3D (fase 8). Detalle en [docs/THREE.md](../../docs/THREE.md).

- `use-scene-mode.ts`: `useSceneMode("key" | "extra")` decide 3D o 2D (capacidad firme,
  movimiento reducido, WebGL). `hasWebGL()` se calcula una vez.
- `scene-boundary.tsx`: si la escena falla, queda la versión 2D.
- `use-in-view.ts`: pausa la escena fuera de pantalla.
- Escenas (export default, cargarlas con `lazy`): `poster-tunnel.tsx` (landing),
  `aura-orb.tsx` (perfiles), `intro-particles.tsx` (intro de marca).
- `shaders/simplex.ts`: ruido simplex 3D en GLSL (Ashima Arts, MIT).

Cada escena recibe `onReady` (primer cuadro dibujado) para que la versión 2D de abajo se
desvanezca recién entonces.
