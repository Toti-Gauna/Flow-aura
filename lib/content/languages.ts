const displayNames = new Intl.DisplayNames(["es-AR", "es"], { type: "language" });

/** "en" → "Inglés". Si el código no se conoce, queda el código. */
export function languageName(code: string): string {
  const name = displayNames.of(code) ?? code;
  return name.charAt(0).toLocaleUpperCase("es-AR") + name.slice(1);
}

/** Lista legible: "Español, Inglés y Portugués". */
export function languageList(codes: readonly string[]): string {
  return new Intl.ListFormat("es-AR", { type: "conjunction" }).format(codes.map(languageName));
}
