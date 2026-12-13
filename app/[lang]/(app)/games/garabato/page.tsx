import { Suspense } from "react";

import { GarabatoScreen } from "@/components/games/garabato/garabato-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Garabato",
    description: "Dibujá y adiviná online: armá una sala, pasá el código y a jugar.",
  },
  en: {
    title: "Garabato",
    description: "Draw and guess online: create a room, share the code and play.",
  },
});

/** Dibujar y adivinar online; con `?sala=CODE` llega la invitación con el código puesto. */
export default function GarabatoPage() {
  return (
    <Suspense fallback={null}>
      <GarabatoScreen />
    </Suspense>
  );
}
