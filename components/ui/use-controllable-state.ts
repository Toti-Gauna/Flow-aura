"use client";

import { useCallback, useState } from "react";

/**
 * Estado que puede ser controlado (`value` + `onChange`) o interno (`defaultValue`).
 * Los overlays lo necesitan para saber si están abiertos y animar la salida.
 */
export function useControllableState<T>(
  value: T | undefined,
  defaultValue: T,
  onChange?: (next: T) => void,
): [T, (next: T) => void] {
  const [internal, setInternal] = useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : internal;
  const set = useCallback(
    (next: T) => {
      if (!controlled) setInternal(next);
      onChange?.(next);
    },
    [controlled, onChange],
  );
  return [current, set];
}
