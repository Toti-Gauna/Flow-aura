# Accesibilidad

Objetivo: WCAG 2.1 AA en mobile, desktop y TV, con teclado, control remoto, lector de
pantalla y gestos.

## Pruebas automáticas

- `tests/e2e/desktop-a11y.spec.ts`: axe (WCAG 2.1 A y AA) en la landing, perfiles, Home,
  ficha, búsqueda, TV en vivo, Mi Lista, Aura Hub y "Sin conexión", en español y en inglés.
  Sin violaciones.
- `tests/e2e/aura-flow-a11y.spec.ts`: el recorrido de Aura Flow.
- ESLint con `jsx-a11y` (recomendado) en todo el código.

## Criterios que se cuidan

- **Nombre que contiene el texto visible (2.5.3)**: las tarjetas, filas y botones con
  `aria-label` repiten su texto visible en el mismo orden y agregan lo demás antes o después
  (por ejemplo "Distrito Neón, Nuevo, HDR, serie, 2026" o "Ver canal 01 Aura Uno, En vivo, …").
  Así quien maneja la app con la voz puede decir lo que ve. Entre elementos con texto va un
  espacio real (`{" "}`), para que el texto del control no quede pegado.
- **Texto decorativo**: las iniciales de un avatar y el número grabado en una carta se pintan
  con `content` de CSS (`DecorativeText` en `components/ui`): no forman parte del nombre y el
  lector no las repite.
- **Contraste (1.4.3)**: el texto secundario usa `text-text-secondary` sin transparencia sobre
  el fondo; el aviso legal del pie también.
- **Tiras con scroll**: una tira sin controles adentro (el pase del Aura Hub) es una región
  con nombre que se enfoca con el teclado (`role="region"`, `tabIndex={0}`).
- **Títulos animados**: el texto real va para el lector (`sr-only`) y las palabras animadas
  quedan ocultas (`aria-hidden`), sin `aria-label` en elementos sin rol.
- Saltar al contenido, foco visible con el aura, `aria-current` en la navegación,
  `aria-pressed` en filtros y reacciones, regiones vivas para avisos (`role="status"`) y
  movimiento reducido respetado en todas las animaciones (ver [MOTION.md](MOTION.md)).
- TV: foco espacial con el control remoto en todas las pantallas (ver [TV.md](TV.md)).
- Idioma del documento (`<html lang>`) según la ruta, y `lang="es"` en el texto que queda en
  español dentro de la versión en inglés.
