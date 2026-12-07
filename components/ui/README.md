# components/ui

Componentes base del design system de Flow Aura. Documentación en [docs/DESIGN_SYSTEM.md](../../docs/DESIGN_SYSTEM.md) y stories en `stories/ui`.

- Primitivas sin estilo de Radix; variantes con `cva` + `cn`.
- Todo control interactivo lleva `focusGlow` y crece en TV (`tv:`).
- El vidrio (`glass`) se apaga solo en `lite:`; no hace falta condicionarlo a mano.
- Requieren `<UIProvider>` arriba en el árbol (tooltips, toasts, motion).
