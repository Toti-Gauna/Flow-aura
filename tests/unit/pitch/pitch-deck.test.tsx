import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/home",
  useSearchParams: () => new URLSearchParams(),
}));

import { LocaleProvider } from "@/components/i18n/locale-provider";
import { PitchDeck } from "@/components/pitch/pitch-deck";
import { PitchLauncher } from "@/components/pitch/pitch-launcher";
import { UIProvider } from "@/components/ui/provider";
import type { Locale } from "@/lib/i18n/locales";
import { PITCH } from "@/lib/pitch/content";
import { PITCH_SLIDES, slideTitle } from "@/lib/pitch/slides";

const TOTAL = PITCH_SLIDES.length;

function renderPitch(ui: ReactElement, locale: Locale = "es") {
  return render(ui, {
    wrapper: ({ children }) => (
      <LocaleProvider locale={locale}>
        <UIProvider reducedMotion="always">{children}</UIProvider>
      </LocaleProvider>
    ),
  });
}

const counter = () => document.querySelector<HTMLElement>("[data-pitch-counter]");
/** "03 / 20" → 3. */
const current = () => Number(counter()?.querySelector("[aria-hidden]")?.textContent?.split("/")[0]);
const slide = () => document.querySelector<HTMLElement>("[data-pitch-deck] [data-slide]");
const next = () => screen.getByRole("button", { name: /^(Siguiente|Next)$/ });
const previous = () => screen.getByRole("button", { name: /^(Anterior|Previous)$/ });

/** Espera a que la diapositiva que sale termine (AnimatePresence en modo "wait"). */
async function expectSlide(n: number) {
  await waitFor(() => {
    expect(current()).toBe(n);
    expect(slide()).toHaveAttribute("data-slide", PITCH_SLIDES[n - 1]!.id);
  });
}

