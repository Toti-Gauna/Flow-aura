"use client";

import { Check } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, setFocus } from "@/components/tv";
import { cn } from "@/lib/utils/cn";

export interface PanelOption {
  id: string;
  label: string;
  active: boolean;
}

export interface PanelSection {
  id: string;
  title: string;
  options: PanelOption[];
}

export interface SettingsPanelProps {
  label: string;
  sections: PanelSection[];
  onSelect: (section: string, option: string) => void;
  /** Hay TV: el foco va a la opción elegida de la primera columna. */
  tv: boolean;
  onClose: () => void;
}

const optionKey = (section: string, option: string) => `player:panel:${section}:${option}`;

/**
 * Panel de opciones del player (audio y subtítulos, o calidad y velocidad): columnas con
 * la opción activa marcada. Se cierra con Back/Escape (lo resuelve el player) o tocando
 * afuera.
 */
export function SettingsPanel({ label, sections, onSelect, tv, onClose }: SettingsPanelProps) {
  const reduce = usePrefersReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const locale = useLocale();
  const first = sections.find((section) => section.options.length > 0);
  const firstActive = first?.options.find((option) => option.active) ?? first?.options[0];
  const entry = first && firstActive ? optionKey(first.id, firstActive.id) : null;

  useEffect(() => {
    if (!entry) return;
    if (tv) {
      void setFocus(entry);
      return;
    }
    panel.current?.querySelector<HTMLElement>(`[data-option="${entry}"]`)?.focus();
    // Solo al abrir: elegir otra opción no mueve el foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <button
        type="button"
        aria-label={locale === "en" ? "Close" : "Cerrar"}
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 z-30 cursor-default"
      />
      <motion.div
        ref={panel}
        role="dialog"
        aria-label={label}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: reduce ? 0.12 : 0.2, ease: [0.2, 0, 0, 1] }}
        className={cn(
          "absolute right-[max(1rem,var(--safe-x))] bottom-28 z-40 flex max-h-[60dvh] max-w-[calc(100vw-2rem)] gap-1 overflow-hidden rounded-2xl p-2",
          "bg-bg/80 shadow-[0_24px_80px_-20px_rgb(0_0_0/0.8)] ring-1 ring-white/10 backdrop-blur-xl",
          "tv:right-(--safe-x) tv:bottom-40 mobile:right-3 mobile:bottom-24 mobile:left-3 mobile:flex-col mobile:overflow-y-auto",
        )}
      >
        {sections.map((section) => (
          <section
            key={section.id}
            aria-label={section.title}
            className="flex min-w-48 flex-col gap-0.5 overflow-y-auto p-2 tv:min-w-72"
          >
            <h2 className="px-3 pb-2 text-caption font-semibold tracking-[0.18em] text-text-secondary uppercase">
              {section.title}
            </h2>
            {section.options.map((option) => {
              const key = optionKey(section.id, option.id);
              return (
                <FocusableButton
                  key={option.id}
                  focusKey={key}
                  remember={false}
                  data-option={key}
                  aria-pressed={option.active}
                  onClick={() => onSelect(section.id, option.id)}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-body transition-colors outline-none tv:min-h-14 tv:text-lead",
                    "hover:bg-white/8 focus-visible:bg-white/12 focus-visible:ring-2 focus-visible:ring-aura-1",
                    "data-[focused=true]:bg-white/14 data-[focused=true]:ring-2 data-[focused=true]:ring-aura-1",
                    option.active ? "font-semibold text-text-primary" : "text-text-secondary",
                  )}
                >
                  <Check
                    aria-hidden
                    className={cn("size-4 shrink-0 text-aura-1", !option.active && "invisible")}
                  />
                  {option.label}
                </FocusableButton>
              );
            })}
          </section>
        ))}
      </motion.div>
    </>
  );
}
