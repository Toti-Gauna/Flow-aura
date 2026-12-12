"use client";

import { Check, Delete } from "lucide-react";
import { useEffect, useRef } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { useDeviceTier } from "@/lib/device";
import { cn } from "@/lib/utils/cn";

import { FocusableButton } from "./focusable-button";
import { setFocus } from "./spatial";

const PAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "delete", "0", "ok"] as const;

/** Teclado numérico (también responde a los números del teclado físico). */
export function NumberPad({
  value,
  onChange,
  onSubmit,
  maxLength,
  focusPrefix,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  maxLength: number;
  focusPrefix: string;
}) {
  const tv = useDeviceTier() === "tv";
  const en = useLocale() === "en";
  useEffect(() => {
    if (tv) void setFocus(`${focusPrefix}:5`);
  }, [tv, focusPrefix]);

  const press = (key: (typeof PAD_KEYS)[number]) => {
    if (key === "delete") onChange(value.slice(0, -1));
    else if (key === "ok") onSubmit();
    else if (value.length < maxLength) onChange(value + key);
  };
  const pressRef = useRef(press);
  useEffect(() => {
    pressRef.current = press;
  });

  // El diálogo es modal: los números del teclado físico escriben estén donde estén el foco.
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (/^\d$/.test(event.key)) pressRef.current(event.key as (typeof PAD_KEYS)[number]);
      else if (event.key === "Backspace") pressRef.current("delete");
      // Enter confirma (en TV no: OK del control aprieta la tecla con foco).
      else if (event.key === "Enter" && !tv) pressRef.current("ok");
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tv]);

  return (
    <div
      role="group"
      aria-label={en ? "Number pad" : "Teclado numérico"}
      className="grid grid-cols-3 gap-2"
    >
      {PAD_KEYS.map((key) => (
        <FocusableButton
          key={key}
          focusKey={`${focusPrefix}:${key}`}
          aria-label={
            key === "delete"
              ? en
                ? "Delete"
                : "Borrar"
              : key === "ok"
                ? en
                  ? "Confirm"
                  : "Confirmar"
                : key
          }
          onClick={() => press(key)}
          className={cn(
            "flex h-14 items-center justify-center rounded-lg text-title font-semibold transition-[background-color,transform,box-shadow] active:[transform:scale(0.95)]",
            key === "ok"
              ? "bg-aura text-bg shadow-glow-sm inset-shadow-[0_1px_0_rgb(255_255_255/0.5)]"
              : "glass-flat text-text-primary hover:bg-white/14",
            "data-[focused=true]:[transform:scale(1.05)] data-[focused=true]:shadow-glow-md data-[focused=true]:outline-2 data-[focused=true]:outline-aura-1",
          )}
        >
          {key === "delete" ? (
            <Delete aria-hidden className="size-6" />
          ) : key === "ok" ? (
            <Check aria-hidden strokeWidth={2.5} className="size-7" />
          ) : (
            key
          )}
        </FocusableButton>
      ))}
    </div>
  );
}

/** Puntos del PIN: cuántos dígitos van. */
export function PinDots({ length, filled }: { length: number; filled: number }) {
  return (
    <div aria-hidden className="flex justify-center gap-3">
      {Array.from({ length }, (_, index) => (
        <span
          key={index}
          className={cn(
            "size-4 rounded-full border-2 border-aura-1 transition-colors",
            index < filled && "bg-aura-1",
          )}
        />
      ))}
    </div>
  );
}
