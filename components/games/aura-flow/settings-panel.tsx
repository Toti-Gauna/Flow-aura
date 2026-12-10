"use client";

import { useId, type ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import type { Settings, SettingsPatch } from "@/lib/games/aura-flow/protocol";
import {
  DRAW_SECONDS_OPTIONS,
  EXTRA_SECONDS_OPTIONS,
  LANGUAGE_OPTIONS,
  MODE_OPTIONS,
  ROUND_OPTIONS,
  effectiveDrawSeconds,
  modeLabel,
  roundsLabel,
  stepOption,
  wordsLabel,
} from "@/lib/games/aura-flow/settings-options";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

const copy = defineCopy({
  es: {
    mode: "Modo",
    rounds: "Rondas",
    drawTime: "Tiempo para dibujar",
    words: "Palabras",
    kidsHint: "Pack para chicos: sin conceptos abstractos ni temas sensibles",
    extra: "Tiempo extra",
    extraLong: "Tiempo extra por ronda",
    noExtra: "Sin extra",
    less: (label: string) => `Menos ${label.toLowerCase()}`,
    more: (label: string) => `Más ${label.toLowerCase()}`,
  },
  en: {
    mode: "Mode",
    rounds: "Rounds",
    drawTime: "Drawing time",
    words: "Words",
    kidsHint: "Kids pack: no abstract concepts or sensitive topics",
    extra: "Extra time",
    extraLong: "Extra time per round",
    noExtra: "No extra",
    less: (label: string) => `Less ${label.toLowerCase()}`,
    more: (label: string) => `More ${label.toLowerCase()}`,
  },
});

export interface SettingsPanelProps {
  settings: Settings;
  playerCount: number;
  /** Solo la TV y el celular anfitrión pueden cambiar los ajustes. */
  editable: boolean;
  onChange: (patch: SettingsPatch) => void;
  /** Versión compacta (TV): los valores numéricos en una sola fila. */
  compact?: boolean;
  className?: string;
}

/** Ajustes de la partida. Todos los controles son botones: se usan con dedo o con D-pad. */
export function SettingsPanel({
  settings,
  playerCount,
  editable,
  onChange,
  compact = false,
  className,
}: SettingsPanelProps) {
  const locale = useLocale();
  const t = copy[locale];
  if (!editable) {
    return (
      <dl className={cn("grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-body", className)}>
        <dt className="text-text-secondary">{t.mode}</dt>
        <dd>{modeLabel(settings.mode, locale)}</dd>
        {settings.mode !== "marathon" ? (
          <>
            <dt className="text-text-secondary">{t.rounds}</dt>
            <dd>{roundsLabel(settings.rounds, playerCount, false, locale)}</dd>
          </>
        ) : null}
        <dt className="text-text-secondary">{t.drawTime}</dt>
        <dd>{effectiveDrawSeconds(settings)} s</dd>
        <dt className="text-text-secondary">{t.words}</dt>
        <dd>{wordsLabel(settings)}</dd>
      </dl>
    );
  }

  const description = MODE_OPTIONS.find((option) => option.value === settings.mode)?.description[
    locale
  ];

  return (
    <div className={cn("flex flex-col", compact ? "gap-6" : "gap-5", className)}>
      <Row label={t.mode}>
        {(labelId) => (
          <div role="group" aria-labelledby={labelId} className="grid grid-cols-3 gap-2">
            {MODE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={settings.mode === option.value}
                title={option.description[locale]}
                onClick={() => onChange({ mode: option.value })}
                className={cn(
                  "min-h-12 rounded-md border px-3 font-medium transition-colors duration-(--duration-fast)",
                  settings.mode === option.value
                    ? "border-transparent bg-aura text-bg"
                    : "border-white/10 bg-surface-2 text-text-secondary hover:text-text-primary",
                )}
              >
                {option.label[locale]}
              </button>
            ))}
          </div>
        )}
      </Row>
      {compact ? null : <p className="-mt-3 text-caption text-text-secondary">{description}</p>}

      <Row label={t.words}>
        {(labelId) => (
          <div role="group" aria-labelledby={labelId} className="grid grid-cols-4 gap-2">
            {LANGUAGE_OPTIONS.map((option) => (
              <Choice
                key={option.value}
                pressed={settings.language === option.value}
                onClick={() => onChange({ language: option.value })}
              >
                {option.label}
              </Choice>
            ))}
            <Choice
              pressed={settings.kidsMode}
              title={t.kidsHint}
              onClick={() => onChange({ kidsMode: !settings.kidsMode })}
            >
              Kids
            </Choice>
          </div>
        )}
      </Row>

      <div className={compact ? "grid grid-cols-3 gap-6" : "contents"}>
        {settings.mode !== "marathon" ? (
          <Stepper
            label={t.rounds}
            compact={compact}
            value={roundsLabel(settings.rounds, playerCount, compact, locale)}
            canDecrease={settings.rounds !== ROUND_OPTIONS[0]}
            canIncrease={settings.rounds !== ROUND_OPTIONS.at(-1)}
            onStep={(delta) =>
              onChange({ rounds: stepOption(ROUND_OPTIONS, settings.rounds, delta) })
            }
          />
        ) : null}

        {settings.mode === "classic" ? (
          <Stepper
            label={t.drawTime}
            compact={compact}
            value={`${settings.drawSeconds} s`}
            canDecrease={settings.drawSeconds > DRAW_SECONDS_OPTIONS[0]!}
            canIncrease={settings.drawSeconds < DRAW_SECONDS_OPTIONS.at(-1)!}
            onStep={(delta) =>
              onChange({
                drawSeconds: stepOption(DRAW_SECONDS_OPTIONS, settings.drawSeconds, delta),
              })
            }
          />
        ) : null}

        <Stepper
          label={compact ? t.extra : t.extraLong}
          compact={compact}
          value={settings.extraSeconds === 0 ? t.noExtra : `+${settings.extraSeconds} s`}
          canDecrease={settings.extraSeconds > 0}
          canIncrease={settings.extraSeconds < EXTRA_SECONDS_OPTIONS.at(-1)!}
          onStep={(delta) =>
            onChange({
              extraSeconds: stepOption(EXTRA_SECONDS_OPTIONS, settings.extraSeconds, delta),
            })
          }
        />
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: (labelId: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <span
        id={id}
        className="truncate text-caption tracking-[0.14em] text-text-secondary uppercase"
      >
        {label}
      </span>
      {children(id)}
    </div>
  );
}

