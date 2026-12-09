import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * `true` una vez que el componente corre en el navegador (después de hidratar). Para lo que
 * depende de la URL o del almacenamiento local y no puede salir igual en el HTML estático.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
