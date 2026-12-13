/** Dónde queda la invitación a instalar si el navegador la ofrece antes de que la app esté lista. */
export const EARLY_INSTALL = "__auraInstallPrompt";

/**
 * Script en línea para el `<head>`: guarda la invitación a instalar si llega antes de que
 * la app termine de cargar, para no perderla (la lee `PwaRoot` al montarse).
 */
export function installBootScript(): string {
  return `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.${EARLY_INSTALL}=e})`;
}
