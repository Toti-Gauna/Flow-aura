# Gamificación: Aura Levels

El motor se implementa en la Fase 10. Las definiciones ya existen desde la Fase 3 en
`lib/gamification/catalog.ts` y el seed las carga en la base:

- 60 logros: 12 familias de 5 niveles (maratón, cine, racha, géneros, en vivo, Watch Party,
  Mi Lista, opinión, cartas, Aura Flow, trasnoche (secreta) y nivel), de común a legendario.
- 30 misiones: 10 diarias, 12 semanales y 8 de temporada.
- Pase "Temporada Aurora": 50 niveles, recompensa premium en cada uno y gratis cada 5.
- 40 cartas coleccionables de los títulos más populares.

- Aura XP, 50 niveles en 6 tiers (Spark → Glow → Flux → Prism → Nova → Supernova).
- Rachas, misiones diarias/semanales, 60+ logros, pase de temporada cosmético, cartas coleccionables.
- Watch Party, rankings y "Tu Año en Aura".
- Motor basado en eventos con reglas declarativas, idempotencia por `eventId` y validación anti-trampa en servidor.
- Todo opt-out desde Ajustes.