interface StepperProps {
  label: string;
  compact: boolean;
  value: string;
  canDecrease: boolean;
  canIncrease: boolean;
  onStep: (delta: -1 | 1) => void;
}

function Stepper({ label, compact, value, canDecrease, canIncrease, onStep }: StepperProps) {
  const t = copy[useLocale()];
  return (
    <Row label={label}>
      {(labelId) => (
        <div
          role="group"
          aria-labelledby={labelId}
          className={cn("flex items-center", compact ? "gap-2" : "gap-3")}
        >
          <StepButton
            label={t.less(label)}
            compact={compact}
            disabled={!canDecrease}
            onClick={() => onStep(-1)}
          >
            −
          </StepButton>
          <output
            aria-live="polite"
            className={cn(
              "flex-1 text-center font-medium whitespace-nowrap tabular-nums",
              compact ? "text-body" : "min-w-[9ch] text-lead",
            )}
          >
            {value}
          </output>
          <StepButton
            label={t.more(label)}
            compact={compact}
            disabled={!canIncrease}
            onClick={() => onStep(1)}
          >
            +
          </StepButton>
        </div>
      )}
    </Row>
  );
}

function StepButton({
  label,
  compact,
  disabled,
  onClick,
  children,
}: {
  label: string;
  compact: boolean;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-surface-2 leading-none transition-[opacity,background-color] duration-(--duration-fast) hover:bg-white/10 disabled:opacity-30",
        compact ? "size-10 text-xl" : "size-12 text-2xl",
      )}
    >
      <span aria-hidden>{children}</span>
    </button>
  );
}

function Choice({
  pressed,
  title,
  onClick,
  children,
}: {
  pressed: boolean;
  title?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={title}
      onClick={onClick}
      className={cn(
        "min-h-12 rounded-md border px-2 font-medium transition-colors duration-(--duration-fast)",
        pressed
          ? "border-transparent bg-aura text-bg"
          : "border-white/10 bg-surface-2 text-text-secondary hover:text-text-primary",
      )}
    >
      {children}
    </button>
  );
}
