# Música final (Suno)

La música que suena hoy en los tráilers es provisoria (`remotion/tools/musica.mjs`). Sirve
para montar porque respeta el tempo y las secciones, pero la versión final se genera en Suno
con estos prompts y se reemplaza el WAV.

Las dos pistas tienen que ir a **120 BPM exactos**, sin voz y con las secciones en los
compases de abajo: los cortes del tráiler caen en el pulso, y si la canción se corre un
compás, se corre todo.

## FlowAuraTrailer (50 s, re menor)

**Style of music:**

```text
instrumental, cinematic electronic pop, 120 BPM, D minor, sleek premium tech trailer,
punchy four-on-the-floor kick, tight claps, warm sidechained synth pads, plucky
arpeggiated synth hook, deep round bass, glossy and modern, uplifting but dark, no vocals
```

**Lyrics** (solo indicaciones de estructura, sin letra):

```text
[Intro: 4 seconds, soft pads opening, gentle arpeggio, no drums]
[Verse: 10 seconds, kick enters, offbeat bass, muted pluck arpeggio]
[Break: 2 seconds, drums drop, snare roll and riser]
[Chorus: 28 seconds, full drums, bright arpeggio hook, wide pads]
[Outro: 6 seconds, big hit, sustained chord fading out]
```

## AuraFamiliaTrailer (40 s, fa mayor)

**Style of music:**

```text
instrumental, playful upbeat electronic pop, 120 BPM, F major, family friendly, bouncy
kick and claps, marimba and bell arpeggios, warm synth pads, bright plucks, joyful and
warm, light and premium, no vocals
```

**Lyrics:**

```text
[Intro: 4 seconds, bright pads and bells, no drums]
[Verse: 8 seconds, kick enters, bouncy bass, light plucks]
[Break: 2 seconds, drums drop, snare roll and riser]
[Chorus: 12 seconds, full drums, bell and pluck hook]
[Soft: 8 seconds, no kick, gentle bells and pads]
[Outro: 6 seconds, final hit, sustained chord fading out]
```

## Mapa de compases

| Tráiler              | Secciones (compases de 2 s)                                               |
| -------------------- | ------------------------------------------------------------------------- |
| `FlowAuraTrailer`    | intro 1–2 · verso 3–7 · quiebre 8 · coro 9–16 · coro 17–22 · final 23–25  |
| `AuraFamiliaTrailer` | intro 1–2 · verso 3–6 · quiebre 7 · coro 8–13 · suave 14–17 · final 18–20 |

## Cómo reemplazarla

1. Generar varias versiones y quedarse con la que tenga el golpe del coro más cerca del
   compás 9 (Flow) o 8 (Familia). Bajarla en WAV.
2. Recortarla para que el primer pulso del compás 1 quede en el segundo 0 y confirmar el
   tempo (por ejemplo, en Audacity con una pista de clic a 120 BPM). Si el coro no cae en su
   compás, se recorta o se alarga la intro hasta que caiga; si no, se ajustan los compases en
   `remotion/src/estructura.json` (las escenas se reacomodan solas).
3. Guardarla como `remotion/public/audio/flow-aura-musica.wav` o
   `aura-familia-musica.wav` (mismos nombres) y no volver a correr `npm run musica`, que las
   pisa. Para tener las dos cosas, se puede renombrar y cambiar `musica` en `estructura.json`.
4. `npm run studio` para escucharla contra la imagen y `npm run render` para el MP4. La
   "agachada" de la placa final, el fundido y los efectos ya están en `montaje.tsx`.
5. Revisar los términos del plan de Suno con que se genere: según el plan, el uso
   comercial de la pista puede no estar permitido.
