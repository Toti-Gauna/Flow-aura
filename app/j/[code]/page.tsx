import type { Metadata } from "next";
import { Suspense } from "react";

import { PhoneScreen, PhoneScreenFallback } from "@/components/games/aura-flow/phone-screen";

export const metadata: Metadata = {
  title: "Sala · Aura Flow",
  // Los códigos de sala son efímeros: no tiene sentido indexarlos.
  robots: { index: false, follow: false },
};

/**
 * Entrada corta del QR. El código se lee en el cliente (`useParams`), así que la página
 * se prerenderiza con un estado de carga y el resto llega en el navegador.
 */
export default function JoinRoomPage() {
  return (
    <Suspense fallback={<PhoneScreenFallback />}>
      <PhoneScreen />
    </Suspense>
  );
}
