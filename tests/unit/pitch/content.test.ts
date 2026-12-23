import { describe, expect, it } from "vitest";

import { LOCALES } from "@/lib/i18n/locales";
import { PITCH, PITCH_LINKS } from "@/lib/pitch/content";
import { DIAGRAM_LAYOUTS, arrowSegment, diagramBounds, nodeBox } from "@/lib/pitch/diagram";
import { PITCH_SLIDES, clampSlide, highlightParts, slideTitle } from "@/lib/pitch/slides";

/** Los campos [entre corchetes] de un prompt. */
const promptFields = (text: string) => text.match(/\[[^\]]+\]/g) ?? [];

describe("contenido del pitch", () => {
  it("español e inglés tienen la misma forma", () => {
    const { es, en } = PITCH;
    expect(en.summary.items).toHaveLength(es.summary.items.length);
    expect(en.ml.cards).toHaveLength(es.ml.cards.length);
    en.ml.cards.forEach((card, i) => {
      expect(card.points).toHaveLength(es.ml.cards[i]!.points.length);
    });
    expect(en.diagrams).toHaveLength(es.diagrams.length);
    en.diagrams.forEach((diagram, i) => {
      expect(Boolean(diagram.note)).toBe(Boolean(es.diagrams[i]!.note));
      expect(Boolean(diagram.caution)).toBe(Boolean(es.diagrams[i]!.caution));
    });
    expect(en.agents.members).toHaveLength(es.agents.members.length);
    expect(en.repos.repos).toHaveLength(es.repos.repos.length);
    expect(en.repos.docs).toHaveLength(es.repos.docs.length);
    expect(en.stack.groups).toHaveLength(es.stack.groups.length);
    expect(en.prompts.items).toHaveLength(es.prompts.items.length);
    expect(en.quality.numbers).toHaveLength(es.quality.numbers.length);
    expect(en.quality.checks).toHaveLength(es.quality.checks.length);
    expect(en.value.cards).toHaveLength(es.value.cards.length);
    expect(en.comparison.rows).toHaveLength(es.comparison.rows.length);
    expect(en.roadmap.steps).toHaveLength(es.roadmap.steps.length);
    expect(en.reception.quotes).toHaveLength(es.reception.quotes.length);
    expect(en.closing.qrs).toHaveLength(es.closing.qrs.length);
    // Los nombres de los agentes y de los repos no se traducen.
    expect(en.agents.members.map((m) => m.name)).toEqual(es.agents.members.map((m) => m.name));
    expect(en.repos.repos.map((r) => r.name)).toEqual(es.repos.repos.map((r) => r.name));
  });

  it("cuenta lo que pide el pitch: 9 mosaicos, 2 tarjetas de ML, 4 diagramas, 8 agentes y 5 prompts", () => {
    for (const locale of LOCALES) {
      const copy = PITCH[locale];
      expect(copy.summary.items).toHaveLength(9);
      expect(copy.summary.demo.length).toBeGreaterThan(0);
      expect(copy.ml.cards).toHaveLength(2);
      for (const card of copy.ml.cards) expect(card.points).toHaveLength(3);
      expect(copy.diagrams).toHaveLength(4);
      expect(copy.cloud.lanes).toHaveLength(2);
      for (const lane of copy.cloud.lanes) expect(lane.steps).toHaveLength(3);
      expect(copy.agents.members).toHaveLength(8);
      expect(copy.prompts.items).toHaveLength(5);
      expect(copy.proposal.pillars).toHaveLength(3);
    }
  });

  it("cada nodo de cada diagrama tiene texto en los dos idiomas", () => {
    expect(DIAGRAM_LAYOUTS).toHaveLength(PITCH.es.diagrams.length);
    DIAGRAM_LAYOUTS.forEach((layout, i) => {
      const ids = new Set(layout.nodes.map((node) => node.id));
      for (const [from, to] of layout.arrows) {
        expect(ids.has(from), `${from} en el diagrama ${i}`).toBe(true);
        expect(ids.has(to), `${to} en el diagrama ${i}`).toBe(true);
      }
      for (const locale of LOCALES) {
        const text = PITCH[locale].diagrams[i]!;
        expect(Object.keys(text.nodes).sort()).toEqual([...ids].sort());
        for (const node of layout.nodes) {
          // Los nodos con bajada son los altos.
          expect(Boolean(node.tall), `${node.id} (${locale})`).toBe(
            Boolean(text.nodes[node.id]?.text),
          );
        }
      }
    });
  });

  it("las flechas arrancan y terminan en el borde de los nodos", () => {
    const layout = DIAGRAM_LAYOUTS[0]!;
    const [a, b] = [nodeBox(layout.nodes[0]!), nodeBox(layout.nodes[1]!)];
    const segment = arrowSegment(a, b);
    expect(segment.x1).toBeGreaterThan(a.x + a.w / 2);
    expect(segment.x2).toBeLessThan(b.x - b.w / 2);
    expect(segment.y1).toBe(a.y);
    const bounds = diagramBounds(layout);
    for (const node of layout.nodes) {
      const box = nodeBox(node);
      expect(box.x - box.w / 2).toBeGreaterThanOrEqual(bounds.x);
      expect(box.x + box.w / 2).toBeLessThanOrEqual(bounds.x + bounds.w);
    }
  });

  it("los diagramas van gestos, señas, arquitectura y multipantalla; las señas pasan por voz a texto", () => {
    expect(PITCH.es.diagrams.map((diagram) => diagram.section)).toEqual([
      "Gestos con machine learning",
      "Señas con machine learning",
      "Arquitectura",
      "Flujo de juego multipantalla",
    ]);
    const signs = DIAGRAM_LAYOUTS[1]!;
    expect(signs.arrows).toEqual([
      ["audio", "ml"],
      ["mic", "ml"],
      ["sub", "es"],
      ["ml", "es"],
      ["es", "lex"],
      ["lex", "pj"],
    ]);
    expect(PITCH.es.diagrams[1]!.nodes.ml!.title).toBe("Voz a texto (ML)");
  });

  it("mantiene las notas honestas: Whisper en prueba y señas sin validar", () => {
    for (const locale of LOCALES) {
      const copy = PITCH[locale];
      const signs = copy.diagrams[1]!;
      expect(signs.caution).toBe(true);
      expect(signs.note).toMatch(/LSA/);
      expect(copy.diagrams[0]!.caution).toBeFalsy();
      expect(copy.ml.cards[1]!.points.some((point) => /Whisper/.test(point))).toBe(true);
    }
    expect(PITCH.es.diagrams[1]!.note).toMatch(/en prueba/);
    expect(PITCH.es.ml.cards[1]!.points).toContain("Whisper en el equipo, en prueba");
    expect(PITCH.en.diagrams[1]!.note).toMatch(/in testing/);
  });

  it("la semana: 1 semana en los números y un prompt genérico con sus cuatro campos", () => {
    expect(PITCH.es.week.value).toBe("1 semana");
    expect(PITCH.en.week.value).toBe("1 week");
    expect(promptFields(PITCH.es.week.prompt.text)).toEqual([
      "[producto]",
      "[audiencia]",
      "[duración]",
      "[formato]",
    ]);
    expect(promptFields(PITCH.en.week.prompt.text)).toEqual([
      "[product]",
      "[audience]",
      "[length]",
      "[format]",
    ]);
    for (const locale of LOCALES) {
      const copy = PITCH[locale];
      expect(copy.week.prompt.label).toMatch(/trailer-arquitect/);
      expect(copy.quality.numbers[1]).toMatchObject({ value: 1 });
      expect(copy.quality.numbers[1]!.after).toMatch(/semana|week/);
    }
  });

  it("las devoluciones son las reales de datos.ts: tres citas y ningún número", () => {
    for (const locale of LOCALES) {
      const { reception } = PITCH[locale];
      expect(reception.placeholder).toBe(false);
      expect(reception.quotes).toHaveLength(3);
      expect(reception.data).toEqual([]);
      for (const quote of reception.quotes) expect(quote.text).not.toMatch(/\[|\]/);
    }
    expect(PITCH.es.reception.quotes.map((quote) => quote.author)).toEqual([
      "PMs de Personal",
      "PO de Personal",
      "Gerente",
    ]);
  });

  it("la portada dice de quién es la propuesta y el equipo arranca por trailer-arquitect", () => {
    for (const locale of LOCALES) {
      const copy = PITCH[locale];
      expect(copy.opening.portfolio).toMatch(/TSOFT/);
      expect(copy.agents.members[0]!.name).toBe("trailer-arquitect");
      expect(copy.cloud.lanes[1]!.title).toBe("trailer-arquitect");
    }
  });

  it("el cierre lleva los tres QR (app, documentación y agentes) y el aviso", () => {
    for (const locale of LOCALES) {
      const { closing } = PITCH[locale];
      expect(closing.qrs.map((qr) => qr.url)).toEqual([
        PITCH_LINKS.app,
        PITCH_LINKS.docs,
        PITCH_LINKS.agents,
      ]);
      expect(closing.notices).toHaveLength(2);
    }
  });
});

