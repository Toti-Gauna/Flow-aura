import { describe, expect, it } from "vitest";

import { LOCALES } from "@/lib/i18n/locales";
import { PITCH, PITCH_LINKS } from "@/lib/pitch/content";
import { DIAGRAM_LAYOUTS, arrowSegment, diagramBounds, nodeBox } from "@/lib/pitch/diagram";
import {
  FEATURES_PER_SLIDE,
  PITCH_SLIDES,
  clampSlide,
  highlightParts,
  slideTitle,
} from "@/lib/pitch/slides";

describe("contenido del pitch", () => {
  it("español e inglés tienen la misma forma", () => {
    const { es, en } = PITCH;
    expect(en.features).toHaveLength(es.features.length);
    expect(en.diagrams).toHaveLength(es.diagrams.length);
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

  it("cuenta lo que pide el pitch: 9 funciones, 5 diagramas, 8 agentes y 5 prompts", () => {
    for (const locale of LOCALES) {
      const copy = PITCH[locale];
      expect(copy.features).toHaveLength(9);
      expect(copy.diagrams).toHaveLength(5);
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

  it("muestran las 9 funciones, los 5 diagramas y el trabajo en la nube antes del equipo", () => {
    const features = PITCH_SLIDES.filter((slide) => slide.kind === "features");
    const shown = features.flatMap((slide) =>
      PITCH.es.features.slice(slide.start, slide.start + FEATURES_PER_SLIDE),
    );
    expect(shown).toEqual(PITCH.es.features);
    expect(PITCH_SLIDES.filter((slide) => slide.kind === "diagram")).toHaveLength(5);
    const ids = PITCH_SLIDES.map((slide) => slide.id);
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