describe("<PitchDeck>", () => {
  it("abre en la primera diapositiva, con el foco en Siguiente", async () => {
    renderPitch(<PitchDeck open onOpenChange={() => {}} />);
    const dialog = await screen.findByRole("dialog", { name: "Pitch de Flow Aura" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    await expectSlide(1);
    expect(counter()).toHaveTextContent(`01 / ${TOTAL}`);
    await waitFor(() => expect(next()).toHaveFocus());
    expect(previous()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  });

  it("avanza y retrocede con los botones sin pasarse de los extremos", async () => {
    const user = userEvent.setup();
    renderPitch(<PitchDeck open onOpenChange={() => {}} />);
    await expectSlide(1);

    await user.click(previous());
    await expectSlide(1);

    await user.click(next());
    await expectSlide(2);
    await user.click(next());
    await expectSlide(3);
    await user.click(previous());
    await expectSlide(2);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  });

  it("se maneja con las flechas, Inicio y Fin", async () => {
    const user = userEvent.setup();
    renderPitch(<PitchDeck open onOpenChange={() => {}} />);
    await expectSlide(1);
    await waitFor(() => expect(next()).toHaveFocus());

    await user.keyboard("{ArrowRight}");
    await expectSlide(2);
    await user.keyboard("{ArrowLeft}");
    await expectSlide(1);
    await user.keyboard("{ArrowLeft}");
    await expectSlide(1);

    await user.keyboard("{End}");
    await expectSlide(TOTAL);
    expect(next()).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{ArrowRight}");
    await expectSlide(TOTAL);
    await user.click(next());
    await expectSlide(TOTAL);

    await user.keyboard("{Home}");
    await expectSlide(1);
  });

  it("Esc y el Atrás del control remoto lo cierran", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    renderPitch(<PitchDeck open onOpenChange={onOpenChange} />);
    await expectSlide(1);
    await waitFor(() => expect(next()).toHaveFocus());

    await user.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    onOpenChange.mockClear();
    await user.keyboard("{Backspace}");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    onOpenChange.mockClear();
    await user.click(screen.getByRole("button", { name: "Cerrar el pitch" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  describe.each(["es", "en"] as const)("cada diapositiva en %s", (locale) => {
    const copy = PITCH[locale];
    it.each(PITCH_SLIDES.map((s, i) => [i + 1, s.id, s] as const))(
      "%i · %s",
      async (n, _id, item) => {
        renderPitch(<PitchDeck open onOpenChange={() => {}} initialSlide={n - 1} />, locale);
        await expectSlide(n);
        const section = slide()!;
        const title = slideTitle(copy, item, locale);
        expect(section).toHaveAccessibleName(`${n} / ${TOTAL}: ${title}`);
        expect(section.textContent?.length ?? 0).toBeGreaterThan(20);
        expect(counter()).toHaveTextContent(copy.ui.counter(n, TOTAL, title));

        if (item.kind === "reception") {
          // Devoluciones reales: sin marcas de "completar".
          for (const quote of copy.reception.quotes) {
            expect(within(section).getByText(quote.text)).toBeVisible();
          }
          expect(within(section).queryByText(copy.ui.complete)).not.toBeInTheDocument();
          expect(section.querySelector("[data-pitch-placeholder]")).toBeNull();
        }
        if (item.kind === "summary") {
          expect(within(section).getAllByRole("listitem")).toHaveLength(copy.summary.items.length);
          expect(section.querySelector("[data-pitch-live]")).toHaveTextContent(copy.summary.demo);
        }
        if (item.kind === "ml") {
          for (const card of copy.ml.cards) {
            expect(within(section).getByRole("heading", { name: card.title })).toBeVisible();
            for (const point of card.points) expect(within(section).getByText(point)).toBeVisible();
          }
          expect(section).toHaveTextContent(copy.ml.note);
        }
        if (item.kind === "week") {
          expect(section.querySelector("[data-pitch-week]")).toHaveTextContent(copy.week.value);
          // Los campos del prompt se ven como campos para completar.
          const fields = [...section.querySelectorAll("[data-prompt-field]")].map(
            (field) => field.textContent,
          );
          expect(fields).toEqual(copy.week.prompt.text.match(/\[[^\]]+\]/g));
          const agents = within(section).getByRole("list", { name: copy.agents.section });
          expect(within(agents).getAllByRole("listitem")).toHaveLength(copy.agents.members.length);
        }
        if (item.kind === "cloud") {
          for (const lane of copy.cloud.lanes) {
            expect(within(section).getByRole("heading", { name: lane.title })).toBeVisible();
          }
          expect(section).toHaveTextContent(copy.cloud.result.value);
        }
        if (item.kind === "closing") {
          for (const qr of copy.closing.qrs) {
            expect(within(section).getByRole("link", { name: qr.text })).toHaveAttribute(
              "href",
              qr.url,
            );
            expect(within(section).getByRole("img", { name: copy.ui.qr(qr.title) })).toBeVisible();
          }
          // El aviso legal va siempre en español.
          for (const notice of PITCH.es.closing.notices) {
            expect(within(section).getByText(notice)).toHaveAttribute("lang", "es");
          }
        }
        if (item.kind === "diagram") {
          const layout = copy.diagrams[item.index]!;
          expect(within(section).getByRole("img", { name: layout.text })).toBeInTheDocument();
          if (layout.note) expect(within(section).getByRole("note")).toHaveTextContent(layout.note);
          expect(
            within(section).getByRole("list", { name: copy.ui.connections }),
          ).toBeInTheDocument();
        }
      },
    );
  });
});

describe("<PitchLauncher>", () => {
  it("abre el pitch y al cerrarlo devuelve el foco al botón", async () => {
    const user = userEvent.setup();
    renderPitch(<PitchLauncher />);
    const launcher = screen.getByRole("button", { name: "Pitch de Flow Aura" });
    expect(launcher).toHaveAttribute("aria-haspopup", "dialog");
    expect(launcher).toHaveAttribute("aria-expanded", "false");

    await user.click(launcher);
    await screen.findByRole("dialog", { name: "Pitch de Flow Aura" });
    expect(launcher).toHaveAttribute("aria-expanded", "true");
    await expectSlide(1);
    await waitFor(() => expect(next()).toHaveFocus());

    await user.keyboard("{ArrowRight}");
    await expectSlide(2);

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(launcher).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(launcher).toHaveFocus());

    // Al volver a abrir arranca de nuevo desde la portada.
    await act(async () => {
      await user.click(launcher);
    });
    await expectSlide(1);
  });

  it("en inglés", async () => {
    renderPitch(<PitchLauncher />, "en");
    expect(screen.getByRole("button", { name: "Flow Aura pitch" })).toHaveTextContent("Pitch");
  });
});
