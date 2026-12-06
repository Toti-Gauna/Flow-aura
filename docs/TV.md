# TV (10-foot UI)

Esqueleto; se completa en las Fases 4 y 12.

- Resolución base 1920×1080, escala para 4K. Safe area de overscan del 5 % (`--safe-x` / `--safe-y` en `html[data-device="tv"]`).
- Navegación espacial por foco (Fase 4); sin hover, sin tooltips, sin scroll libre.
- Teclas: flechas, Enter/OK, Back (`Backspace`, `Escape`, `10009` Tizen, `461` webOS), Play/Pause, FF/RW, Ch+/Ch-.
- Tests: el proyecto `tv` de Playwright corre en 1920×1080 sin touch y navega solo con teclado.
- Empaquetado (Android TV con Capacitor, Tizen, webOS): Fase 12.
