/**
 * Acción secundaria de la ficha: un círculo con solo el ícono en mobile y desktop; en TV,
 * una píldora con el texto a la vista (a 3 metros no hay hover que lo explique). Se suma a
 * `buttonVariants({ variant: "secondary" })`; el texto va en un `<span>` hijo.
 */
export const detailAction =
  "size-12 p-0 [&>span]:sr-only tv:size-auto tv:min-h-12 tv:px-6 tv:[&>span]:not-sr-only";