describe("diapositivas", () => {
  it("tienen ids únicos y abren y cierran con la portada y el cierre", () => {
    const ids = PITCH_SLIDES.map((slide) => slide.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(PITCH_SLIDES[0]!.kind).toBe("opening");
    expect(PITCH_SLIDES.at(-1)!.kind).toBe("closing");
  });

  it("siguen el relato: resumen, ML antes de los diagramas, nube antes del equipo y la semana antes del cierre", () => {
    const ids = PITCH_SLIDES.map((slide) => slide.id);
    expect(ids).toHaveLength(21);
    // La demo es en vivo: un solo resumen del producto, sin diapositivas de funciones.
    expect(PITCH_SLIDES.filter((slide) => slide.kind === "summary")).toHaveLength(1);
    expect(ids.indexOf("summary")).toBe(ids.indexOf("proposal") + 1);
    expect(PITCH_SLIDES.filter((slide) => slide.kind === "diagram")).toHaveLength(4);
    expect(ids.indexOf("ml")).toBe(ids.indexOf("diagram-1") - 1);
    expect(PITCH_SLIDES[ids.indexOf("ml")]).toMatchObject({ chapter: "how" });
    expect(ids.indexOf("week")).toBe(ids.indexOf("reception") + 1);
    expect(ids.indexOf("week")).toBe(ids.indexOf("closing") - 1);
    expect(ids.indexOf("cloud")).toBe(ids.indexOf("agents") - 1);
    expect(PITCH_SLIDES[ids.indexOf("cloud")]).toMatchObject({ chapter: "built" });
  });

  it("cada una tiene título en los dos idiomas", () => {
    for (const locale of LOCALES) {
      for (const slide of PITCH_SLIDES) {
        expect(slideTitle(PITCH[locale], slide).length, slide.id).toBeGreaterThan(0);
      }
    }
  });

  it("clampSlide no se pasa de la primera ni de la última", () => {
    const last = PITCH_SLIDES.length - 1;
    expect(clampSlide(-3)).toBe(0);
    expect(clampSlide(4)).toBe(4);
    expect(clampSlide(99)).toBe(last);
    expect(clampSlide(2.7)).toBe(2);
    expect(clampSlide(Number.NaN)).toBe(0);
  });
});

describe("highlightParts", () => {
  it("destaca palabras enteras sin importar mayúsculas, con la puntuación afuera", () => {
    expect(highlightParts("El centro de la casa.", ["casa"])).toEqual([
      { text: "El centro de la ", highlight: false },
      { text: "casa", highlight: true },
      { text: ".", highlight: false },
    ]);
    expect(highlightParts("Flow Aura", ["flow"])).toEqual([
      { text: "Flow", highlight: true },
      { text: " Aura", highlight: false },
    ]);
  });

  it("une dos palabras destacadas seguidas y no toca partes de otra palabra", () => {
    expect(highlightParts("vs. Flow Aura", ["Flow", "Aura"])).toEqual([
      { text: "vs. ", highlight: false },
      { text: "Flow Aura", highlight: true },
    ]);
    expect(highlightParts("Decorado", ["deco"])).toEqual([{ text: "Decorado", highlight: false }]);
  });

  it("sin palabras devuelve el texto entero", () => {
    expect(highlightParts("Hola", [])).toEqual([{ text: "Hola", highlight: false }]);
  });
});
